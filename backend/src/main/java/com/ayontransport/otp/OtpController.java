package com.ayontransport.otp;

import com.ayontransport.otp.OtpDtos.*;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/public/otp")
public class OtpController {

    private final OtpService otpService;

    public OtpController(OtpService otpService) {
        this.otpService = otpService;
    }

    @PostMapping("/request")
    public OtpSent request(@Valid @RequestBody OtpRequest req, HttpServletRequest http) {
        String xff = http.getHeader("X-Forwarded-For");
        String ip = xff != null && !xff.isBlank() ? xff.split(",")[0].trim() : http.getRemoteAddr();
        return otpService.send(req.phone(), ip);
    }

    @PostMapping("/verify")
    public CustomerSession verify(@Valid @RequestBody OtpVerifyRequest req) {
        return otpService.verify(req.phone(), req.code());
    }
}
