package com.dineflow.gateway;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.EnableConfigurationProperties;

@SpringBootApplication
@EnableConfigurationProperties(GatewayRoutingProperties.class)
public class DineflowGatewayApplication {

    public static void main(String[] args) {
        SpringApplication.run(DineflowGatewayApplication.class, args);
    }
}
