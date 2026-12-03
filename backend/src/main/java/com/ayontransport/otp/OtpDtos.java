package com.ayontransport.otp;

import com.ayontransport.common.Validation;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

import java.time.Instant;

public final class OtpDtos {
    private OtpDtos() {}

    public record OtpRequest(@NotBlank @Pattern(regexp = Validation.BD_PHONE, message = Validation.BD_PHONE_MSG) String phone) {}

    public record OtpVerifyRequest(@NotBlank @Pattern(regexp = Validation.BD_PHONE, message = Validation.BD_PHONE_MSG) String phone,
                                   @NotBlank @Pattern(regexp = "^\\d{4,6}$", message = "Enter the code") String code) {}

    /** {@code bypass=true} tells the UI to show "enter the last N digits of your phone number". */
    public record OtpSent(boolean bypass, int codeLength, long expiresInSeconds) {}

    public record CustomerSession(String token, String phone, Instant expiresAt) {}
}
