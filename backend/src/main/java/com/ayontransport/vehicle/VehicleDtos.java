package com.ayontransport.vehicle;

import com.ayontransport.pricing.VehicleType;
import jakarta.validation.constraints.*;

import java.io.Serializable;
import java.math.BigDecimal;

public final class VehicleDtos {
    private VehicleDtos() {}

    public record VehicleResponse(Long id, String registrationNo, VehicleType vehicleType, String labelEn, String labelBn,
                                  String model, int capacityKg, BigDecimal bedLengthFt, boolean covered,
                                  String imageUrl, Vehicle.Status status) implements Serializable {
        public static VehicleResponse from(Vehicle v) {
            return new VehicleResponse(v.getId(), v.getRegistrationNo(), v.getVehicleType(),
                    v.getVehicleType().labelEn(), v.getVehicleType().labelBn(), v.getModel(), v.getCapacityKg(),
                    v.getBedLengthFt(), v.isCovered(), v.getImageUrl(), v.getStatus());
        }
    }

    public record VehicleRequest(@NotBlank @Size(max = 30) String registrationNo,
                                 @NotNull VehicleType vehicleType,
                                 @NotBlank @Size(max = 80) String model,
                                 @Positive int capacityKg,
                                 @DecimalMin("1") @DecimalMax("40") BigDecimal bedLengthFt,
                                 boolean covered,
                                 @Size(max = 500) String imageUrl) {}

    public record StatusRequest(@NotNull Vehicle.Status status) {}
}
