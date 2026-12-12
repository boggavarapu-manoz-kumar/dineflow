package com.dineflow.tenant.controller;

import com.dineflow.common.api.ApiResponse;
import com.dineflow.security.DineFlowPrincipal;
import com.dineflow.tenant.dto.TenantSummaryResponse;
import com.dineflow.tenant.service.TenantOnboardingService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/platform/tenants")
public class PlatformTenantController {

    public record LifecycleReasonRequest(
            @NotBlank(message = "Reason is required")
            @Size(min = 3, max = 512)
            String reason
    ) {}

    private final TenantOnboardingService onboardingService;

    public PlatformTenantController(TenantOnboardingService onboardingService) {
        this.onboardingService = onboardingService;
    }

    @GetMapping
    @PreAuthorize("hasAuthority('TENANT_VIEW') or hasAuthority('PLATFORM_MANAGE')")
    public ResponseEntity<ApiResponse<List<TenantSummaryResponse>>> listTenants(
            @RequestParam(value = "status", required = false) String status,
            @RequestParam(value = "search", required = false) String search) {
        return ResponseEntity.ok(ApiResponse.ok(onboardingService.listTenants(status, search), "Tenants retrieved"));
    }

    @GetMapping("/{tenantId}")
    @PreAuthorize("hasAuthority('TENANT_VIEW') or hasAuthority('PLATFORM_MANAGE')")
    public ResponseEntity<ApiResponse<TenantSummaryResponse>> getTenant(@PathVariable("tenantId") UUID tenantId) {
        return ResponseEntity.ok(ApiResponse.ok(onboardingService.getTenant(tenantId), "Tenant retrieved"));
    }

    @PostMapping("/{tenantId}/activate")
    @PreAuthorize("hasAuthority('TENANT_MANAGE') or hasAuthority('PLATFORM_MANAGE')")
    public ResponseEntity<ApiResponse<TenantSummaryResponse>> activateTenant(
            @AuthenticationPrincipal DineFlowPrincipal principal,
            @PathVariable("tenantId") UUID tenantId,
            HttpServletRequest servletRequest) {
        TenantSummaryResponse res = onboardingService.activateTenant(
                principal, tenantId, servletRequest.getRemoteAddr(), servletRequest.getHeader("User-Agent"));
        return ResponseEntity.ok(ApiResponse.ok(res, "Tenant activated"));
    }

    @PostMapping("/{tenantId}/suspend")
    @PreAuthorize("hasAuthority('TENANT_MANAGE') or hasAuthority('PLATFORM_MANAGE')")
    public ResponseEntity<ApiResponse<TenantSummaryResponse>> suspendTenant(
            @AuthenticationPrincipal DineFlowPrincipal principal,
            @PathVariable("tenantId") UUID tenantId,
            @Valid @RequestBody LifecycleReasonRequest request,
            HttpServletRequest servletRequest) {
        TenantSummaryResponse res = onboardingService.suspendTenant(
                principal, tenantId, request.reason(), servletRequest.getRemoteAddr(), servletRequest.getHeader("User-Agent"));
        return ResponseEntity.ok(ApiResponse.ok(res, "Tenant suspended"));
    }

    @PostMapping("/{tenantId}/close")
    @PreAuthorize("hasAuthority('TENANT_MANAGE') or hasAuthority('PLATFORM_MANAGE')")
    public ResponseEntity<ApiResponse<TenantSummaryResponse>> closeTenant(
            @AuthenticationPrincipal DineFlowPrincipal principal,
            @PathVariable("tenantId") UUID tenantId,
            @RequestBody(required = false) LifecycleReasonRequest request,
            HttpServletRequest servletRequest) {
        String reason = request != null ? request.reason() : "Account closed";
        TenantSummaryResponse res = onboardingService.closeTenant(
                principal, tenantId, reason, servletRequest.getRemoteAddr(), servletRequest.getHeader("User-Agent"));
        return ResponseEntity.ok(ApiResponse.ok(res, "Tenant closed"));
    }
}
