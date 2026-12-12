package com.dineflow.tenant.domain;

import com.dineflow.common.exception.BusinessException;
import org.springframework.http.HttpStatus;

import java.util.Map;
import java.util.Set;

/**
 * Authoritative tenant lifecycle state machine.
 * Enforces explicit transitions between PENDING_SETUP, ACTIVE, SUSPENDED, and CLOSED.
 * CLOSED is terminal and never deletes historical financial or order records.
 */
public final class TenantLifecycleStateMachine {

    public static final String PENDING_SETUP = "PENDING_SETUP";
    public static final String ACTIVE = "ACTIVE";
    public static final String SUSPENDED = "SUSPENDED";
    public static final String CLOSED = "CLOSED";

    private static final Set<String> BLOCKED_STATES = Set.of(SUSPENDED, CLOSED);

    private static final Map<String, Set<String>> ALLOWED_TRANSITIONS = Map.of(
            PENDING_SETUP, Set.of(ACTIVE, SUSPENDED, CLOSED),
            ACTIVE, Set.of(SUSPENDED, CLOSED),
            SUSPENDED, Set.of(ACTIVE, CLOSED),
            CLOSED, Set.of()
    );

    private TenantLifecycleStateMachine() {
    }

    public static boolean isAccessBlocked(String status) {
        return status != null && BLOCKED_STATES.contains(status.toUpperCase());
    }

    public static boolean canTransition(String from, String to) {
        if (from == null || to == null) return false;
        String normFrom = from.toUpperCase();
        String normTo = to.toUpperCase();
        if (normFrom.equals(normTo)) return true;
        return ALLOWED_TRANSITIONS.getOrDefault(normFrom, Set.of()).contains(normTo);
    }

    public static void assertValidTransition(String from, String to) {
        if (!canTransition(from, to)) {
            throw new BusinessException(
                    "Invalid tenant lifecycle transition from " + from + " to " + to,
                    HttpStatus.CONFLICT,
                    "INVALID_TENANT_TRANSITION"
            );
        }
    }
}
