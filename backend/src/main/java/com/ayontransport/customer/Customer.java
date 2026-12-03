package com.ayontransport.customer;

import jakarta.persistence.*;

import java.time.Instant;

/** Customers are identified by mobile number — no password, matching how people book by phone today. */
@Entity
@Table(name = "customers")
public class Customer {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String fullName;

    @Column(nullable = false, unique = true)
    private String phone;

    private String address;
    private Instant createdAt = Instant.now();

    protected Customer() {}

    public Customer(String fullName, String phone) {
        this.fullName = fullName;
        this.phone = phone;
    }

    public void rename(String fullName) { this.fullName = fullName; }

    public Long getId() { return id; }
    public String getFullName() { return fullName; }
    public String getPhone() { return phone; }
    public String getAddress() { return address; }
}
