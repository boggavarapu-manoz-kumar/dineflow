package com.dineflow.tenant.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * Self-service business registration request.
 * Deliberately excludes tenantId, role, subscriptionPlan, and verification flags so clients
 * cannot manipulate tenant identity or escalate privileges.
 */
public record RegisterTenantRequest(
        @NotBlank(message = "Business name is required")
        @Size(min = 2, max = 128, message = "Business name must be between 2 and 128 characters")
        String businessName,

        @NotBlank(message = "Business type is required")
        String businessType,

        @NotBlank(message = "Owner full name is required")
        @Size(min = 2, max = 128, message = "Owner name must be between 2 and 128 characters")
        String ownerName,

        @NotBlank(message = "Contact email is required")
        @Email(message = "Valid contact email is required")
        @Size(max = 255)
        String contactEmail,

        @NotBlank(message = "Contact phone is required")
        @Pattern(regexp = "^[+0-9\\s\\-()]{7,32}$", message = "Valid contact phone number is required")
        String contactPhone,

        @NotBlank(message = "Password is required")
        @Size(min = 8, max = 128, message = "Password must be at least 8 characters")
        String password,

        @NotBlank(message = "Country is required")
        @Size(min = 2, max = 100)
        String country,

        @NotBlank(message = "Timezone is required")
        @Size(max = 64)
        String timezone,

        @NotBlank(message = "Default currency code is required")
        @Pattern(regexp = "^[A-Za-z]{3}$", message = "Currency must be a 3-letter ISO-4217 code")
        String currencyCode,

        @NotBlank(message = "Street address is required")
        @Size(min = 3, max = 255)
        String addressLine1,

        @Size(max = 255)
        String addressLine2,

        @NotBlank(message = "City is required")
        @Size(min = 2, max = 100)
        String city
) {}
