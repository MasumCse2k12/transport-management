package com.ayontransport.pricing;

import com.ayontransport.pricing.PricingDtos.PricingRuleResponse;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.Duration;

import static org.junit.jupiter.api.Assertions.assertEquals;

class FareCalculatorTest {

    private final FareCalculator calc = new FareCalculator();
    private final PricingRuleResponse medium = new PricingRuleResponse(VehicleType.MEDIUM_PICKUP, "", "",
            new BigDecimal("1200"), new BigDecimal("55"), new BigDecimal("250"), new BigDecimal("1800"), new BigDecimal("400"));

    @Test
    void appliesMinimumFareForShortTrips() {
        var fare = calc.estimate(medium, new BigDecimal("5"), 0);   // 1200 + 275 = 1475 < 1800
        assertEquals(new BigDecimal("1800.00"), fare.total());
    }

    @Test
    void addsDistanceAndLabourAndRoundsUpToTen() {
        var fare = calc.estimate(medium, new BigDecimal("23.3"), 2); // 1200 + 1281.5 + 800 = 3281.5 → 3290
        assertEquals(new BigDecimal("3290.00"), fare.total());
    }

    @Test
    void durationIsRoundTripPlusLoadingWithTwoHourMinimum() {
        assertEquals(Duration.ofHours(2), calc.estimatedDuration(new BigDecimal("3")));
        assertEquals(Duration.ofHours(5), calc.estimatedDuration(new BigDecimal("50")));  // 100km/25 = 4 + 1
    }
}
