package com.ayontransport.payment;

import com.ayontransport.booking.BookingRepository;
import com.ayontransport.booking.BookingStatus;
import com.ayontransport.common.AppException;
import com.ayontransport.config.AsyncCacheConfig;
import com.ayontransport.payment.PaymentDtos.*;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class PaymentService {

    private final PaymentRepository payments;
    private final BookingRepository bookings;

    public PaymentService(PaymentRepository payments, BookingRepository bookings) {
        this.payments = payments;
        this.bookings = bookings;
    }

    @Transactional(readOnly = true)
    public List<PaymentResponse> forBooking(Long bookingId) {
        return payments.findByBookingIdOrderByCreatedAtAsc(bookingId).stream().map(PaymentResponse::from).toList();
    }

    @Transactional(readOnly = true)
    public List<PaymentResponse> pendingReview() {
        return payments.findByStatusOrderByCreatedAtAsc(Payment.Status.PENDING).stream().map(PaymentResponse::from).toList();
    }

    @Transactional
    public PaymentResponse submitMobile(SubmitMobilePaymentRequest req, String phone) {
        if (req.method() == Payment.Method.CASH) throw new AppException.BadRequest("Use bKash or Nagad");
        var booking = bookings.findByBookingCode(req.bookingCode().trim().toUpperCase())
                .filter(b -> b.getCustomer().getPhone().equals(phone))
                .orElseThrow(() -> new AppException.NotFound("Booking", req.bookingCode()));
        if (booking.getStatus() == BookingStatus.CANCELLED) throw new AppException.Conflict("Booking is cancelled");
        // duplicate TrxIDs are rejected by the partial unique index uq_payments_method_trx
        var p = payments.saveAndFlush(new Payment(booking.getId(), req.method(), req.amount(),
                req.transactionId().trim().toUpperCase(), req.senderNumber()));
        return PaymentResponse.from(p);
    }

    @CacheEvict(value = AsyncCacheConfig.DASHBOARD_CACHE, allEntries = true)
    @Transactional
    public PaymentResponse recordCash(Long bookingId, CashPaymentRequest req, String admin) {
        if (!bookings.existsById(bookingId)) throw new AppException.NotFound("Booking", bookingId);
        var p = new Payment(bookingId, Payment.Method.CASH, req.amount(), null, null);
        p.review(Payment.Status.VERIFIED, admin);
        return PaymentResponse.from(payments.save(p));
    }

    @CacheEvict(value = AsyncCacheConfig.DASHBOARD_CACHE, allEntries = true)
    @Transactional
    public PaymentResponse review(Long paymentId, boolean approve, String admin) {
        var p = payments.findById(paymentId).orElseThrow(() -> new AppException.NotFound("Payment", paymentId));
        if (p.getStatus() != Payment.Status.PENDING) throw new AppException.Conflict("Payment already " + p.getStatus());
        p.review(approve ? Payment.Status.VERIFIED : Payment.Status.REJECTED, admin);
        return PaymentResponse.from(p);
    }
}
