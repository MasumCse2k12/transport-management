package com.ayontransport.booking;

import com.ayontransport.common.AppException;
import com.ayontransport.customer.Customer;
import com.ayontransport.driver.Driver;
import com.ayontransport.pricing.VehicleType;
import com.ayontransport.vehicle.Vehicle;
import jakarta.persistence.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

/** Aggregate root: every status change goes through {@link #transitionTo} so history is never skipped. */
@Entity
@Table(name = "bookings")
public class Booking {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, updatable = false)
    private String bookingCode;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private Customer customer;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private VehicleType vehicleType;

    @ManyToOne(fetch = FetchType.LAZY)
    private Vehicle vehicle;

    @ManyToOne(fetch = FetchType.LAZY)
    private Driver driver;

    @Column(nullable = false)
    private String pickupAddress;

    @Column(nullable = false)
    private String dropAddress;

    private String goodsDescription;

    @Column(nullable = false)
    private Instant scheduledAt;

    @Column(nullable = false)
    private Instant estimatedEndAt;

    private BigDecimal estimatedKm;
    private short labourCount;
    private BigDecimal estimatedFare;
    private BigDecimal finalFare;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private BookingStatus status = BookingStatus.PENDING;

    private String cancelReason;
    private String customerNote;

    @Version
    private long version;

    private Instant createdAt = Instant.now();
    private Instant updatedAt = Instant.now();

    @OneToMany(mappedBy = "booking", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("changedAt ASC")
    private List<BookingStatusHistory> history = new ArrayList<>();

    protected Booking() {}

    public Booking(String bookingCode, Customer customer, VehicleType vehicleType, String pickupAddress,
                   String dropAddress, String goodsDescription, Instant scheduledAt, Instant estimatedEndAt,
                   BigDecimal estimatedKm, int labourCount, BigDecimal estimatedFare, String customerNote) {
        this.bookingCode = bookingCode;
        this.customer = customer;
        this.vehicleType = vehicleType;
        this.pickupAddress = pickupAddress;
        this.dropAddress = dropAddress;
        this.goodsDescription = goodsDescription;
        this.scheduledAt = scheduledAt;
        this.estimatedEndAt = estimatedEndAt;
        this.estimatedKm = estimatedKm;
        this.labourCount = (short) labourCount;
        this.estimatedFare = estimatedFare;
        this.customerNote = customerNote;
        this.history.add(new BookingStatusHistory(this, null, BookingStatus.PENDING, "Booking requested", "CUSTOMER"));
    }

    public void transitionTo(BookingStatus next, String note, String by) {
        if (!status.canMoveTo(next)) {
            throw new AppException.Conflict("Cannot change booking from " + status + " to " + next);
        }
        history.add(new BookingStatusHistory(this, status, next, note, by));
        this.status = next;
        this.updatedAt = Instant.now();
        if (next == BookingStatus.CANCELLED) this.cancelReason = note;
        if (next == BookingStatus.CONFIRMED) { this.vehicle = null; this.driver = null; } // un-assign path
    }

    public void assign(Vehicle vehicle, Driver driver, String by) {
        transitionTo(BookingStatus.ASSIGNED, "Vehicle " + vehicle.getRegistrationNo() + ", driver " + driver.getFullName(), by);
        this.vehicle = vehicle;
        this.driver = driver;
    }

    public void setFinalFare(BigDecimal finalFare) {
        this.finalFare = finalFare;
        this.updatedAt = Instant.now();
    }

    public BigDecimal payableAmount() {
        return finalFare != null ? finalFare : estimatedFare;
    }

    public Long getId() { return id; }
    public String getBookingCode() { return bookingCode; }
    public Customer getCustomer() { return customer; }
    public VehicleType getVehicleType() { return vehicleType; }
    public Vehicle getVehicle() { return vehicle; }
    public Driver getDriver() { return driver; }
    public String getPickupAddress() { return pickupAddress; }
    public String getDropAddress() { return dropAddress; }
    public String getGoodsDescription() { return goodsDescription; }
    public Instant getScheduledAt() { return scheduledAt; }
    public Instant getEstimatedEndAt() { return estimatedEndAt; }
    public BigDecimal getEstimatedKm() { return estimatedKm; }
    public int getLabourCount() { return labourCount; }
    public BigDecimal getEstimatedFare() { return estimatedFare; }
    public BigDecimal getFinalFare() { return finalFare; }
    public BookingStatus getStatus() { return status; }
    public String getCancelReason() { return cancelReason; }
    public String getCustomerNote() { return customerNote; }
    public Instant getCreatedAt() { return createdAt; }
    public List<BookingStatusHistory> getHistory() { return history; }
}
