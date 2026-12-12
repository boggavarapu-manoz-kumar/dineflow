-- ==============================================================================
-- Flyway Database Migration: V22__tenant_onboarding_and_lifecycle.sql
-- Description: Additive, backward-compatible columns for Sprint 7 tenant
--              onboarding, business metadata, contact verification flags,
--              timezone support, and tenant suspension tracking.
-- ==============================================================================

ALTER TABLE tenants
    ADD COLUMN IF NOT EXISTS business_type VARCHAR(64) NOT NULL DEFAULT 'RESTAURANT';

ALTER TABLE tenants
    ADD COLUMN IF NOT EXISTS onboarding_step VARCHAR(64) NOT NULL DEFAULT 'COMPLETED';

ALTER TABLE tenants
    ADD COLUMN IF NOT EXISTS email_verified BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE tenants
    ADD COLUMN IF NOT EXISTS phone_verified BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE tenants
    ADD COLUMN IF NOT EXISTS suspended_reason VARCHAR(512);

ALTER TABLE hotel_profiles
    ADD COLUMN IF NOT EXISTS timezone VARCHAR(64) NOT NULL DEFAULT 'Asia/Kolkata';

CREATE INDEX IF NOT EXISTS idx_tenants_business_type ON tenants(business_type);
