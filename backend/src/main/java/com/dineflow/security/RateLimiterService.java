package com.dineflow.security;

import com.dineflow.security.ratelimit.RateLimitCategory;
import org.springframework.stereotype.Component;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Duration;
import java.util.HexFormat;

/**
 * Legacy compatibility facade delegating directly to the centralized
 * {@link com.dineflow.security.ratelimit.RateLimiterService} (Redis in production, bounded memory in dev/test).
 * Always hashes raw caller dimensions (such as IP addresses) with SHA-256 and assigns the
 * appropriate {@link RateLimitCategory} so sensitive endpoints never expose raw IPs in Redis
 * keys or silently fail open during a Redis outage.
 */
@Component
public class RateLimiterService {

    private final com.dineflow.security.ratelimit.RateLimiterService delegate;

    public RateLimiterService(com.dineflow.security.ratelimit.RateLimiterService delegate) {
        this.delegate = delegate;
    }

    public boolean tryAcquire(String key, int maxTokens, long refillDurationSeconds) {
        RateLimitCategory category = inferCategory(key);
        String safeKey = toSafeHashedKey(key);
        return delegate.tryConsume(category, safeKey, maxTokens, Duration.ofSeconds(Math.max(1L, refillDurationSeconds))).allowed();
    }

    static RateLimitCategory inferCategory(String rawKey) {
        if (rawKey == null) return null;
        if (rawKey.startsWith("login:") || rawKey.startsWith("refresh:")) {
            return RateLimitCategory.AUTH_LOGIN;
        }
        if (rawKey.startsWith("guest:")) {
            return RateLimitCategory.GUEST_SESSION;
        }
        return null;
    }

    static String toSafeHashedKey(String rawKey) {
        if (rawKey == null || rawKey.isBlank()) {
            return "legacy:empty";
        }
        int colon = rawKey.indexOf(':');
        String prefix = colon > 0 ? rawKey.substring(0, colon) : "legacy";
        String dimension = colon > 0 ? rawKey.substring(colon + 1) : rawKey;
        return prefix + ":" + shortSha256(dimension);
    }

    private static String shortSha256(String input) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] hash = md.digest(input.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hash).substring(0, 16);
        } catch (Exception e) {
            return Integer.toHexString(input.hashCode());
        }
    }
}
