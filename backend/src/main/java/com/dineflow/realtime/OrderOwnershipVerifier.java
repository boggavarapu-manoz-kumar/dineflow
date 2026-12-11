package com.dineflow.realtime;

import java.util.Optional;
import java.util.UUID;

/**
 * Decoupled port allowing realtime WebSocket authorization to verify order ownership
 * without depending directly on com.dineflow.order repositories (breaks order <-> realtime cycle).
 * In a standalone realtime-service, this port is backed by Redis/HTTP cache.
 */
public interface OrderOwnershipVerifier {

    record OrderAccessSnapshot(UUID orderId, UUID tenantId, UUID branchId, UUID customerSessionId) {}

    Optional<OrderAccessSnapshot> findOrderAccess(UUID orderId, UUID tenantId);
}
