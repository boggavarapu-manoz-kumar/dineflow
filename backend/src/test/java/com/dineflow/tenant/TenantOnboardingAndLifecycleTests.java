package com.dineflow.tenant;

import com.dineflow.common.exception.BusinessException;
import com.dineflow.identity.domain.Permission;
import com.dineflow.identity.domain.Role;
import com.dineflow.identity.domain.UserMembership;
import com.dineflow.identity.repository.PermissionRepository;
import com.dineflow.identity.repository.RoleRepository;
import com.dineflow.identity.repository.UserMembershipRepository;
import com.dineflow.identity.repository.UserRepository;
import com.dineflow.security.JwtTokenService;
import com.dineflow.tenant.domain.SystemAuditLog;
import com.dineflow.tenant.domain.TenantLifecycleStateMachine;
import com.dineflow.tenant.dto.RegisterTenantRequest;
import com.dineflow.tenant.dto.RegisterTenantResponse;
import com.dineflow.tenant.repository.SystemAuditLogRepository;
import com.dineflow.tenant.service.TenantOnboardingService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@ActiveProfiles("test")
class TenantOnboardingAndLifecycleTests {

    @Autowired private WebApplicationContext context;
    @Autowired private TenantOnboardingService onboardingService;
    @Autowired private UserRepository userRepository;
    @Autowired private RoleRepository roleRepository;
    @Autowired private PermissionRepository permissionRepository;
    @Autowired private UserMembershipRepository membershipRepository;
    @Autowired private SystemAuditLogRepository auditLogRepository;
    @Autowired private JwtTokenService jwtTokenService;

    private MockMvc mockMvc;
    private final ObjectMapper objectMapper = new ObjectMapper();

    @BeforeEach
    void setUp() {
        this.mockMvc = MockMvcBuilders.webAppContextSetup(context)
                .apply(springSecurity())
                .build();

        if (roleRepository.findByCode("HOTEL_OWNER").isEmpty()) {
            Permission billView = permissionRepository.findByCode("BILL_VIEW").orElseGet(() -> {
                Permission p = new Permission();
                p.setCode("BILL_VIEW");
                p.setDescription("View bills");
                p.setCategory("BILLING");
                return permissionRepository.save(p);
            });
            Permission hotelManage = permissionRepository.findByCode("HOTEL_MANAGE").orElseGet(() -> {
                Permission p = new Permission();
                p.setCode("HOTEL_MANAGE");
                p.setDescription("Manage hotel");
                p.setCategory("HOTEL");
                return permissionRepository.save(p);
            });
            Role ownerRole = new Role();
            ownerRole.setCode("HOTEL_OWNER");
            ownerRole.setName("Hotel Owner");
            ownerRole.setDescription("Hotel Business Owner");
            ownerRole.setSystemRole(true);
            ownerRole.setPermissions(java.util.Set.of(billView, hotelManage));
            roleRepository.save(ownerRole);
        }
    }

    private String superAdminJwt() {
        return "Bearer " + jwtTokenService.generateAccessToken(
                UUID.randomUUID(), null, null, "SUPER_ADMIN",
                List.of("PLATFORM_MANAGE", "TENANT_VIEW", "TENANT_MANAGE"), "STAFF"
        );
    }

    private RegisterTenantRequest validRequest(String businessName, String email) {
        return new RegisterTenantRequest(
                businessName,
                "HOTEL",
                "Clara Vance",
                email,
                "+1-212-555-0199",
                "StrongPass@2026",
                "United States",
                "America/New_York",
                "USD",
                "350 Madison Ave",
                "Suite 400",
                "New York"
        );
    }

    @Test
    void fullOnboardingLifecycleAuthorizationSuspensionAndIsolationVerified() throws Exception {
        String email = "owner-" + UUID.randomUUID().toString().substring(0, 8) + "@harborhotel.test";
        RegisterTenantRequest req = validRequest("Harbor Grand Hotel", email);

        // 1. Successful public registration (non-INR USD + America/New_York)
        MvcResult regRes = mockMvc.perform(post("/api/v1/public/onboarding/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.status").value("PENDING_SETUP"))
                .andExpect(jsonPath("$.data.currencyCode").value("USD"))
                .andExpect(jsonPath("$.data.timezone").value("America/New_York"))
                .andExpect(jsonPath("$.data.emailVerified").value(false))
                .andExpect(jsonPath("$.data.phoneVerified").value(false))
                .andExpect(jsonPath("$.data.ownerRole").value("HOTEL_OWNER"))
                .andReturn();

        JsonNode data = objectMapper.readTree(regRes.getResponse().getContentAsString()).path("data");
        UUID tenantId = UUID.fromString(data.path("tenantId").asText());
        assertNotNull(data.path("mainBranchId").asText());

        // Verify owner membership is strictly scoped to the new tenant & has ZERO platform permissions
        var ownerUser = userRepository.findByEmailIgnoreCase(email).orElseThrow();
        List<UserMembership> memberships = membershipRepository.findByUserId(ownerUser.getId());
        assertEquals(1, memberships.size());
        assertEquals(tenantId, memberships.get(0).getTenantId());
        assertEquals("HOTEL_OWNER", memberships.get(0).getRole().getCode());
        assertTrue(memberships.get(0).getRole().getPermissions().stream()
                .noneMatch(p -> p.getCode().startsWith("PLATFORM_") || p.getCode().equals("TENANT_MANAGE")));

        // Verify audit trail recorded TENANT_CREATED, OWNER_MEMBERSHIP_CREATED, PROVISIONING_COMPLETED
        List<String> actions = auditLogRepository.findAllByTenantIdOrderByCreatedAtDesc(tenantId).stream()
                .map(SystemAuditLog::getAction).toList();
        assertTrue(actions.contains("TENANT_CREATED"));
        assertTrue(actions.contains("OWNER_MEMBERSHIP_CREATED"));
        assertTrue(actions.contains("PROVISIONING_COMPLETED"));

        // 2. Duplicate registration rejected with 409 REGISTRATION_CONFLICT
        mockMvc.perform(post("/api/v1/public/onboarding/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode").value("REGISTRATION_CONFLICT"));

        // 3. Owner logs in and receives JWT scoped strictly to own tenant
        MvcResult loginRes = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"identifier\":\"" + email + "\",\"password\":\"StrongPass@2026\"}"))
                .andExpect(status().isOk())
                .andReturn();
        String ownerJwt = "Bearer " + objectMapper.readTree(loginRes.getResponse().getContentAsString())
                .path("data").path("accessToken").asText();

        // Owner CANNOT activate own tenant via platform endpoint (403)
        mockMvc.perform(post("/api/v1/platform/tenants/" + tenantId + "/activate")
                        .header("Authorization", ownerJwt))
                .andExpect(status().isForbidden());

        // Owner CAN access own tenant's protected bills endpoint
        mockMvc.perform(get("/api/v1/staff/bills").header("Authorization", ownerJwt))
                .andExpect(status().isOk());

        // Owner CANNOT replay JWT with another tenant's X-Tenant-ID header (403)
        mockMvc.perform(get("/api/v1/staff/bills")
                        .header("Authorization", ownerJwt)
                        .header("X-Tenant-ID", UUID.randomUUID().toString()))
                .andExpect(status().isForbidden());

        // 4. Platform SUPER_ADMIN activates tenant (PENDING_SETUP -> ACTIVE)
        mockMvc.perform(post("/api/v1/platform/tenants/" + tenantId + "/activate")
                        .header("Authorization", superAdminJwt()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("ACTIVE"));

        // 5. Platform SUPER_ADMIN suspends tenant (ACTIVE -> SUSPENDED)
        mockMvc.perform(post("/api/v1/platform/tenants/" + tenantId + "/suspend")
                        .header("Authorization", superAdminJwt())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"Compliance review\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("SUSPENDED"));

        // Suspended tenant MUST be blocked immediately even with existing valid JWT (403 TENANT_SUSPENDED)
        mockMvc.perform(get("/api/v1/staff/bills").header("Authorization", ownerJwt))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("TENANT_SUSPENDED"));

        // Suspended tenant login MUST also be blocked (403 TENANT_SUSPENDED)
        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"identifier\":\"" + email + "\",\"password\":\"StrongPass@2026\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("TENANT_SUSPENDED"));

        // 6. Close tenant (terminal) -> subsequent activation rejected with 409 INVALID_TENANT_TRANSITION
        mockMvc.perform(post("/api/v1/platform/tenants/" + tenantId + "/close")
                        .header("Authorization", superAdminJwt())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"Business closed\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("CLOSED"));

        mockMvc.perform(post("/api/v1/platform/tenants/" + tenantId + "/activate")
                        .header("Authorization", superAdminJwt()))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode").value("INVALID_TENANT_TRANSITION"));
    }

    @Test
    void invalidInputsRejectedAndConcurrentRegistrationsProduceSingleTenant() throws Exception {
        // Invalid timezone & currency rejected with 400
        RegisterTenantRequest badTz = new RegisterTenantRequest(
                "Bad TZ Bistro", "RESTAURANT", "Alex", "badtz-" + UUID.randomUUID() + "@test.com",
                "+44 20 7946 0958", "StrongPass@2026", "United Kingdom", "Mars/Phobos", "GBP",
                "10 High St", null, "London"
        );
        mockMvc.perform(post("/api/v1/public/onboarding/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(badTz)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("INVALID_TIMEZONE"));

        assertFalse(TenantLifecycleStateMachine.canTransition("CLOSED", "ACTIVE"));

        // Concurrent duplicate registration with identical email -> exactly ONE succeeds
        String raceEmail = "race-" + UUID.randomUUID().toString().substring(0, 8) + "@concurrent.test";
        RegisterTenantRequest raceReq = validRequest("Concurrent Bistro", raceEmail);
        ExecutorService pool = Executors.newFixedThreadPool(2);
        try {
            Callable<Boolean> task = () -> {
                try {
                    RegisterTenantResponse res = onboardingService.registerBusiness(raceReq, "127.0.0.1", "JUnit");
                    return res != null && res.tenantId() != null;
                } catch (BusinessException ex) {
                    if ("REGISTRATION_CONFLICT".equals(ex.getErrorCode())) return false;
                    throw ex;
                }
            };
            Future<Boolean> f1 = pool.submit(task);
            Future<Boolean> f2 = pool.submit(task);
            int created = (f1.get() ? 1 : 0) + (f2.get() ? 1 : 0);
            assertEquals(1, created, "Exactly one concurrent registration may succeed for the same email");
        } finally {
            pool.shutdownNow();
        }
    }
}
