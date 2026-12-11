package com.dineflow.gateway;

import jakarta.servlet.http.HttpServletRequest;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.client.RestClient;

import java.net.URI;
import java.util.Enumeration;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Pattern;

/**
 * Strangler Fig reverse proxy forwarding /api/v1/** traffic to the configured upstream service
 * while preserving Authorization, Idempotency-Key, Cookie, and sanitized X-Correlation-ID headers.
 */
@RestController
public class StranglerProxyController {

    private static final Logger log = LoggerFactory.getLogger(StranglerProxyController.class);
    private static final String CORRELATION_HEADER = "X-Correlation-ID";
    private static final Pattern SAFE_CORRELATION = Pattern.compile("^[a-zA-Z0-9_-]{4,64}$");
    private static final Set<String> HOP_BY_HOP = Set.of(
            "connection", "keep-alive", "proxy-authenticate", "proxy-authorization",
            "te", "trailers", "transfer-encoding", "upgrade", "host", "content-length"
    );

    private final GatewayRoutingProperties properties;
    private final RestClient restClient;

    public StranglerProxyController(GatewayRoutingProperties properties) {
        this.properties = properties;
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(properties.getConnectTimeoutMs());
        factory.setReadTimeout(properties.getReadTimeoutMs());
        this.restClient = RestClient.builder().requestFactory(factory).build();
    }

    @RequestMapping("/api/v1/**")
    public ResponseEntity<byte[]> proxyApiRequest(
            HttpServletRequest request,
            @RequestBody(required = false) byte[] body) {

        String path = request.getRequestURI();
        String query = request.getQueryString();
        String upstreamBase = properties.resolveUpstream(path);
        String routeId = properties.resolveRouteId(path);
        String targetUri = upstreamBase + path + (query != null && !query.isBlank() ? "?" + query : "");

        String incomingCorr = request.getHeader(CORRELATION_HEADER);
        String correlationId = (incomingCorr != null && SAFE_CORRELATION.matcher(incomingCorr.trim()).matches())
                ? incomingCorr.trim()
                : UUID.randomUUID().toString();

        HttpMethod method = HttpMethod.valueOf(request.getMethod());
        HttpHeaders outboundHeaders = copyRequestHeaders(request, correlationId);

        try {
            RestClient.RequestBodySpec reqSpec = restClient.method(method)
                    .uri(URI.create(targetUri))
                    .headers(h -> h.addAll(outboundHeaders));

            if (body != null && body.length > 0 && method != HttpMethod.GET && method != HttpMethod.HEAD) {
                reqSpec.body(body);
            }

            return reqSpec.exchange((req, res) -> {
                byte[] respBody = res.getBody().readAllBytes();
                HttpHeaders respHeaders = new HttpHeaders();
                res.getHeaders().forEach((k, v) -> {
                    if (!HOP_BY_HOP.contains(k.toLowerCase())) {
                        respHeaders.put(k, v);
                    }
                });
                respHeaders.set(CORRELATION_HEADER, correlationId);
                respHeaders.set("X-DineFlow-Routed-By", "dineflow-gateway");
                respHeaders.set("X-DineFlow-Route-Id", routeId);
                return ResponseEntity.status(res.getStatusCode()).headers(respHeaders).body(respBody);
            });
        } catch (Exception ex) {
            log.error("Gateway upstream failure route={} uri={} corr={}: {}", routeId, targetUri, correlationId, ex.getMessage());
            HttpHeaders errHeaders = new HttpHeaders();
            errHeaders.set(CORRELATION_HEADER, correlationId);
            errHeaders.set("X-DineFlow-Routed-By", "dineflow-gateway");
            errHeaders.set("Content-Type", "application/json");
            String json = "{\"success\":false,\"message\":\"Upstream service temporarily unavailable\",\"errorCode\":\"GATEWAY_UPSTREAM_UNAVAILABLE\"}";
            return ResponseEntity.status(HttpStatus.BAD_GATEWAY).headers(errHeaders).body(json.getBytes());
        }
    }

    private HttpHeaders copyRequestHeaders(HttpServletRequest request, String correlationId) {
        HttpHeaders headers = new HttpHeaders();
        Enumeration<String> names = request.getHeaderNames();
        while (names != null && names.hasMoreElements()) {
            String name = names.nextElement();
            if (HOP_BY_HOP.contains(name.toLowerCase())) {
                continue;
            }
            Enumeration<String> values = request.getHeaders(name);
            while (values.hasMoreElements()) {
                headers.add(name, values.nextElement());
            }
        }
        headers.set(CORRELATION_HEADER, correlationId);
        return headers;
    }
}
