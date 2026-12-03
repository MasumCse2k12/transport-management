package com.ayontransport.otp;

import com.ayontransport.common.AppException;
import com.ayontransport.common.RateLimiter;
import com.ayontransport.config.AppProperties;
import com.ayontransport.config.AppProperties.Otp.Mode;
import com.ayontransport.notification.SmsGateway;
import com.ayontransport.otp.OtpDtos.CustomerSession;
import com.ayontransport.otp.OtpDtos.OtpSent;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.List;

/**
 * Phone verification for customers.
 * Redis keys:  ayon:otp:code:{phone}  (TTL = code-ttl)   ayon:otp:attempts:{phone}
 * On success the customer gets a short-lived JWT (role CUSTOMER, subject = phone) used for /api/customer/**.
 */
@Service
public class OtpService {

    private static final Logger log = LoggerFactory.getLogger(OtpService.class);

    private final StringRedisTemplate redis;
    private final RateLimiter rateLimiter;
    private final SmsGateway sms;
    private final JwtEncoder jwtEncoder;
    private final AppProperties.Otp cfg;
    private final SecureRandom random = new SecureRandom();

    public OtpService(StringRedisTemplate redis, RateLimiter rateLimiter, SmsGateway sms,
                      JwtEncoder jwtEncoder, AppProperties props) {
        this.redis = redis;
        this.rateLimiter = rateLimiter;
        this.sms = sms;
        this.jwtEncoder = jwtEncoder;
        this.cfg = props.otp();
    }

    @EventListener(ApplicationReadyEvent.class)
    void warnIfBypass() {
        if (cfg.mode() == Mode.BYPASS) {
            log.warn("OTP is in BYPASS mode: the code is the last {} digits of the phone number. "
                    + "Set OTP_MODE=SMS once a real SMS gateway is integrated.", cfg.bypassDigits());
        }
    }

    /** The bypass code: last N digits of the phone number. */
    static String bypassCode(String phone, int digits) {
        return phone.substring(phone.length() - digits);
    }

    public OtpSent send(String phone, String clientIp) {
        rateLimiter.check("otp:phone:" + phone, 5, Duration.ofMinutes(15));
        rateLimiter.check("otp:ip:" + clientIp, 20, Duration.ofMinutes(15));

        String code = switch (cfg.mode()) {
            case BYPASS -> bypassCode(phone, cfg.bypassDigits());
            case SMS -> "%06d".formatted(random.nextInt(1_000_000));
        };
        redis.opsForValue().set(codeKey(phone), code, cfg.codeTtl());
        redis.delete(attemptsKey(phone));

        if (cfg.mode() == Mode.SMS) {
            sms.send(phone, "অয়ন ট্রান্সপোর্ট: আপনার OTP কোড " + code + "। " + cfg.codeTtl().toMinutes() + " মিনিট বৈধ।");
        }
        return new OtpSent(cfg.mode() == Mode.BYPASS, code.length(), cfg.codeTtl().toSeconds());
    }

    public CustomerSession verify(String phone, String code) {
        String expected = redis.opsForValue().get(codeKey(phone));
        if (expected == null) {
            throw new AppException.BadRequest("Code expired or not requested. Please request a new code.");
        }
        Long attempts = redis.opsForValue().increment(attemptsKey(phone));
        redis.expire(attemptsKey(phone), cfg.codeTtl());
        if (attempts != null && attempts > cfg.maxAttempts()) {
            redis.delete(List.of(codeKey(phone), attemptsKey(phone)));
            throw new AppException.TooManyRequests("Too many wrong attempts. Please request a new code.");
        }
        if (!MessageDigest.isEqual(expected.getBytes(StandardCharsets.UTF_8), code.getBytes(StandardCharsets.UTF_8))) {
            throw new AppException.BadRequest("Wrong code. Please try again.");
        }
        redis.delete(List.of(codeKey(phone), attemptsKey(phone)));
        return issueSession(phone);
    }

    private CustomerSession issueSession(String phone) {
        Instant now = Instant.now();
        Instant exp = now.plus(cfg.sessionTtl());
        var claims = JwtClaimsSet.builder()
                .issuer("ayon-transport")
                .subject(phone)
                .issuedAt(now)
                .expiresAt(exp)
                .claim("roles", List.of("CUSTOMER"))
                .build();
        String token = jwtEncoder.encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims))
                .getTokenValue();
        return new CustomerSession(token, phone, exp);
    }

    private static String codeKey(String phone) { return "ayon:otp:code:" + phone; }
    private static String attemptsKey(String phone) { return "ayon:otp:attempts:" + phone; }
}
