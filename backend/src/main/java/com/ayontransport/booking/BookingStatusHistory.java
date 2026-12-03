package com.ayontransport.booking;

import jakarta.persistence.*;

import java.time.Instant;

@Entity
@Table(name = "booking_status_history")
public class BookingStatusHistory {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "booking_id")
    private Booking booking;

    @Enumerated(EnumType.STRING)
    private BookingStatus fromStatus;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private BookingStatus toStatus;

    private String note;

    @Column(nullable = false)
    private String changedBy;

    private Instant changedAt = Instant.now();

    protected BookingStatusHistory() {}

    BookingStatusHistory(Booking booking, BookingStatus from, BookingStatus to, String note, String changedBy) {
        this.booking = booking;
        this.fromStatus = from;
        this.toStatus = to;
        this.note = note;
        this.changedBy = changedBy;
    }

    public BookingStatus getFromStatus() { return fromStatus; }
    public BookingStatus getToStatus() { return toStatus; }
    public String getNote() { return note; }
    public String getChangedBy() { return changedBy; }
    public Instant getChangedAt() { return changedAt; }
}
