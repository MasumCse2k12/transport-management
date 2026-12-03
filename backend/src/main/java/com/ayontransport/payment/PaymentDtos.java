package com.ayontransport.payment;

import com.ayontransport.common.Validation;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.Instant;

public final class PaymentDtos {
    private PaymentDtos() {}

    /** Customer submits a bKash/Nagad "Send Money" TrxID for the owner to verify. */
    public record SubmitMobilePaymentRequest(
            @NotBlank String bookingCode,
            @NotBlank @Pattern(regexp = Validation.BD_PHONE, message = Validation.BD_PHONE_MSG) String phone,
            @NotNull Payment.Method method,
            @NotNull @Positive @Digits(integer = 8, fraction = 2) BigDecimal amount,
            @NotBlank @Pattern(regexp = "^[A-Za-z0-9]{8,20}$", message = "Invalid transaction ID") String transactionId,
            @NotBlank @Pattern(regexp = Validation.BD_PHONE, message = Validation.BD_PHONE_MSG) String senderNumber) {}

    /** Owner records cash received in hand. */
    public record CashPaymentRequest(@NotNull @Positive @Digits(integer = 8, fraction = 2) BigDecimal amount) {}

    public record ReviewRequest(@NotNull Boolean approve) {}

    public record PaymentResponse(Long id, Long bookingId, Payment.Method method, BigDecimal amount, String transactionId,
                                  String senderNumber, Payment.Status status, String verifiedBy, Instant verifiedAt,
                                  Instant createdAt) {
        public static PaymentResponse from(Payment p) {
            return new PaymentResponse(p.getId(), p.getBookingId(), p.getMethod(), p.getAmount(), p.getTransactionId(),
                    p.getSenderNumber(), p.getStatus(), p.getVerifiedBy(), p.getVerifiedAt(), p.getCreatedAt());
        }
    }
}
