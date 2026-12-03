package com.ayontransport.pricing;

import com.ayontransport.common.AppException;
import com.ayontransport.config.AsyncCacheConfig;
import com.ayontransport.pricing.PricingDtos.*;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

@Service
public class PricingService {

    private final PricingRuleRepository repo;
    private final FareCalculator calculator;

    public PricingService(PricingRuleRepository repo, FareCalculator calculator) {
        this.repo = repo;
        this.calculator = calculator;
    }

    @Cacheable(AsyncCacheConfig.PRICING_CACHE)
    @Transactional(readOnly = true)
    public List<PricingRuleResponse> all() {
        // ArrayList (Serializable) because the result is stored in Redis
        return new ArrayList<>(repo.findAll().stream()
                .sorted(Comparator.comparing(PricingRule::getVehicleType))
                .map(PricingRuleResponse::from)
                .toList());
    }

    public PricingRuleResponse forType(VehicleType type) {
        return all().stream().filter(r -> r.vehicleType() == type).findFirst()
                .orElseThrow(() -> new AppException.NotFound("Pricing for", type));
    }

    public FareBreakdown estimate(FareEstimateRequest req) {
        return calculator.estimate(forType(req.vehicleType()), req.distanceKm(), req.labourCount());
    }

    @CacheEvict(value = AsyncCacheConfig.PRICING_CACHE, allEntries = true)
    @Transactional
    public PricingRuleResponse update(VehicleType type, UpdatePricingRequest req) {
        var rule = repo.findByVehicleType(type).orElseThrow(() -> new AppException.NotFound("Pricing for", type));
        rule.update(req.baseFare(), req.perKmRate(), req.perHourWait(), req.minimumFare(), req.labourCharge());
        return PricingRuleResponse.from(rule);
    }
}
