package com.ayontransport.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.time.Duration;
import java.util.List;

@ConfigurationProperties(prefix = "app")
public record AppProperties(Jwt jwt, Admin admin, Cors cors, Business business, RateLimit rateLimit) {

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
}
