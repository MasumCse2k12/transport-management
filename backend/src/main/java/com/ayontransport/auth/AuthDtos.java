package com.ayontransport.auth;

import jakarta.validation.constraints.NotBlank;

import java.time.Instant;

public final class AuthDtos {
    private AuthDtos() {}

    public record LoginRequest(@NotBlank String phone, @NotBlank String password) {}

    public record TokenResponse(String accessToken, Instant expiresAt, String fullName, String role) {}
}
