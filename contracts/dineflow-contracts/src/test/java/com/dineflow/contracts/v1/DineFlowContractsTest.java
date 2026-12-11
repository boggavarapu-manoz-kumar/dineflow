package com.dineflow.contracts.v1;

import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

class DineFlowContractsTest {

    @Test
    void buildsVersionedEventAndApiContractsWithoutFrameworkCoupling() {
        UUID tenantId = UUID.randomUUID();
        UUID branchId = UUID.randomUUID();
        UUID orderId = UUID.randomUUID();

        var envelope = DineFlowContracts.DomainEventEnvelope.of(
                "ORDER_PLACED",
                "order-service",
                tenantId,
                branchId,
                orderId,
                "corr-1234",
                new DineFlowContracts.OrderEventPayload(orderId, "ORD-001", "PLACED", "T-12", Map.of())
        );

        assertNotNull(envelope.eventId());
        assertEquals("1.0", envelope.eventVersion());
        assertEquals("order-service", envelope.sourceService());
        assertEquals(tenantId, envelope.tenantId());

        var apiOk = DineFlowContracts.ApiEnvelope.ok(List.of("a"), "Loaded");
        assertTrue(apiOk.success());

        var apiErr = DineFlowContracts.ApiErrorContract.of("ACCESS_DENIED", "Forbidden", "/api/v1/orders", "corr-1234");
        assertFalse(apiErr.success());
        assertEquals("ACCESS_DENIED", apiErr.errorCode());
    }
}
