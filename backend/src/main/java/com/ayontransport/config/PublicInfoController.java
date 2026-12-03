package com.ayontransport.config;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/** Business contact info served to the frontend so numbers live in one place (config). */
@RestController
public class PublicInfoController {

    public record BusinessInfo(String bkashNumber, String whatsappNumber) {}

    private final AppProperties props;

    public PublicInfoController(AppProperties props) {
        this.props = props;
    }

    @GetMapping("/api/public/info")
    public BusinessInfo info() {
        return new BusinessInfo(props.business().bkashNumber(), props.business().whatsappNumber());
    }
}
