package com.dineflow.common.observability;

import org.slf4j.MDC;

import java.util.UUID;
import java.util.regex.Pattern;

/**
 * Shared correlation-ID utilities in com.dineflow.common so domain modules
 * (payment, order, realtime) never depend on com.dineflow.config.
 */
public final class CorrelationContext {

    public static final String CORRELATION_HEADER = "X-Correlation-ID";
    public static final String MDC_KEY = "correlationId";
    private static final Pattern SAFE_CORRELATION_ID = Pattern.compile("^[a-zA-Z0-9_-]{4,64}$");

    private CorrelationContext() {}

    public static boolean isSafe(String value) {
        return value != null && SAFE_CORRELATION_ID.matcher(value.trim()).matches();
    }

    public static String currentOrNew(String prefix) {
        String existing = MDC.get(MDC_KEY);
        if (existing != null && !existing.isBlank()) {
            return existing;
        }
        return prefix + "-" + UUID.randomUUID().toString().substring(0, 12);
    }
}
