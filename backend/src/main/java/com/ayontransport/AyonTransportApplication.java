package com.ayontransport;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;

@SpringBootApplication
@ConfigurationPropertiesScan
public class AyonTransportApplication {
    public static void main(String[] args) {
        SpringApplication.run(AyonTransportApplication.class, args);
    }
}
