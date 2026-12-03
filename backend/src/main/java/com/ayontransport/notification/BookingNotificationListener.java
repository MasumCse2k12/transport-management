package com.ayontransport.notification;

import com.ayontransport.booking.BookingEvent;
import com.ayontransport.booking.BookingEvent.Created;
import com.ayontransport.booking.BookingEvent.StatusChanged;
import com.ayontransport.booking.BookingStatus;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionalEventListener;

import java.time.ZoneId;
import java.time.format.DateTimeFormatter;

/**
 * Sends SMS only AFTER the transaction commits, on a (virtual) async thread, so a slow
 * SMS gateway never blocks or rolls back a booking.
 */
@Component
public class BookingNotificationListener {

    private static final DateTimeFormatter FMT =
            DateTimeFormatter.ofPattern("dd MMM, hh:mm a").withZone(ZoneId.of("Asia/Dhaka"));

    private final SmsGateway sms;

    public BookingNotificationListener(SmsGateway sms) {
        this.sms = sms;
    }

    @Async
    @TransactionalEventListener
    public void on(BookingEvent event) {
        String message = switch (event) {
            // Record deconstruction patterns + unnamed variables (Java 21/22+)
            case Created(var code, _, var name, var at) ->
                    "প্রিয় %s, আপনার বুকিং %s গ্রহণ করা হয়েছে (%s)। শীঘ্রই কনফার্ম করা হবে। - অয়ন ট্রান্সপোর্ট"
                            .formatted(name, code, FMT.format(at));
            case StatusChanged(var code, _, _, var to, var driver, var driverPhone) when to == BookingStatus.ASSIGNED ->
                    "বুকিং %s: ড্রাইভার %s (%s) আপনার গাড়ি নিয়ে আসবেন। - অয়ন ট্রান্সপোর্ট".formatted(code, driver, driverPhone);
            case StatusChanged(var code, _, _, var to, _, _) -> switch (to) {
                case CONFIRMED -> "বুকিং %s কনফার্ম করা হয়েছে। ধন্যবাদ! - অয়ন ট্রান্সপোর্ট".formatted(code);
                case COMPLETED -> "বুকিং %s সম্পন্ন হয়েছে। আমাদের সেবা নেওয়ার জন্য ধন্যবাদ!".formatted(code);
                case CANCELLED -> "বুকিং %s বাতিল করা হয়েছে। প্রয়োজনে কল করুন: 01949308449".formatted(code);
                default -> null;   // IN_PROGRESS etc.: no SMS
            };
        };
        if (message != null) sms.send(event.customerPhone(), message);
    }
}
