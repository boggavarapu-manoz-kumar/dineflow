package com.dineflow.gateway;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.util.ArrayList;
import java.util.List;

/**
 * Strangler Fig route table mapping public /api/v1/** path prefixes to either the
 * monolith (default) or newly extracted microservices without breaking frontend clients.
 */
@ConfigurationProperties(prefix = "dineflow.gateway")
public class GatewayRoutingProperties {

    private String monolithUrl = "http://localhost:8080";
    private int connectTimeoutMs = 3000;
    private int readTimeoutMs = 15000;
    private List<RouteRule> routes = new ArrayList<>();

    public record RouteRule(String id, String pathPrefix, String targetUrl) {}

    public String resolveUpstream(String requestPath) {
        if (requestPath != null && routes != null) {
            for (RouteRule rule : routes) {
                if (rule.pathPrefix() != null && requestPath.startsWith(rule.pathPrefix())
                        && rule.targetUrl() != null && !rule.targetUrl().isBlank()) {
                    return trimTrailingSlash(rule.targetUrl());
                }
            }
        }
        return trimTrailingSlash(monolithUrl);
    }

    public String resolveRouteId(String requestPath) {
        if (requestPath != null && routes != null) {
            for (RouteRule rule : routes) {
                if (rule.pathPrefix() != null && requestPath.startsWith(rule.pathPrefix())) {
                    return rule.id();
                }
            }
        }
        return "monolith-default";
    }

    private static String trimTrailingSlash(String url) {
        return url != null && url.endsWith("/") ? url.substring(0, url.length() - 1) : url;
    }

    public String getMonolithUrl() { return monolithUrl; }
    public void setMonolithUrl(String monolithUrl) { this.monolithUrl = monolithUrl; }
    public int getConnectTimeoutMs() { return connectTimeoutMs; }
    public void setConnectTimeoutMs(int connectTimeoutMs) { this.connectTimeoutMs = connectTimeoutMs; }
    public int getReadTimeoutMs() { return readTimeoutMs; }
    public void setReadTimeoutMs(int readTimeoutMs) { this.readTimeoutMs = readTimeoutMs; }
    public List<RouteRule> getRoutes() { return routes; }
    public void setRoutes(List<RouteRule> routes) { this.routes = routes; }
}
