package com.ayontransport.config;

import org.springframework.cache.annotation.EnableCaching;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableAsync;

/**
 * Redis-backed Spring Cache (JDK serialization; cached DTOs are Serializable records)
 * and @Async for side effects such as SMS notifications.
 * With spring.threads.virtual.enabled=true the async executor uses virtual threads.
 */
@Configuration
@EnableCaching
@EnableAsync
public class AsyncCacheConfig {
    public static final String VEHICLES_CACHE = "publicVehicles";
    public static final String PRICING_CACHE = "pricingRules";
    public static final String DASHBOARD_CACHE = "dashboard";
}
