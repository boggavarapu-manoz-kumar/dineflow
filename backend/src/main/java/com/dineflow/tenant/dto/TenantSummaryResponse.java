package com.dineflow.tenant.dto;

import java.time.Instant;
import java.util.UUID;

public record TenantSummaryResponse(
        UUID tenantId,
        String slug,
        String businessName,
        String businessType,
        String status,
        String onboardingStep,
        String subscriptionPlan,
        boolean emailVerified,
        boolean phoneVerified,
        String suspendedReason,
        String country,
        String timezone,
        String currencyCode,
        String city,
        Instant createdAt
) {}
