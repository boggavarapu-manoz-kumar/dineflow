package com.dineflow.tenant.domain;

import com.dineflow.common.domain.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

/**
 * JPA mapping of the tenants table (V1 + V22 migrations).
 * Represents a subscribing hospitality business with explicit lifecycle states:
 * PENDING_SETUP, ACTIVE, SUSPENDED, CLOSED.
 */
@Entity
@Table(name = "tenants")
public class Tenant extends BaseEntity {

    @Column(name = "slug", nullable = false, length = 64, unique = true)
    private String slug;

    @Column(name = "business_name", nullable = false, length = 128)
    private String businessName;

    @Column(name = "business_type", nullable = false, length = 64)
    private String businessType = "RESTAURANT";

    @Column(name = "status", nullable = false, length = 32)
    private String status = TenantLifecycleStateMachine.PENDING_SETUP;

    @Column(name = "onboarding_step", nullable = false, length = 64)
    private String onboardingStep = "COMPLETED";

    @Column(name = "subscription_plan", nullable = false, length = 32)
    private String subscriptionPlan = "TRIAL";

    @Column(name = "email_verified", nullable = false)
    private boolean emailVerified = false;

    @Column(name = "phone_verified", nullable = false)
    private boolean phoneVerified = false;

    @Column(name = "suspended_reason", length = 512)
    private String suspendedReason;

    public Tenant() {
    }

    public String getSlug() { return slug; }
    public void setSlug(String slug) { this.slug = slug; }

    public String getBusinessName() { return businessName; }
    public void setBusinessName(String businessName) { this.businessName = businessName; }

    public String getBusinessType() { return businessType; }
    public void setBusinessType(String businessType) { this.businessType = businessType; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public String getOnboardingStep() { return onboardingStep; }
    public void setOnboardingStep(String onboardingStep) { this.onboardingStep = onboardingStep; }

    public String getSubscriptionPlan() { return subscriptionPlan; }
    public void setSubscriptionPlan(String subscriptionPlan) { this.subscriptionPlan = subscriptionPlan; }

    public boolean isEmailVerified() { return emailVerified; }
    public void setEmailVerified(boolean emailVerified) { this.emailVerified = emailVerified; }

    public boolean isPhoneVerified() { return phoneVerified; }
    public void setPhoneVerified(boolean phoneVerified) { this.phoneVerified = phoneVerified; }

    public String getSuspendedReason() { return suspendedReason; }
    public void setSuspendedReason(String suspendedReason) { this.suspendedReason = suspendedReason; }
}
