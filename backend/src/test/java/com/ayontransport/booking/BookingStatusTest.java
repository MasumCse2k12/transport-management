package com.ayontransport.booking;

import org.junit.jupiter.api.Test;

import static com.ayontransport.booking.BookingStatus.*;
import static org.junit.jupiter.api.Assertions.*;

class BookingStatusTest {

    @Test
    void happyPath() {
        assertTrue(PENDING.canMoveTo(CONFIRMED));
        assertTrue(CONFIRMED.canMoveTo(ASSIGNED));
        assertTrue(ASSIGNED.canMoveTo(IN_PROGRESS));
        assertTrue(IN_PROGRESS.canMoveTo(COMPLETED));
    }

    @Test
    void terminalStatesAreFinal() {
        for (var s : values()) {
            assertFalse(COMPLETED.canMoveTo(s));
            assertFalse(CANCELLED.canMoveTo(s));
        }
    }

    @Test
    void cannotSkipOrCancelRunningTrip() {
        assertFalse(PENDING.canMoveTo(IN_PROGRESS));
        assertFalse(IN_PROGRESS.canMoveTo(CANCELLED));
        assertTrue(PENDING.isCustomerCancellable());
        assertFalse(ASSIGNED.isCustomerCancellable());
    }
}
