package com.ayontransport.pricing;

import com.ayontransport.pricing.PricingDtos.FareBreakdown;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Duration;

/**
 * Pure, side-effect-free fare logic (unit tested).
 *   total = max(minimumFare, baseFare + km * perKm + labourCount * labourCharge), rounded up to the nearest 10 BDT.
 * Trip duration (used to block the vehicle's calendar) assumes a round trip at ~25 km/h on rural roads
 * plus 1 hour for loading/unloading.
 */
@Component
public class FareCalculator {

    private static final BigDecimal TEN = BigDecimal.TEN;
    private static final double AVG_SPEED_KMH = 25.0;

    public FareBreakdown estimate(PricingDtos.PricingRuleResponse rule, BigDecimal km, int labourCount) {
        BigDecimal distance = rule.perKmRate().multiply(km);
        BigDecimal labour = rule.labourCharge().multiply(BigDecimal.valueOf(labourCount));
        BigDecimal raw = rule.baseFare().add(distance).add(labour);
        BigDecimal total = raw.max(rule.minimumFare())
                .divide(TEN, 0, RoundingMode.CEILING).multiply(TEN);
        return new FareBreakdown(rule.baseFare(), distance.setScale(2, RoundingMode.HALF_UP),
                labour, rule.minimumFare(), total.setScale(2, RoundingMode.UNNECESSARY),
                (int) estimatedDuration(km).toHours());
    }

    public Duration estimatedDuration(BigDecimal km) {
        double hours = Math.ceil((km.doubleValue() * 2) / AVG_SPEED_KMH) + 1;
        return Duration.ofHours((long) Math.max(2, hours));
    }
}
