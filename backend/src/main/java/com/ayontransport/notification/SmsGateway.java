package com.ayontransport.notification;

/** Port for SMS delivery. Swap {@link LoggingSmsGateway} for a real BD gateway (SSL Wireless, BulkSMSBD, Alpha SMS...). */
public interface SmsGateway {
    void send(String phone, String message);
}
