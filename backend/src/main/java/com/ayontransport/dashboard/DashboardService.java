package com.ayontransport.dashboard;

import com.ayontransport.booking.BookingRepository;
import com.ayontransport.booking.BookingStatus;
import com.ayontransport.config.AsyncCacheConfig;
import com.ayontransport.payment.PaymentRepository;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.Serializable;
import java.math.BigDecimal;
import java.time.*;
import java.util.ArrayList;
import java.util.List;

@Service
public class DashboardService {

    private static final ZoneId DHAKA = ZoneId.of("Asia/Dhaka");

    public record UpcomingTrip(String bookingCode, String customerName, String customerPhone, String vehicleType,
                               String vehicleRegistration, String status, Instant scheduledAt) implements Serializable {}

    public record DashboardStats(long todayBookings, long pendingBookings, long activeTrips,
                                 long completedThisMonth, BigDecimal revenueThisMonth,
                                 List<UpcomingTrip> upcoming) implements Serializable {}

    private final BookingRepository bookings;
    private final PaymentRepository payments;

    public DashboardService(BookingRepository bookings, PaymentRepository payments) {
        this.bookings = bookings;
        this.payments = payments;
    }

    /** Cached in Redis; evicted by any booking/payment mutation (see @CacheEvict in services). */
    @Cacheable(AsyncCacheConfig.DASHBOARD_CACHE)
    @Transactional(readOnly = true)
    public DashboardStats stats() {
        LocalDate today = LocalDate.now(DHAKA);
        Instant dayStart = today.atStartOfDay(DHAKA).toInstant();
        Instant dayEnd = today.plusDays(1).atStartOfDay(DHAKA).toInstant();
        Instant monthStart = today.withDayOfMonth(1).atStartOfDay(DHAKA).toInstant();
        Instant monthEnd = today.withDayOfMonth(1).plusMonths(1).atStartOfDay(DHAKA).toInstant();

        var upcoming = bookings.findTop5ByStatusInAndScheduledAtAfterOrderByScheduledAtAsc(
                        List.of(BookingStatus.PENDING, BookingStatus.CONFIRMED, BookingStatus.ASSIGNED), Instant.now())
                .stream()
                .map(b -> new UpcomingTrip(b.getBookingCode(), b.getCustomer().getFullName(), b.getCustomer().getPhone(),
                        b.getVehicleType().name(), b.getVehicle() == null ? null : b.getVehicle().getRegistrationNo(),
                        b.getStatus().name(), b.getScheduledAt()))
                .toList();

        return new DashboardStats(
                bookings.countByScheduledAtBetween(dayStart, dayEnd),
                bookings.countByStatus(BookingStatus.PENDING),
                bookings.countByStatus(BookingStatus.IN_PROGRESS) + bookings.countByStatus(BookingStatus.ASSIGNED),
                bookings.countByStatusAndUpdatedAtBetween(BookingStatus.COMPLETED, monthStart, monthEnd),
                payments.verifiedRevenue(monthStart, monthEnd),
                new ArrayList<>(upcoming));
    }
}
