package com.dineflow.tenant.service;

import com.dineflow.branch.domain.Branch;
import com.dineflow.branch.repository.BranchRepository;
import com.dineflow.common.exception.BusinessException;
import com.dineflow.identity.domain.MembershipStatus;
import com.dineflow.identity.domain.Role;
import com.dineflow.identity.domain.StaffCredentials;
import com.dineflow.identity.domain.User;
import com.dineflow.identity.domain.UserMembership;
import com.dineflow.identity.domain.UserStatus;
import com.dineflow.identity.repository.RoleRepository;
import com.dineflow.identity.repository.UserMembershipRepository;
import com.dineflow.identity.repository.UserRepository;
import com.dineflow.security.DineFlowPrincipal;
import com.dineflow.tenant.domain.HotelProfile;
import com.dineflow.tenant.domain.SystemAuditLog;
import com.dineflow.tenant.domain.Tenant;
import com.dineflow.tenant.domain.TenantLifecycleStateMachine;
import com.dineflow.tenant.dto.RegisterTenantRequest;
import com.dineflow.tenant.dto.RegisterTenantResponse;
import com.dineflow.tenant.dto.TenantSummaryResponse;
import com.dineflow.tenant.repository.HotelProfileRepository;
import com.dineflow.tenant.repository.SystemAuditLogRepository;
import com.dineflow.tenant.repository.TenantRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.math.BigDecimal;
import java.time.ZoneId;
import java.util.Currency;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * Transactional multi-tenant onboarding & lifecycle management service.
 * Provisions Tenant + HotelProfile + Main Branch + Owner User + StaffCredentials + HOTEL_OWNER
 * membership atomically without ever granting platform-level authorities.
 */
@Service
public class TenantOnboardingService {

    private static final Logger log = LoggerFactory.getLogger(TenantOnboardingService.class);

    public static final Set<String> ALLOWED_BUSINESS_TYPES = Set.of(
            "RESTAURANT", "HOTEL", "CAFE", "CLOUD_KITCHEN", "RESORT", "BAR_LOUNGE"
    );

    private final TenantRepository tenantRepository;
    private final HotelProfileRepository hotelProfileRepository;
    private final BranchRepository branchRepository;
    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final UserMembershipRepository membershipRepository;
    private final SystemAuditLogRepository auditLogRepository;
    private final PasswordEncoder passwordEncoder;
    private final TransactionTemplate transactionTemplate;
    private final TransactionTemplate requiresNewTx;

    public TenantOnboardingService(TenantRepository tenantRepository,
                                   HotelProfileRepository hotelProfileRepository,
                                   BranchRepository branchRepository,
                                   UserRepository userRepository,
                                   RoleRepository roleRepository,
                                   UserMembershipRepository membershipRepository,
                                   SystemAuditLogRepository auditLogRepository,
                                   PasswordEncoder passwordEncoder,
                                   TransactionTemplate transactionTemplate) {
        this.tenantRepository = tenantRepository;
        this.hotelProfileRepository = hotelProfileRepository;
        this.branchRepository = branchRepository;
        this.userRepository = userRepository;
        this.roleRepository = roleRepository;
        this.membershipRepository = membershipRepository;
        this.auditLogRepository = auditLogRepository;
        this.passwordEncoder = passwordEncoder;
        this.transactionTemplate = transactionTemplate;
        this.requiresNewTx = new TransactionTemplate(transactionTemplate.getTransactionManager());
        this.requiresNewTx.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
    }

    public RegisterTenantResponse registerBusiness(RegisterTenantRequest request, String ipAddress, String userAgent) {
        String businessType = normalizeBusinessType(request.businessType());
        String currencyCode = validateCurrency(request.currencyCode());
        String timezone = validateTimezone(request.timezone());
        String normalizedEmail = request.contactEmail().trim().toLowerCase(Locale.ROOT);

        recordAudit(null, "PUBLIC", "ANONYMOUS", "REGISTRATION_INITIATED", "TENANT", null,
                "{\"businessType\":\"" + businessType + "\",\"country\":\"" + safeJson(request.country()) + "\"}",
                ipAddress, userAgent);

        try {
            return transactionTemplate.execute(status -> {
                if (userRepository.findByEmailIgnoreCase(normalizedEmail).isPresent()) {
                    // Generic conflict message avoids unnecessary account enumeration details
                    throw new BusinessException(
                            "Unable to complete registration with the provided contact details. Please sign in or use different contact details.",
                            HttpStatus.CONFLICT,
                            "REGISTRATION_CONFLICT"
                    );
                }

                Role ownerRole = roleRepository.findByCode("HOTEL_OWNER")
                        .orElseThrow(() -> new BusinessException("HOTEL_OWNER system role not initialized",
                                HttpStatus.INTERNAL_SERVER_ERROR, "ROLE_NOT_FOUND"));

                // 1. Create Tenant in PENDING_SETUP with unverified contact flags
                String slug = generateUniqueSlug(request.businessName());
                Tenant tenant = new Tenant();
                tenant.setSlug(slug);
                tenant.setBusinessName(request.businessName().trim());
                tenant.setBusinessType(businessType);
                tenant.setStatus(TenantLifecycleStateMachine.PENDING_SETUP);
                tenant.setOnboardingStep("PROFILE_INITIALIZED");
                tenant.setSubscriptionPlan("TRIAL");
                tenant.setEmailVerified(false);
                tenant.setPhoneVerified(false);
                tenant = tenantRepository.saveAndFlush(tenant);

                recordAuditInCurrentTx(tenant.getId(), "SYSTEM", "SYSTEM", "TENANT_CREATED",
                        "TENANT", tenant.getId().toString(), "{\"slug\":\"" + slug + "\"}", ipAddress, userAgent);

                // 2. Initialize HotelProfile with validated currency, timezone, country & address
                HotelProfile profile = new HotelProfile();
                profile.setTenantId(tenant.getId());
                profile.setContactEmail(normalizedEmail);
                profile.setContactPhone(request.contactPhone().trim());
                profile.setAddressLine1(request.addressLine1().trim());
                profile.setAddressLine2(request.addressLine2() != null ? request.addressLine2().trim() : null);
                profile.setCity(request.city().trim());
                profile.setCountry(request.country().trim());
                profile.setTimezone(timezone);
                profile.setCurrencyCode(currencyCode);
                profile.setTaxPercentage(new BigDecimal("5.00"));
                profile.setServiceChargePercentage(BigDecimal.ZERO);
                hotelProfileRepository.save(profile);

                // 3. Provision Main Branch
                Branch mainBranch = new Branch(
                        request.businessName().trim() + " — Main Branch",
                        "MAIN",
                        request.addressLine1().trim() + ", " + request.city().trim(),
                        request.contactPhone().trim(),
                        true,
                        true
                );
                mainBranch.setTenantId(tenant.getId());
                mainBranch = branchRepository.save(mainBranch);

                // 4. Create Owner User & BCrypt Credentials
                User owner = new User();
                owner.setEmail(normalizedEmail);
                owner.setFullName(request.ownerName().trim());
                owner.setPhoneNumber(request.contactPhone().trim());
                owner.setStatus(UserStatus.ACTIVE);

                StaffCredentials credentials = new StaffCredentials();
                credentials.setUser(owner);
                credentials.setPasswordHash(passwordEncoder.encode(request.password()));
                owner.setCredentials(credentials);
                owner = userRepository.saveAndFlush(owner);

                // 5. Associate strictly with HOTEL_OWNER role for ONLY this new tenant
                UserMembership membership = new UserMembership();
                membership.setUser(owner);
                membership.setTenantId(tenant.getId());
                membership.setRole(ownerRole);
                membership.setStatus(MembershipStatus.ACTIVE);
                membershipRepository.saveAndFlush(membership);

                recordAuditInCurrentTx(tenant.getId(), owner.getId().toString(), "STAFF",
                        "OWNER_MEMBERSHIP_CREATED", "USER_MEMBERSHIP", owner.getId().toString(),
                        "{\"role\":\"HOTEL_OWNER\"}", ipAddress, userAgent);

                recordAuditInCurrentTx(tenant.getId(), owner.getId().toString(), "STAFF",
                        "PROVISIONING_COMPLETED", "TENANT", tenant.getId().toString(),
                        "{\"status\":\"PENDING_SETUP\",\"mainBranchId\":\"" + mainBranch.getId() + "\"}",
                        ipAddress, userAgent);

                log.info("Tenant provisioned cleanly: tenantId={} slug={} type={} currency={}",
                        tenant.getId(), tenant.getSlug(), businessType, currencyCode);

                return new RegisterTenantResponse(
                        tenant.getId(),
                        tenant.getSlug(),
                        tenant.getBusinessName(),
                        tenant.getBusinessType(),
                        tenant.getStatus(),
                        tenant.getOnboardingStep(),
                        mainBranch.getId(),
                        currencyCode,
                        timezone,
                        profile.getCountry(),
                        tenant.isEmailVerified(),
                        tenant.isPhoneVerified(),
                        ownerRole.getCode(),
                        tenant.getCreatedAt()
                );
            });
        } catch (DataIntegrityViolationException dive) {
            recordAudit(null, "PUBLIC", "ANONYMOUS", "PROVISIONING_FAILED", "TENANT", null,
                    "{\"reason\":\"CONCURRENT_CONFLICT\"}", ipAddress, userAgent);
            throw new BusinessException(
                    "Unable to complete registration with the provided contact details. Please sign in or try again.",
                    HttpStatus.CONFLICT,
                    "REGISTRATION_CONFLICT"
            );
        } catch (BusinessException be) {
            recordAudit(null, "PUBLIC", "ANONYMOUS", "PROVISIONING_FAILED", "TENANT", null,
                    "{\"reason\":\"" + safeJson(be.getErrorCode()) + "\"}", ipAddress, userAgent);
            throw be;
        } catch (RuntimeException ex) {
            recordAudit(null, "PUBLIC", "ANONYMOUS", "PROVISIONING_FAILED", "TENANT", null,
                    "{\"reason\":\"INTERNAL_ERROR\"}", ipAddress, userAgent);
            log.error("Tenant provisioning failed: {}", ex.getMessage());
            throw ex;
        }
    }

    @Transactional(readOnly = true)
    public List<TenantSummaryResponse> listTenants(String statusFilter, String search) {
        String normStatus = statusFilter != null && !statusFilter.isBlank() ? statusFilter.trim().toUpperCase(Locale.ROOT) : null;
        String q = search != null && !search.isBlank() ? search.trim().toLowerCase(Locale.ROOT) : null;

        return tenantRepository.findAllByOrderByCreatedAtDesc().stream()
                .filter(t -> normStatus == null || normStatus.equalsIgnoreCase(t.getStatus()))
                .filter(t -> q == null
                        || t.getBusinessName().toLowerCase(Locale.ROOT).contains(q)
                        || t.getSlug().toLowerCase(Locale.ROOT).contains(q))
                .map(this::toSummary)
                .toList();
    }

    @Transactional(readOnly = true)
    public TenantSummaryResponse getTenant(UUID tenantId) {
        Tenant tenant = tenantRepository.findById(tenantId)
                .orElseThrow(() -> new BusinessException("Tenant not found", HttpStatus.NOT_FOUND, "TENANT_NOT_FOUND"));
        return toSummary(tenant);
    }

    @Transactional
    public TenantSummaryResponse activateTenant(DineFlowPrincipal actor, UUID tenantId, String ip, String ua) {
        Tenant tenant = tenantRepository.findById(tenantId)
                .orElseThrow(() -> new BusinessException("Tenant not found", HttpStatus.NOT_FOUND, "TENANT_NOT_FOUND"));
        TenantLifecycleStateMachine.assertValidTransition(tenant.getStatus(), TenantLifecycleStateMachine.ACTIVE);

        String prev = tenant.getStatus();
        tenant.setStatus(TenantLifecycleStateMachine.ACTIVE);
        tenant.setOnboardingStep("COMPLETED");
        tenant.setSuspendedReason(null);
        tenant = tenantRepository.save(tenant);

        recordAuditInCurrentTx(tenant.getId(), actor.getUserId().toString(), "PLATFORM",
                "TENANT_ACTIVATED", "TENANT", tenant.getId().toString(),
                "{\"from\":\"" + prev + "\",\"to\":\"ACTIVE\"}", ip, ua);

        return toSummary(tenant);
    }

    @Transactional
    public TenantSummaryResponse suspendTenant(DineFlowPrincipal actor, UUID tenantId, String reason, String ip, String ua) {
        if (reason == null || reason.isBlank()) {
            throw new BusinessException("Suspension reason is required", HttpStatus.BAD_REQUEST, "REASON_REQUIRED");
        }
        Tenant tenant = tenantRepository.findById(tenantId)
                .orElseThrow(() -> new BusinessException("Tenant not found", HttpStatus.NOT_FOUND, "TENANT_NOT_FOUND"));
        TenantLifecycleStateMachine.assertValidTransition(tenant.getStatus(), TenantLifecycleStateMachine.SUSPENDED);

        String prev = tenant.getStatus();
        tenant.setStatus(TenantLifecycleStateMachine.SUSPENDED);
        tenant.setSuspendedReason(reason.trim());
        tenant = tenantRepository.save(tenant);

        recordAuditInCurrentTx(tenant.getId(), actor.getUserId().toString(), "PLATFORM",
                "TENANT_SUSPENDED", "TENANT", tenant.getId().toString(),
                "{\"from\":\"" + prev + "\",\"to\":\"SUSPENDED\",\"reason\":\"" + safeJson(reason) + "\"}", ip, ua);

        return toSummary(tenant);
    }

    @Transactional
    public TenantSummaryResponse closeTenant(DineFlowPrincipal actor, UUID tenantId, String reason, String ip, String ua) {
        Tenant tenant = tenantRepository.findById(tenantId)
                .orElseThrow(() -> new BusinessException("Tenant not found", HttpStatus.NOT_FOUND, "TENANT_NOT_FOUND"));
        TenantLifecycleStateMachine.assertValidTransition(tenant.getStatus(), TenantLifecycleStateMachine.CLOSED);

        String prev = tenant.getStatus();
        tenant.setStatus(TenantLifecycleStateMachine.CLOSED);
        tenant.setSuspendedReason(reason != null && !reason.isBlank() ? reason.trim() : "Account closed");
        tenant = tenantRepository.save(tenant);

        // Historical financial/order records are strictly preserved (never deleted)
        recordAuditInCurrentTx(tenant.getId(), actor.getUserId().toString(), "PLATFORM",
                "TENANT_CLOSED", "TENANT", tenant.getId().toString(),
                "{\"from\":\"" + prev + "\",\"to\":\"CLOSED\"}", ip, ua);

        return toSummary(tenant);
    }

    public Map<String, Object> getOnboardingOptions() {
        return Map.of(
                "businessTypes", List.of("RESTAURANT", "HOTEL", "CAFE", "CLOUD_KITCHEN", "RESORT", "BAR_LOUNGE"),
                "currencies", List.of("INR", "USD", "EUR", "GBP", "AED", "SGD", "AUD", "CAD"),
                "countries", List.of("India", "United States", "United Kingdom", "United Arab Emirates", "Singapore", "Australia", "Canada", "Germany"),
                "timezones", List.of(
                        "Asia/Kolkata", "America/New_York", "America/Los_Angeles",
                        "Europe/London", "Europe/Berlin", "Asia/Dubai", "Asia/Singapore", "Australia/Sydney"
                )
        );
    }

    private String normalizeBusinessType(String raw) {
        String norm = raw == null ? "" : raw.trim().toUpperCase(Locale.ROOT);
        if (!ALLOWED_BUSINESS_TYPES.contains(norm)) {
            throw new BusinessException("Unsupported business type: " + raw, HttpStatus.BAD_REQUEST, "INVALID_BUSINESS_TYPE");
        }
        return norm;
    }

    private String validateCurrency(String raw) {
        String norm = raw == null ? "" : raw.trim().toUpperCase(Locale.ROOT);
        try {
            Currency.getInstance(norm);
            return norm;
        } catch (IllegalArgumentException e) {
            throw new BusinessException("Unsupported ISO-4217 currency code: " + raw, HttpStatus.BAD_REQUEST, "INVALID_CURRENCY");
        }
    }

    private String validateTimezone(String raw) {
        try {
            return ZoneId.of(raw.trim()).getId();
        } catch (Exception e) {
            throw new BusinessException("Invalid IANA timezone: " + raw, HttpStatus.BAD_REQUEST, "INVALID_TIMEZONE");
        }
    }

    private String generateUniqueSlug(String businessName) {
        String base = businessName.toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9]+", "-")
                .replaceAll("^-+|-+$", "");
        if (base.isBlank()) base = "business";
        if (base.length() > 48) base = base.substring(0, 48);
        String candidate = base;
        int suffix = 1;
        while (tenantRepository.existsBySlugIgnoreCase(candidate)) {
            candidate = base + "-" + (++suffix);
            if (suffix > 20) {
                candidate = base + "-" + UUID.randomUUID().toString().substring(0, 6);
                break;
            }
        }
        return candidate;
    }

    private TenantSummaryResponse toSummary(Tenant tenant) {
        HotelProfile profile = hotelProfileRepository.findByTenantId(tenant.getId()).orElse(null);
        return new TenantSummaryResponse(
                tenant.getId(),
                tenant.getSlug(),
                tenant.getBusinessName(),
                tenant.getBusinessType(),
                tenant.getStatus(),
                tenant.getOnboardingStep(),
                tenant.getSubscriptionPlan(),
                tenant.isEmailVerified(),
                tenant.isPhoneVerified(),
                tenant.getSuspendedReason(),
                profile != null ? profile.getCountry() : null,
                profile != null ? profile.getTimezone() : null,
                profile != null ? profile.getCurrencyCode() : null,
                profile != null ? profile.getCity() : null,
                tenant.getCreatedAt()
        );
    }

    private void recordAudit(UUID tenantId, String actorId, String actorType, String action,
                             String resourceType, String resourceId, String detailsJson,
                             String ip, String ua) {
        try {
            requiresNewTx.executeWithoutResult(s ->
                    auditLogRepository.save(new SystemAuditLog(
                            tenantId, actorId, actorType, action, resourceType, resourceId, detailsJson, ip, ua)));
        } catch (Exception e) {
            log.warn("Non-fatal audit log write failure for action={}: {}", action, e.getMessage());
        }
    }

    private void recordAuditInCurrentTx(UUID tenantId, String actorId, String actorType, String action,
                                        String resourceType, String resourceId, String detailsJson,
                                        String ip, String ua) {
        auditLogRepository.save(new SystemAuditLog(
                tenantId, actorId, actorType, action, resourceType, resourceId, detailsJson, ip, ua));
    }

    private static String safeJson(String input) {
        return input == null ? "" : input.replace("\"", "'").replaceAll("[\\r\\n]", " ");
    }
}
