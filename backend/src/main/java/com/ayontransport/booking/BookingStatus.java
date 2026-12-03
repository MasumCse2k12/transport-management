package com.ayontransport.booking;

import java.util.Set;

/**
 * Booking lifecycle (state machine):
 *
 *   PENDING ──► CONFIRMED ──► ASSIGNED ──► IN_PROGRESS ──► COMPLETED
 *      │            │            │  ▲
 *      │            │            └──┘ (un-assign → CONFIRMED)
 *      └────────────┴────────────┴──► CANCELLED
 */
public enum BookingStatus {
    PENDING, CONFIRMED, ASSIGNED, IN_PROGRESS, COMPLETED, CANCELLED;

    public Set<BookingStatus> allowedNext() {
        return switch (this) {
            case PENDING -> Set.of(CONFIRMED, CANCELLED);
            case CONFIRMED -> Set.of(ASSIGNED, CANCELLED);
            case ASSIGNED -> Set.of(IN_PROGRESS, CONFIRMED, CANCELLED);
            case IN_PROGRESS -> Set.of(COMPLETED);
            case COMPLETED, CANCELLED -> Set.of();
        };
    }

    public boolean canMoveTo(BookingStatus next) {
        return allowedNext().contains(next);
    }

    public boolean isCustomerCancellable() {
        return this == PENDING || this == CONFIRMED;
    }
}
