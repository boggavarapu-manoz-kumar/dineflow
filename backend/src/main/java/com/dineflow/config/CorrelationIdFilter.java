package com.dineflow.config;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.MDC;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Assigns sanitized, traceable X-Correlation-ID, requestId, and W3C traceId
 * to every incoming HTTP request, populates SLF4J MDC for structured logging
 * (preventing CRLF log-forging injection), and echoes X-Correlation-ID in responses.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class CorrelationIdFilter extends OncePerRequestFilter {

    public static final String CORRELATION_HEADER = "X-Correlation-ID";
    public static final String REQUEST_ID_HEADER = "X-Request-ID";
    public static final String TRACEPARENT_HEADER = "traceparent";

    public static final String MDC_KEY = "correlationId";
    public static final String MDC_REQUEST_ID = "requestId";
    public static final String MDC_TRACE_ID = "traceId";

    private static final Pattern SAFE_CORRELATION_ID = Pattern.compile("^[a-zA-Z0-9_-]{4,64}$");
    // W3C Trace Context: 00-<32-hex-trace-id>-<16-hex-span-id>-<2-hex-flags>
    private static final Pattern W3C_TRACEPARENT = Pattern.compile("^00-([0-9a-f]{32})-[0-9a-f]{16}-[0-9a-f]{2}$");

    @Override
    protected void doFilterInternal(HttpServletRequest request,
                                    HttpServletResponse response,
                                    FilterChain filterChain) throws ServletException, IOException {
        String incomingCorr = request.getHeader(CORRELATION_HEADER);
        String correlationId = isSafe(incomingCorr) ? incomingCorr.trim() : UUID.randomUUID().toString();

        String incomingReqId = request.getHeader(REQUEST_ID_HEADER);
        String requestId = isSafe(incomingReqId) ? incomingReqId.trim() : correlationId;

        String traceId = extractSafeTraceId(request.getHeader(TRACEPARENT_HEADER))
                .orElse(correlationId.replace("-", ""));

        MDC.put(MDC_KEY, correlationId);
        MDC.put(MDC_REQUEST_ID, requestId);
        MDC.put(MDC_TRACE_ID, traceId);
        response.setHeader(CORRELATION_HEADER, correlationId);
        try {
            filterChain.doFilter(request, response);
        } finally {
            MDC.remove(MDC_KEY);
            MDC.remove(MDC_REQUEST_ID);
            MDC.remove(MDC_TRACE_ID);
        }
    }

    public static boolean isSafe(String value) {
        return value != null && SAFE_CORRELATION_ID.matcher(value.trim()).matches();
    }

    public static java.util.Optional<String> extractSafeTraceId(String traceparent) {
        if (traceparent == null || traceparent.isBlank()) {
            return java.util.Optional.empty();
        }
        Matcher m = W3C_TRACEPARENT.matcher(traceparent.trim().toLowerCase());
        if (m.matches()) {
            return java.util.Optional.of(m.group(1));
        }
        return java.util.Optional.empty();
    }

    public static String currentOrNew(String prefix) {
        String existing = MDC.get(MDC_KEY);
        if (existing != null && !existing.isBlank()) {
            return existing;
        }
        return prefix + "-" + UUID.randomUUID().toString().substring(0, 12);
    }
}
