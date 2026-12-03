package com.ayontransport.booking;

import com.ayontransport.common.Validation;
import com.ayontransport.payment.PaymentDtos.PaymentResponse;
import com.ayontransport.pricing.VehicleType;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public final class BookingDtos {
    private BookingDtos() {}

    // ---------- requests ----------
    public record CreateBookingRequest(
            @NotBlank @Size(max = 120) String customerName,
            @NotBlank @Pattern(regexp = Validation.BD_PHONE, message = Validation.BD_PHONE_MSG) String phone,
            @NotNull VehicleType vehicleType,
            @NotBlank @Size(max = 300) String pickupAddress,
            @NotBlank @Size(max = 300) String dropAddress,
            @Size(max = 300) String goodsDescription,
            @NotNull @Future Instant scheduledAt,
            @NotNull @DecimalMin("0.5") @DecimalMax("1000") BigDecimal estimatedKm,
            @Min(0) @Max(10) Integer labourCount,
            @Size(max = 500) String note) {
        public CreateBookingRequest {
            if (labourCount == null) labourCount = 0;   // optional field
        }
    }

    public record TrackRequest(@NotBlank String bookingCode,
                               @NotBlank @Pattern(regexp = Validation.BD_PHONE, message = Validation.BD_PHONE_MSG) String phone) {}

    public record CustomerCancelRequest(@NotBlank String bookingCode, @NotBlank String phone,
                                        @Size(max = 300) String reason) {}

    public record ConfirmRequest(@PositiveOrZero BigDecimal finalFare, @Size(max = 300) String note) {}

    public record AssignRequest(@NotNull Long vehicleId, @NotNull Long driverId) {}

    public record CompleteRequest(@PositiveOrZero BigDecimal finalFare) {}

    public record CancelRequest(@NotBlank @Size(max = 300) String reason) {}

    // ---------- responses ----------
    public record BookingCreatedResponse(String bookingCode, BookingStatus status, BigDecimal estimatedFare,
                                         Instant scheduledAt, String bkashNumber) {}

    public record HistoryItem(BookingStatus fromStatus, BookingStatus toStatus, String note, String changedBy, Instant changedAt) {
        static HistoryItem from(BookingStatusHistory h) {
            return new HistoryItem(h.getFromStatus(), h.getToStatus(), h.getNote(), h.getChangedBy(), h.getChangedAt());
        }
    }

    /** What the customer sees on the tracking page (no internal fields). */
    public record TrackingResponse(String bookingCode, BookingStatus status, VehicleType vehicleType,
                                   String pickupAddress, String dropAddress, Instant scheduledAt,
                                   BigDecimal estimatedFare, BigDecimal finalFare, BigDecimal paidAmount,
                                   String vehicleRegistration, String driverName, String driverPhone,
                                   List<HistoryItem> history, List<PaymentResponse> payments) {}

    public record BookingSummary(Long id, String bookingCode, BookingStatus status, String customerName,
                                 String customerPhone, VehicleType vehicleType, String vehicleRegistration,
                                 String pickupAddress, String dropAddress, Instant scheduledAt,
                                 BigDecimal estimatedFare, BigDecimal finalFare) {
        public static BookingSummary from(Booking b) {
            return new BookingSummary(b.getId(), b.getBookingCode(), b.getStatus(), b.getCustomer().getFullName(),
                    b.getCustomer().getPhone(), b.getVehicleType(),
                    b.getVehicle() == null ? null : b.getVehicle().getRegistrationNo(),
                    b.getPickupAddress(), b.getDropAddress(), b.getScheduledAt(), b.getEstimatedFare(), b.getFinalFare());
        }
    }

    public record BookingDetail(BookingSummary summary, String goodsDescription, BigDecimal estimatedKm,
                                int labourCount, Instant estimatedEndAt, String customerNote, String cancelReason,
                                Long vehicleId, Long driverId, String driverName, String driverPhone,
                                BigDecimal paidAmount, List<BookingStatus> allowedNext,
                                List<HistoryItem> history, List<PaymentResponse> payments, Instant createdAt) {}
}
