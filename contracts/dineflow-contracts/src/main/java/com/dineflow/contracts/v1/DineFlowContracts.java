package com.dineflow.contracts.v1;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Pure versioned (v1) cross-service contracts.
 * Strictly prohibits JPA entities, Spring beans, repositories, or domain business logic.
 */
public final class DineFlowContracts {

    private DineFlowContracts() {}

    public static final class Headers {
        public static final String CORRELATION_ID = "X-Correlation-ID";
        public static final String TENANT_ID = "X-Tenant-ID";
        public static final String BRANCH_ID = "X-Branch-ID";
        public static final String IDEMPOTENCY_KEY = "Idempotency-Key";
        public static final String ROUTED_BY = "X-DineFlow-Routed-By";
        public static final String ROUTE_ID = "X-DineFlow-Route-Id";
        private Headers() {}
    }

    public static final class JwtClaims {
        public static final String TENANT_ID = "tenantId";
        public static final String BRANCH_ID = "branchId";
        public static final String ROLE = "role";
        public static final String PERMISSIONS = "permissions";
        public static final String PRINCIPAL_TYPE = "type"; // STAFF | GUEST
        private JwtClaims() {}
    }

    public record ApiEnvelope<T>(
            boolean success,
            String message,
            T data,
            Instant timestamp
    ) {
        public static <T> ApiEnvelope<T> ok(T data, String message) {
            return new ApiEnvelope<>(true, message, data, Instant.now());
        }
    }

    public record ApiErrorContract(
            boolean success,
            String errorCode,
            String message,
            String path,
            String correlationId,
            Instant timestamp
    ) {
        public static ApiErrorContract of(String errorCode, String message, String path, String correlationId) {
            return new ApiErrorContract(false, errorCode, message, path, correlationId, Instant.now());
        }
    }

    public record PageResult<T>(
            List<T> items,
            int page,
            int size,
            long totalElements,
            int totalPages
    ) {}

    public record DomainEventEnvelope<T>(
            UUID eventId,
            String eventType,
            String eventVersion,
            String sourceService,
            UUID tenantId,
            UUID branchId,
            UUID resourceId,
            String correlationId,
            T payload,
            Instant occurredAt
    ) {
        public static final String CURRENT_VERSION = "1.0";

        public static <T> DomainEventEnvelope<T> of(
                String eventType,
                String sourceService,
                UUID tenantId,
                UUID branchId,
                UUID resourceId,
                String correlationId,
                T payload) {
            return new DomainEventEnvelope<>(
                    UUID.randomUUID(),
                    eventType,
                    CURRENT_VERSION,
                    sourceService,
                    tenantId,
                    branchId,
                    resourceId,
                    correlationId,
                    payload,
                    Instant.now()
            );
        }
    }

    public record OrderEventPayload(
            UUID orderId,
            String orderNumber,
            String status,
            String tableNumber,
            Map<String, Object> metadata
    ) {}
}
