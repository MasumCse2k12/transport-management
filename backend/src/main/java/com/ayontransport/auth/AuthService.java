package com.ayontransport.auth;

import com.ayontransport.auth.AuthDtos.LoginRequest;
import com.ayontransport.auth.AuthDtos.TokenResponse;
import com.ayontransport.common.RateLimiter;
import com.ayontransport.config.AppProperties;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.Instant;
import java.util.List;

@Service
public class AuthService {

    private final AdminUserRepository users;
    private final PasswordEncoder encoder;
    private final JwtEncoder jwtEncoder;
    private final RateLimiter rateLimiter;
    private final AppProperties props;

    public AuthService(AdminUserRepository users, PasswordEncoder encoder, JwtEncoder jwtEncoder,
                       RateLimiter rateLimiter, AppProperties props) {
        this.users = users;
        this.encoder = encoder;
        this.jwtEncoder = jwtEncoder;
        this.rateLimiter = rateLimiter;
        this.props = props;
    }

    public TokenResponse login(LoginRequest req, String clientIp) {
        rateLimiter.check("login:" + clientIp, 10, Duration.ofMinutes(15));   // brute-force protection

        var user = users.findByPhone(req.phone())
                .filter(AdminUser::isActive)
                .filter(u -> encoder.matches(req.password(), u.getPasswordHash()))
                .orElseThrow(() -> new BadCredentialsException("Invalid phone or password"));

        Instant now = Instant.now();
        Instant exp = now.plus(props.jwt().ttl());
        var claims = JwtClaimsSet.builder()
                .issuer("ayon-transport")
                .subject(user.getPhone())
                .issuedAt(now)
                .expiresAt(exp)
                .claim("name", user.getFullName())
                .claim("roles", List.of(user.getRole().name()))
                .build();
        var header = JwsHeader.with(MacAlgorithm.HS256).build();
        String token = jwtEncoder.encode(JwtEncoderParameters.from(header, claims)).getTokenValue();
        return new TokenResponse(token, exp, user.getFullName(), user.getRole().name());
    }
}
