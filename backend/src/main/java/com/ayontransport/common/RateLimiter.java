package com.ayontransport.common;

import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;

import java.time.Duration;

/**
 * Fixed-window rate limiter on Redis: INCR + EXPIRE on first hit.
 * Key example: ayon:rl:booking:phone:01712345678
 */
@Component
public class RateLimiter {

    private final StringRedisTemplate redis;

    public RateLimiter(StringRedisTemplate redis) {
        this.redis = redis;
    }

    public void check(String bucket, int limit, Duration window) {
        String key = "ayon:rl:" + bucket;
        Long count = redis.opsForValue().increment(key);
        if (count != null && count == 1L) {
            redis.expire(key, window);
        }
        if (count != null && count > limit) {
            throw new AppException.TooManyRequests("Too many requests. Please try again later or call us directly.");
        }
    }
}
