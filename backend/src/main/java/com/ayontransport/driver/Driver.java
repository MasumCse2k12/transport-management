package com.ayontransport.driver;

import jakarta.persistence.*;

import java.time.Instant;

@Entity
@Table(name = "drivers")
public class Driver {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String fullName;

    @Column(nullable = false, unique = true)
    private String phone;

    @Column(nullable = false, unique = true)
    private String licenseNo;

    private String nidNo;
    private boolean active = true;
    private Instant createdAt = Instant.now();

    protected Driver() {}

    public Driver(String fullName, String phone, String licenseNo, String nidNo) {
        apply(fullName, phone, licenseNo, nidNo);
    }

    public void apply(String fullName, String phone, String licenseNo, String nidNo) {
        this.fullName = fullName;
        this.phone = phone;
        this.licenseNo = licenseNo;
        this.nidNo = nidNo;
    }

    public void setActive(boolean active) { this.active = active; }

    public Long getId() { return id; }
    public String getFullName() { return fullName; }
    public String getPhone() { return phone; }
    public String getLicenseNo() { return licenseNo; }
    public String getNidNo() { return nidNo; }
    public boolean isActive() { return active; }
}
