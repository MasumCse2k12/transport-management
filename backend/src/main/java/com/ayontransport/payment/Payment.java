package com.ayontransport.payment;

import jakarta.persistence.*;

import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "payments")
public class Payment {

    public enum Method { CASH, BKASH, NAGAD }
    public enum Status { PENDING, VERIFIED, REJECTED }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** Plain FK (not a JPA relation) keeps the payment module decoupled from the booking aggregate. */
    @Column(nullable = false)
    private Long bookingId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Method method;

    @Column(nullable = false)
    private BigDecimal amount;

    private String transactionId;
    private String senderNumber;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Status status = Status.PENDING;

    private String verifiedBy;
    private Instant verifiedAt;
    private Instant createdAt = Instant.now();

    protected Payment() {}

    public Payment(Long bookingId, Method method, BigDecimal amount, String transactionId, String senderNumber) {
        this.bookingId = bookingId;
        this.method = method;
        this.amount = amount;
        this.transactionId = transactionId;
        this.senderNumber = senderNumber;
    }

    public void review(Status decision, String admin) {
        if (status != Status.PENDING) throw new IllegalStateException("Payment already " + status);
        this.status = decision;
        this.verifiedBy = admin;
        this.verifiedAt = Instant.now();
    }

    public Long getId() { return id; }
    public Long getBookingId() { return bookingId; }
    public Method getMethod() { return method; }
    public BigDecimal getAmount() { return amount; }
    public String getTransactionId() { return transactionId; }
    public String getSenderNumber() { return senderNumber; }
    public Status getStatus() { return status; }
    public String getVerifiedBy() { return verifiedBy; }
    public Instant getVerifiedAt() { return verifiedAt; }
    public Instant getCreatedAt() { return createdAt; }
}
