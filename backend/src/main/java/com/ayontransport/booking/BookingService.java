package com.ayontransport.booking;

import com.ayontransport.booking.BookingDtos.*;
import com.ayontransport.common.AppException;
import com.ayontransport.common.BookingCodeGenerator;
import com.ayontransport.common.PageResponse;
import com.ayontransport.common.RateLimiter;
import com.ayontransport.config.AppProperties;
import com.ayontransport.config.AsyncCacheConfig;
import com.ayontransport.customer.Customer;
import com.ayontransport.customer.CustomerRepository;
import com.ayontransport.driver.DriverRepository;
import com.ayontransport.payment.PaymentDtos.PaymentResponse;
import com.ayontransport.payment.PaymentService;
import com.ayontransport.pricing.FareCalculator;
import com.ayontransport.pricing.PricingService;
import com.ayontransport.pricing.VehicleType;
import com.ayontransport.vehicle.Vehicle;
import com.ayontransport.vehicle.VehicleService;
import jakarta.persistence.criteria.Predicate;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

@Service
public class BookingService {

    private static final Duration MIN_LEAD_TIME = Duration.ofMinutes(30);
    private static final Duration MAX_ADVANCE = Duration.ofDays(60);

    private final BookingRepository bookings;
    private final CustomerRepository customers;
    private final DriverRepository drivers;
    private final VehicleService vehicleService;
    private final PricingService pricingService;
    private final FareCalculator fareCalculator;
    private final PaymentService paymentService;
    private final BookingCodeGenerator codeGenerator;
    private final RateLimiter rateLimiter;
    private final ApplicationEventPublisher events;
    private final AppProperties props;

    public BookingService(BookingRepository bookings, CustomerRepository customers, DriverRepository drivers,
                          VehicleService vehicleService, PricingService pricingService, FareCalculator fareCalculator,
                          PaymentService paymentService, BookingCodeGenerator codeGenerator, RateLimiter rateLimiter,
                          ApplicationEventPublisher events, AppProperties props) {
        this.bookings = bookings;
        this.customers = customers;
        this.drivers = drivers;
        this.vehicleService = vehicleService;
        this.pricingService = pricingService;
        this.fareCalculator = fareCalculator;
        this.paymentService = paymentService;
        this.codeGenerator = codeGenerator;
        this.rateLimiter = rateLimiter;
        this.events = events;
        this.props = props;
    }

    // ===================== Public (customer) =====================

    @CacheEvict(value = AsyncCacheConfig.DASHBOARD_CACHE, allEntries = true)
    @Transactional
    public BookingCreatedResponse create(CreateBookingRequest req, String phone, String clientIp) {
        int limit = props.rateLimit().bookingsPerHour();
        rateLimiter.check("booking:phone:" + phone, limit, Duration.ofHours(1));
        rateLimiter.check("booking:ip:" + clientIp, limit * 3, Duration.ofHours(1));

        Instant now = Instant.now();
        if (req.scheduledAt().isBefore(now.plus(MIN_LEAD_TIME))) {
            throw new AppException.BadRequest("Pickup time must be at least 30 minutes from now");
        }
        if (req.scheduledAt().isAfter(now.plus(MAX_ADVANCE))) {
            throw new AppException.BadRequest("Bookings can be made up to 60 days in advance");
        }

        Customer customer = customers.findByPhone(phone)
                .map(c -> { c.rename(req.customerName().trim()); return c; })
                .orElseGet(() -> customers.save(new Customer(req.customerName().trim(), phone)));

        var fare = fareCalculator.estimate(pricingService.forType(req.vehicleType()), req.estimatedKm(), req.labourCount());
        Instant end = req.scheduledAt().plus(fareCalculator.estimatedDuration(req.estimatedKm()));

        var booking = bookings.save(new Booking(uniqueCode(), customer, req.vehicleType(), req.pickupAddress().trim(),
                req.dropAddress().trim(), req.goodsDescription(), req.scheduledAt(), end, req.estimatedKm(),
                req.labourCount(), fare.total(), req.note()));

        events.publishEvent(new BookingEvent.Created(booking.getBookingCode(), customer.getPhone(),
                customer.getFullName(), booking.getScheduledAt()));
        return new BookingCreatedResponse(booking.getBookingCode(), booking.getStatus(), booking.getEstimatedFare(),
                booking.getScheduledAt(), props.business().bkashNumber());
    }

    @Transactional(readOnly = true)
    public List<BookingSummary> myBookings(String phone) {
        return bookings.findTop20ByCustomerPhoneOrderByScheduledAtDesc(phone).stream().map(BookingSummary::from).toList();
    }

    @Transactional(readOnly = true)
    public TrackingResponse track(TrackRequest req, String phone) {
        var b = findForCustomer(req.bookingCode(), phone);
        var payments = paymentService.forBooking(b.getId());
        boolean showDriver = b.getStatus() == BookingStatus.ASSIGNED || b.getStatus() == BookingStatus.IN_PROGRESS;
        return new TrackingResponse(b.getBookingCode(), b.getStatus(), b.getVehicleType(), b.getPickupAddress(),
                b.getDropAddress(), b.getScheduledAt(), b.getEstimatedFare(), b.getFinalFare(), paidAmount(payments),
                b.getVehicle() == null ? null : b.getVehicle().getRegistrationNo(),
                showDriver && b.getDriver() != null ? b.getDriver().getFullName() : null,
                showDriver && b.getDriver() != null ? b.getDriver().getPhone() : null,
                b.getHistory().stream().map(HistoryItem::from).toList(), payments);
    }

    @CacheEvict(value = AsyncCacheConfig.DASHBOARD_CACHE, allEntries = true)
    @Transactional
    public void cancelByCustomer(CustomerCancelRequest req, String phone) {
        var b = findForCustomer(req.bookingCode(), phone);
        if (!b.getStatus().isCustomerCancellable()) {
            throw new AppException.Conflict("This booking can no longer be cancelled online. Please call us.");
        }
        changeStatus(b, BookingStatus.CANCELLED,
                req.reason() == null || req.reason().isBlank() ? "Cancelled by customer" : req.reason(), "CUSTOMER");
    }

    /** Used by PaymentService for customer-submitted bKash TrxIDs. */
    @Transactional(readOnly = true)
    public Booking findForCustomer(String code, String phone) {
        return bookings.findByBookingCode(code.trim().toUpperCase())
                .filter(b -> b.getCustomer().getPhone().equals(phone))
                // same error for "wrong code" and "wrong phone" — don't leak which bookings exist
                .orElseThrow(() -> new AppException.NotFound("Booking", code));
    }

    // ===================== Admin =====================

    @Transactional(readOnly = true)
    public PageResponse<BookingSummary> search(BookingStatus status, VehicleType type, Instant from, Instant to,
                                               String q, int page, int size) {
        Specification<Booking> spec = (root, query, cb) -> {
            List<Predicate> p = new ArrayList<>();
            if (status != null) p.add(cb.equal(root.get("status"), status));
            if (type != null) p.add(cb.equal(root.get("vehicleType"), type));
            if (from != null) p.add(cb.greaterThanOrEqualTo(root.get("scheduledAt"), from));
            if (to != null) p.add(cb.lessThan(root.get("scheduledAt"), to));
            if (q != null && !q.isBlank()) {
                String like = "%" + q.trim().toUpperCase() + "%";
                var customer = root.join("customer");
                p.add(cb.or(cb.like(root.get("bookingCode"), like),
                        cb.like(customer.get("phone"), "%" + q.trim() + "%"),
                        cb.like(cb.upper(customer.get("fullName")), like)));
            }
            return cb.and(p.toArray(Predicate[]::new));
        };
        var pageable = PageRequest.of(page, Math.min(size, 100), Sort.by(Sort.Direction.DESC, "scheduledAt"));
        return PageResponse.of(bookings.findAll(spec, pageable), BookingSummary::from);
    }

    @Transactional(readOnly = true)
    public BookingDetail detail(Long id) {
        return toDetail(get(id));
    }

    @CacheEvict(value = AsyncCacheConfig.DASHBOARD_CACHE, allEntries = true)
    @Transactional
    public BookingDetail confirm(Long id, ConfirmRequest req, String admin) {
        var b = get(id);
        if (req.finalFare() != null) b.setFinalFare(req.finalFare());
        changeStatus(b, BookingStatus.CONFIRMED, req.note() == null ? "Confirmed by owner" : req.note(), admin);
        return toDetail(b);
    }

    @CacheEvict(value = AsyncCacheConfig.DASHBOARD_CACHE, allEntries = true)
    @Transactional
    public BookingDetail assign(Long id, AssignRequest req, String admin) {
        var b = get(id);
        var vehicle = vehicleService.get(req.vehicleId());
        if (vehicle.getStatus() != Vehicle.Status.AVAILABLE) {
            throw new AppException.Conflict("Vehicle is " + vehicle.getStatus());
        }
        var driver = drivers.findById(req.driverId())
                .filter(d -> d.isActive())
                .orElseThrow(() -> new AppException.NotFound("Active driver", req.driverId()));
        if (bookings.vehicleBusy(vehicle.getId(), b.getId(), b.getScheduledAt(), b.getEstimatedEndAt())) {
            throw new AppException.Conflict("Vehicle " + vehicle.getRegistrationNo() + " is busy in this time window");
        }
        var from = b.getStatus();
        b.assign(vehicle, driver, admin);
        bookings.saveAndFlush(b);   // flush now so the exclusion constraint fires inside this request (→ 409)
        events.publishEvent(new BookingEvent.StatusChanged(b.getBookingCode(), b.getCustomer().getPhone(),
                from, b.getStatus(), driver.getFullName(), driver.getPhone()));
        return toDetail(b);
    }

    @CacheEvict(value = AsyncCacheConfig.DASHBOARD_CACHE, allEntries = true)
    @Transactional
    public BookingDetail unassign(Long id, String admin) {
        var b = get(id);
        changeStatus(b, BookingStatus.CONFIRMED, "Vehicle/driver un-assigned", admin);
        return toDetail(b);
    }

    @CacheEvict(value = AsyncCacheConfig.DASHBOARD_CACHE, allEntries = true)
    @Transactional
    public BookingDetail start(Long id, String admin) {
        var b = get(id);
        changeStatus(b, BookingStatus.IN_PROGRESS, "Trip started", admin);
        return toDetail(b);
    }

    @CacheEvict(value = AsyncCacheConfig.DASHBOARD_CACHE, allEntries = true)
    @Transactional
    public BookingDetail complete(Long id, CompleteRequest req, String admin) {
        var b = get(id);
        if (req.finalFare() != null) b.setFinalFare(req.finalFare());
        changeStatus(b, BookingStatus.COMPLETED, "Trip completed", admin);
        return toDetail(b);
    }

    @CacheEvict(value = AsyncCacheConfig.DASHBOARD_CACHE, allEntries = true)
    @Transactional
    public BookingDetail cancel(Long id, CancelRequest req, String admin) {
        var b = get(id);
        changeStatus(b, BookingStatus.CANCELLED, req.reason(), admin);
        return toDetail(b);
    }

    // ===================== helpers =====================

    private Booking get(Long id) {
        return bookings.findWithDetailsById(id).orElseThrow(() -> new AppException.NotFound("Booking", id));
    }

    private void changeStatus(Booking b, BookingStatus next, String note, String by) {
        var from = b.getStatus();
        b.transitionTo(next, note, by);
        var driver = b.getDriver();
        events.publishEvent(new BookingEvent.StatusChanged(b.getBookingCode(), b.getCustomer().getPhone(), from, next,
                driver == null ? null : driver.getFullName(), driver == null ? null : driver.getPhone()));
    }

    private String uniqueCode() {
        for (int i = 0; i < 5; i++) {
            String code = codeGenerator.next();
            if (!bookings.existsByBookingCode(code)) return code;
        }
        throw new IllegalStateException("Could not generate a unique booking code");
    }

    private static java.math.BigDecimal paidAmount(List<PaymentResponse> payments) {
        return payments.stream()
                .filter(p -> p.status() == com.ayontransport.payment.Payment.Status.VERIFIED)
                .map(PaymentResponse::amount)
                .reduce(java.math.BigDecimal.ZERO, java.math.BigDecimal::add);
    }

    private BookingDetail toDetail(Booking b) {
        var payments = paymentService.forBooking(b.getId());
        var d = b.getDriver();
        return new BookingDetail(BookingSummary.from(b), b.getGoodsDescription(), b.getEstimatedKm(), b.getLabourCount(),
                b.getEstimatedEndAt(), b.getCustomerNote(), b.getCancelReason(),
                b.getVehicle() == null ? null : b.getVehicle().getId(),
                d == null ? null : d.getId(), d == null ? null : d.getFullName(), d == null ? null : d.getPhone(),
                paidAmount(payments), List.copyOf(b.getStatus().allowedNext()),
                b.getHistory().stream().map(HistoryItem::from).toList(), payments, b.getCreatedAt());
    }
}
