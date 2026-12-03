package com.ayontransport.booking;

import com.ayontransport.booking.BookingDtos.*;
import com.ayontransport.common.PageResponse;
import com.ayontransport.pricing.VehicleType;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.List;

@RestController
public class BookingController {

    private final BookingService service;

    public BookingController(BookingService service) {
        this.service = service;
    }

    // ---------- customer (OTP-verified phone; JWT subject = phone) ----------
    @PostMapping("/api/customer/bookings")
    @ResponseStatus(HttpStatus.CREATED)
    public BookingCreatedResponse create(@Valid @RequestBody CreateBookingRequest req, @AuthenticationPrincipal Jwt jwt,
                                         HttpServletRequest http) {
        return service.create(req, jwt.getSubject(), clientIp(http));
    }

    @GetMapping("/api/customer/bookings")
    public List<BookingSummary> myBookings(@AuthenticationPrincipal Jwt jwt) {
        return service.myBookings(jwt.getSubject());
    }

    @PostMapping("/api/customer/bookings/track")
    public TrackingResponse track(@Valid @RequestBody TrackRequest req, @AuthenticationPrincipal Jwt jwt) {
        return service.track(req, jwt.getSubject());
    }

    @PostMapping("/api/customer/bookings/cancel")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void cancelByCustomer(@Valid @RequestBody CustomerCancelRequest req, @AuthenticationPrincipal Jwt jwt) {
        service.cancelByCustomer(req, jwt.getSubject());
    }

    // ---------- admin ----------
    @GetMapping("/api/admin/bookings")
    public PageResponse<BookingSummary> search(@RequestParam(required = false) BookingStatus status,
                                               @RequestParam(required = false) VehicleType vehicleType,
                                               @RequestParam(required = false) Instant from,
                                               @RequestParam(required = false) Instant to,
                                               @RequestParam(required = false) String q,
                                               @RequestParam(defaultValue = "0") int page,
                                               @RequestParam(defaultValue = "20") int size) {
        return service.search(status, vehicleType, from, to, q, page, size);
    }

    @GetMapping("/api/admin/bookings/{id}")
    public BookingDetail detail(@PathVariable Long id) {
        return service.detail(id);
    }

    @PostMapping("/api/admin/bookings/{id}/confirm")
    public BookingDetail confirm(@PathVariable Long id, @Valid @RequestBody ConfirmRequest req, @AuthenticationPrincipal Jwt jwt) {
        return service.confirm(id, req, jwt.getSubject());
    }

    @PostMapping("/api/admin/bookings/{id}/assign")
    public BookingDetail assign(@PathVariable Long id, @Valid @RequestBody AssignRequest req, @AuthenticationPrincipal Jwt jwt) {
        return service.assign(id, req, jwt.getSubject());
    }

    @PostMapping("/api/admin/bookings/{id}/unassign")
    public BookingDetail unassign(@PathVariable Long id, @AuthenticationPrincipal Jwt jwt) {
        return service.unassign(id, jwt.getSubject());
    }

    @PostMapping("/api/admin/bookings/{id}/start")
    public BookingDetail start(@PathVariable Long id, @AuthenticationPrincipal Jwt jwt) {
        return service.start(id, jwt.getSubject());
    }

    @PostMapping("/api/admin/bookings/{id}/complete")
    public BookingDetail complete(@PathVariable Long id, @Valid @RequestBody CompleteRequest req, @AuthenticationPrincipal Jwt jwt) {
        return service.complete(id, req, jwt.getSubject());
    }

    @PostMapping("/api/admin/bookings/{id}/cancel")
    public BookingDetail cancel(@PathVariable Long id, @Valid @RequestBody CancelRequest req, @AuthenticationPrincipal Jwt jwt) {
        return service.cancel(id, req, jwt.getSubject());
    }

    private static String clientIp(HttpServletRequest http) {
        // Behind nginx: trust the first X-Forwarded-For hop (nginx overwrites it, see frontend/nginx.conf)
        String xff = http.getHeader("X-Forwarded-For");
        return xff != null && !xff.isBlank() ? xff.split(",")[0].trim() : http.getRemoteAddr();
    }
}
