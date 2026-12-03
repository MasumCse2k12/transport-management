package com.ayontransport.otp;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;

class OtpServiceTest {

    @Test
    void bypassCodeIsLastDigitsOfPhone() {
        assertEquals("5678", OtpService.bypassCode("01712345678", 4));
        assertEquals("45678", OtpService.bypassCode("01712345678", 5));
        assertEquals("345678", OtpService.bypassCode("01712345678", 6));
    }
}
