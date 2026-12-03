package com.ayontransport.pricing;

import com.ayontransport.pricing.PricingDtos.*;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
public class PricingController {

    private final PricingService service;

    public PricingController(PricingService service) {
        this.service = service;
    }

    @GetMapping("/api/public/pricing")
    public List<PricingRuleResponse> pricing() {
        return service.all();
    }

    @PostMapping("/api/public/fare-estimate")
    public FareBreakdown estimate(@Valid @RequestBody FareEstimateRequest req) {
        return service.estimate(req);
    }

    @PutMapping("/api/admin/pricing/{type}")
    public PricingRuleResponse update(@PathVariable VehicleType type, @Valid @RequestBody UpdatePricingRequest req) {
        return service.update(type, req);
    }
}
