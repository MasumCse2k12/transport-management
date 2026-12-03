package com.ayontransport.common;

import org.springframework.stereotype.Component;

import java.security.SecureRandom;

/** Short, unambiguous codes (no 0/O/1/I) that are easy to read over the phone: AYN-7KQ2PX */
@Component
public class BookingCodeGenerator {
    private static final char[] ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ".toCharArray();
    private final SecureRandom random = new SecureRandom();

    public String next() {
        var sb = new StringBuilder("AYN-");
        for (int i = 0; i < 6; i++) sb.append(ALPHABET[random.nextInt(ALPHABET.length)]);
        return sb.toString();
    }
}
