package com.ayontransport.pricing;

import jakarta.validation.constraints.*;

import java.io.Serializable;
import java.math.BigDecimal;

public final class PricingDtos {
    private PricingDtos() {}

    public record PricingRuleResponse(VehicleType vehicleType, String labelEn, String labelBn,
                                      BigDecimal baseFare, BigDecimal perKmRate, BigDecimal perHourWait,
                                      BigDecimal minimumFare, BigDecimal labourCharge) implements Serializable {
        public static PricingRuleResponse from(PricingRule r) {
            return new PricingRuleResponse(r.getVehicleType(), r.getVehicleType().labelEn(), r.getVehicleType().labelBn(),
                    r.getBaseFare(), r.getPerKmRate(), r.getPerHourWait(), r.getMinimumFare(), r.getLabourCharge());
        }
    }

    public record UpdatePricingRequest(@NotNull @PositiveOrZero BigDecimal baseFare,
                                       @NotNull @PositiveOrZero BigDecimal perKmRate,
                                       @NotNull @PositiveOrZero BigDecimal perHourWait,
                                       @NotNull @PositiveOrZero BigDecimal minimumFare,
                                       @NotNull @PositiveOrZero BigDecimal labourCharge) {}

    public record FareEstimateRequest(@NotNull VehicleType vehicleType,
                                      @NotNull @DecimalMin("0.5") @DecimalMax("1000") BigDecimal distanceKm,
                                      @Min(0) @Max(10) Integer labourCount) {
        public FareEstimateRequest {
            if (labourCount == null) labourCount = 0;
        }
    }

    public record FareBreakdown(BigDecimal baseFare, BigDecimal distanceCharge, BigDecimal labourCharge,
                                BigDecimal minimumFare, BigDecimal total, int estimatedHours) {}
}
