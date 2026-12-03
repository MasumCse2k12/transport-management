package com.ayontransport.payment;

import com.ayontransport.payment.PaymentDtos.*;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
public class PaymentController {

    private final PaymentService service;

    public PaymentController(PaymentService service) {
        this.service = service;
    }

    @PostMapping("/api/customer/payments")
    @ResponseStatus(HttpStatus.CREATED)
    public PaymentResponse submit(@Valid @RequestBody SubmitMobilePaymentRequest req, @AuthenticationPrincipal Jwt jwt) {
        return service.submitMobile(req, jwt.getSubject());
    }

    @GetMapping("/api/admin/payments/pending")
    public List<PaymentResponse> pending() {
        return service.pendingReview();
    }

    @PostMapping("/api/admin/bookings/{bookingId}/payments/cash")
    @ResponseStatus(HttpStatus.CREATED)
    public PaymentResponse cash(@PathVariable Long bookingId, @Valid @RequestBody CashPaymentRequest req,
                                @AuthenticationPrincipal Jwt jwt) {
        return service.recordCash(bookingId, req, jwt.getSubject());
    }

    @PostMapping("/api/admin/payments/{id}/review")
    public PaymentResponse review(@PathVariable Long id, @Valid @RequestBody ReviewRequest req,
                                  @AuthenticationPrincipal Jwt jwt) {
        return service.review(id, req.approve(), jwt.getSubject());
    }
}
