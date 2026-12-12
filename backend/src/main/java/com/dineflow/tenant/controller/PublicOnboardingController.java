package com.dineflow.tenant.controller;

import com.dineflow.common.api.ApiResponse;
import com.dineflow.tenant.dto.RegisterTenantRequest;
import com.dineflow.tenant.dto.RegisterTenantResponse;
import com.dineflow.tenant.service.TenantOnboardingService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/v1/public/onboarding")
public class PublicOnboardingController {

    private final TenantOnboardingService onboardingService;

    public PublicOnboardingController(TenantOnboardingService onboardingService) {
        this.onboardingService = onboardingService;
    }

    @GetMapping("/options")
    public ResponseEntity<ApiResponse<Map<String, Object>>> getOptions() {
        return ResponseEntity.ok(ApiResponse.ok(onboardingService.getOnboardingOptions(), "Onboarding options retrieved"));
    }

    @PostMapping("/register")
    public ResponseEntity<ApiResponse<RegisterTenantResponse>> registerBusiness(
            @Valid @RequestBody RegisterTenantRequest request,
            HttpServletRequest servletRequest) {
        String ip = servletRequest.getRemoteAddr();
        String ua = servletRequest.getHeader("User-Agent");
        RegisterTenantResponse result = onboardingService.registerBusiness(request, ip, ua);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok(result, "Business registered successfully"));
    }
}
