package com.dineflow.tenant.dto;

import java.time.Instant;
import java.util.UUID;

public record RegisterTenantResponse(
        UUID tenantId,
        String slug,
        String businessName,
        String businessType,
        String status,
        String onboardingStep,
        UUID mainBranchId,
        String currencyCode,
        String timezone,
        String country,
        boolean emailVerified,
        boolean phoneVerified,
        String ownerRole,
        Instant createdAt
) {}
