package com.ayontransport.vehicle;

import com.ayontransport.pricing.VehicleType;
import jakarta.persistence.*;

import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "vehicles")
public class Vehicle {

    public enum Status { AVAILABLE, MAINTENANCE, INACTIVE }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true)
    private String registrationNo;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private VehicleType vehicleType;

    @Column(nullable = false)
    private String model;

    private int capacityKg;
    private BigDecimal bedLengthFt;
    private boolean covered;
    private String imageUrl;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Status status = Status.AVAILABLE;

    private Instant createdAt = Instant.now();
    private Instant updatedAt = Instant.now();

    protected Vehicle() {}

    public Vehicle(String registrationNo, VehicleType vehicleType, String model, int capacityKg,
                   BigDecimal bedLengthFt, boolean covered, String imageUrl) {
        this.registrationNo = registrationNo;
        apply(vehicleType, model, capacityKg, bedLengthFt, covered, imageUrl);
    }

    public void apply(VehicleType vehicleType, String model, int capacityKg, BigDecimal bedLengthFt,
                      boolean covered, String imageUrl) {
        this.vehicleType = vehicleType;
        this.model = model;
        this.capacityKg = capacityKg;
        this.bedLengthFt = bedLengthFt;
        this.covered = covered;
        this.imageUrl = imageUrl;
        this.updatedAt = Instant.now();
    }

    public void changeStatus(Status status) {
        this.status = status;
        this.updatedAt = Instant.now();
    }

    public Long getId() { return id; }
    public String getRegistrationNo() { return registrationNo; }
    public VehicleType getVehicleType() { return vehicleType; }
    public String getModel() { return model; }
    public int getCapacityKg() { return capacityKg; }
    public BigDecimal getBedLengthFt() { return bedLengthFt; }
    public boolean isCovered() { return covered; }
    public String getImageUrl() { return imageUrl; }
    public Status getStatus() { return status; }
}
