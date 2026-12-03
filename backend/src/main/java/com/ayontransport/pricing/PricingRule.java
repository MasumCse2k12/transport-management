package com.ayontransport.pricing;

import jakarta.persistence.*;

import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "pricing_rules")
public class PricingRule {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, unique = true)
    private VehicleType vehicleType;

    private BigDecimal baseFare;
    private BigDecimal perKmRate;
    private BigDecimal perHourWait;
    private BigDecimal minimumFare;
    private BigDecimal labourCharge;
    private Instant updatedAt = Instant.now();

    protected PricingRule() {}

    public Long getId() { return id; }
    public VehicleType getVehicleType() { return vehicleType; }
    public BigDecimal getBaseFare() { return baseFare; }
    public BigDecimal getPerKmRate() { return perKmRate; }
    public BigDecimal getPerHourWait() { return perHourWait; }
    public BigDecimal getMinimumFare() { return minimumFare; }
    public BigDecimal getLabourCharge() { return labourCharge; }
    public Instant getUpdatedAt() { return updatedAt; }

    public void update(BigDecimal baseFare, BigDecimal perKmRate, BigDecimal perHourWait,
                       BigDecimal minimumFare, BigDecimal labourCharge) {
        this.baseFare = baseFare;
        this.perKmRate = perKmRate;
        this.perHourWait = perHourWait;
        this.minimumFare = minimumFare;
        this.labourCharge = labourCharge;
        this.updatedAt = Instant.now();
    }
}
