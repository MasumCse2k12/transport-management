package com.ayontransport.booking;

import java.time.Instant;

/** Domain events published after commit; consumed by notification (SMS) listeners. */
public sealed interface BookingEvent {
    String bookingCode();
    String customerPhone();

    record Created(String bookingCode, String customerPhone, String customerName, Instant scheduledAt) implements BookingEvent {}

    record StatusChanged(String bookingCode, String customerPhone, BookingStatus from, BookingStatus to,
                         String driverName, String driverPhone) implements BookingEvent {}
}
