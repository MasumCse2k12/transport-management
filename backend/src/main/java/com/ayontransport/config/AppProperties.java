package com.ayontransport.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.time.Duration;
import java.util.List;

@ConfigurationProperties(prefix = "app")
public record AppProperties(Jwt jwt, Admin admin, Cors cors, Business business, RateLimit rateLimit, Otp otp) {

    public record Jwt(String secret, Duration ttl) {
        public Jwt {
            // Java 25 flexible constructor bodies make this kind of guard natural everywhere
            if (secret == null || secret.getBytes().length < 32) {
                throw new IllegalArgumentException("app.jwt.secret must be at least 32 bytes");
            }
        }
    }

    public record Admin(String bootstrapPhone, String bootstrapPassword, String bootstrapName) {}

    public record Cors(List<String> allowedOrigins) {}

    public record Business(String bkashNumber, String whatsappNumber) {}

    public record RateLimit(int bookingsPerHour) {}

    /**
     * OTP settings.
     * BYPASS: no SMS is sent; the code is the last {@code bypassDigits} digits of the phone number
     *         (temporary, until a real SMS gateway is integrated).
     * SMS:    a random 6-digit code is sent through the SmsGateway.
     */
    public record Otp(Mode mode, int bypassDigits, Duration codeTtl, int maxAttempts, Duration sessionTtl) {
        public enum Mode { BYPASS, SMS }

        public Otp {
            if (bypassDigits < 4 || bypassDigits > 6) {
                throw new IllegalArgumentException("app.otp.bypass-digits must be 4, 5 or 6");
            }
        }
    }
}
