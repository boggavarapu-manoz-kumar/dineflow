package com.dineflow.order.service;

import com.dineflow.order.repository.RestaurantOrderRepository;
import com.dineflow.realtime.OrderOwnershipVerifier;
import org.springframework.stereotype.Component;

import java.util.Optional;
import java.util.UUID;

/**
 * Monolith adapter implementing realtime's OrderOwnershipVerifier port via RestaurantOrderRepository.
 */
@Component
public class OrderOwnershipVerifierImpl implements OrderOwnershipVerifier {

    private final RestaurantOrderRepository orderRepository;

    public OrderOwnershipVerifierImpl(RestaurantOrderRepository orderRepository) {
        this.orderRepository = orderRepository;
    }

    @Override
    public Optional<OrderAccessSnapshot> findOrderAccess(UUID orderId, UUID tenantId) {
        return orderRepository.findByIdAndTenantId(orderId, tenantId)
                .map(o -> new OrderAccessSnapshot(o.getId(), o.getTenantId(), o.getBranchId(), o.getCustomerSessionId()));
    }
}
