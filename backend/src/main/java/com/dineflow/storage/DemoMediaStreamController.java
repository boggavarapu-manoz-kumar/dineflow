package com.dineflow.storage;

import com.dineflow.common.api.ApiResponse;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.InputStreamResource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpRange;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.io.IOException;
import java.io.InputStream;
import java.nio.ByteBuffer;
import java.nio.channels.FileChannel;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardOpenOption;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.Base64;
import java.util.List;
import java.util.Map;

/**
 * Protected, lossless 1080p byte-range streaming controller for the DineFlow product film.
 *
 * Security & anti-download controls:
 * - Video file is stored outside any static public directory.
 * - Requires a short-lived HMAC-SHA256 signed stream token issued by POST /demo-token.
 * - Rejects direct top-level browser tab navigation (Sec-Fetch-Dest: document).
 * - Streams strictly in capped HTTP 206 Partial Content byte ranges (1 MB chunks)
 *   with Content-Disposition: inline and Cache-Control: no-store, private.
 */
@RestController
@RequestMapping("/api/v1/public/media")
public class DemoMediaStreamController {

    private static final String ASSET_ID = "dineflow-explainer-1080p";
    private static final long TOKEN_TTL_SECONDS = 600L; // 10 minutes
    private static final long MAX_CHUNK_BYTES = 1024L * 1024L; // 1 MB per range chunk

    @Value("${dineflow.media.demo-video-path:media/private/DineFlow_explainer_1080p.mp4}")
    private String configuredVideoPath;

    @Value("${dineflow.security.hmac-secret:dineflow-dev-stream-hmac-secret-change-in-prod}")
    private String streamHmacSecret;

    @PostMapping("/demo-token")
    public ResponseEntity<ApiResponse<Map<String, Object>>> issueStreamToken() {
        Path videoPath = resolveVideoPath();
        if (videoPath == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(ApiResponse.error("Demo film asset is not configured on this server."));
        }

        long expiresAt = Instant.now().getEpochSecond() + TOKEN_TTL_SECONDS;
        String payload = ASSET_ID + "|" + expiresAt;
        String sig = sign(payload);
        String token = Base64.getUrlEncoder().withoutPadding()
                .encodeToString((payload + "|" + sig).getBytes(StandardCharsets.UTF_8));

        return ResponseEntity.ok()
                .header(HttpHeaders.CACHE_CONTROL, "no-store, private")
                .body(ApiResponse.ok(Map.of(
                        "token", token,
                        "expiresInSeconds", TOKEN_TTL_SECONDS,
                        "streamUrl", "/api/v1/public/media/demo-stream?token=" + token
                )));
    }

    @GetMapping("/demo-stream")
    public ResponseEntity<?> streamDemoVideo(
            @RequestParam(name = "token", required = false) String token,
            @RequestHeader(value = HttpHeaders.RANGE, required = false) String rangeHeader,
            @RequestHeader(value = "Sec-Fetch-Dest", required = false) String secFetchDest,
            HttpServletRequest request
    ) throws IOException {
        // Block direct address-bar downloads / opening the stream URL as a standalone tab
        if ("document".equalsIgnoreCase(secFetchDest)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(ApiResponse.error("Direct file download is disabled. Play inside DineFlow."));
        }

        if (!isValidToken(token)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(ApiResponse.error("Invalid or expired media stream token."));
        }

        Path videoPath = resolveVideoPath();
        if (videoPath == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(ApiResponse.error("Demo film asset not found."));
        }

        long fileSize = Files.size(videoPath);
        long start = 0L;
        long end = Math.min(MAX_CHUNK_BYTES - 1L, fileSize - 1L);

        if (rangeHeader != null && !rangeHeader.isBlank()) {
            List<HttpRange> ranges = HttpRange.parseRanges(rangeHeader);
            if (!ranges.isEmpty()) {
                HttpRange range = ranges.get(0);
                start = range.getRangeStart(fileSize);
                long requestedEnd = range.getRangeEnd(fileSize);
                end = Math.min(requestedEnd, Math.min(start + MAX_CHUNK_BYTES - 1L, fileSize - 1L));
            }
        }

        if (start >= fileSize || start < 0 || end < start) {
            return ResponseEntity.status(HttpStatus.REQUESTED_RANGE_NOT_SATISFIABLE)
                    .header(HttpHeaders.CONTENT_RANGE, "bytes */" + fileSize)
                    .build();
        }

        long contentLength = end - start + 1L;
        InputStream boundedStream = new BoundedFileChannelInputStream(videoPath, start, contentLength);

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.parseMediaType("video/mp4"));
        headers.set(HttpHeaders.ACCEPT_RANGES, "bytes");
        headers.set(HttpHeaders.CONTENT_RANGE, "bytes " + start + "-" + end + "/" + fileSize);
        headers.setContentLength(contentLength);
        headers.set(HttpHeaders.CONTENT_DISPOSITION, "inline");
        headers.set(HttpHeaders.CACHE_CONTROL, "no-store, no-cache, must-revalidate, private");
        headers.set(HttpHeaders.PRAGMA, "no-cache");
        headers.set("X-Content-Type-Options", "nosniff");
        headers.set("X-Robots-Tag", "noindex, nofollow");

        return new ResponseEntity<>(new InputStreamResource(boundedStream), headers, HttpStatus.PARTIAL_CONTENT);
    }

    private Path resolveVideoPath() {
        Path configured = Paths.get(configuredVideoPath).toAbsolutePath().normalize();
        if (Files.isRegularFile(configured)) {
            return configured;
        }
        Path backendRelative = Paths.get("backend", configuredVideoPath).toAbsolutePath().normalize();
        if (Files.isRegularFile(backendRelative)) {
            return backendRelative;
        }
        return null;
    }

    private boolean isValidToken(String token) {
        if (token == null || token.isBlank()) {
            return false;
        }
        try {
            String decoded = new String(Base64.getUrlDecoder().decode(token), StandardCharsets.UTF_8);
            String[] parts = decoded.split("\\|");
            if (parts.length != 3) {
                return false;
            }
            String assetId = parts[0];
            long expiresAt = Long.parseLong(parts[1]);
            String providedSig = parts[2];

            if (!ASSET_ID.equals(assetId) || Instant.now().getEpochSecond() > expiresAt) {
                return false;
            }
            String expectedSig = sign(assetId + "|" + expiresAt);
            return MessageDigest.isEqual(
                    expectedSig.getBytes(StandardCharsets.UTF_8),
                    providedSig.getBytes(StandardCharsets.UTF_8)
            );
        } catch (Exception ex) {
            return false;
        }
    }

    private String sign(String payload) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(streamHmacSecret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            byte[] raw = mac.doFinal(payload.getBytes(StandardCharsets.UTF_8));
            return Base64.getUrlEncoder().withoutPadding().encodeToString(raw);
        } catch (Exception ex) {
            throw new IllegalStateException("Unable to sign stream token", ex);
        }
    }

    /**
     * Streams a strictly bounded byte slice from a FileChannel so each HTTP 206
     * response delivers only the requested chunk and releases the file handle on close.
     */
    private static final class BoundedFileChannelInputStream extends InputStream {
        private final FileChannel channel;
        private long remaining;

        BoundedFileChannelInputStream(Path path, long offset, long length) throws IOException {
            this.channel = FileChannel.open(path, StandardOpenOption.READ);
            this.channel.position(offset);
            this.remaining = length;
        }

        @Override
        public int read() throws IOException {
            if (remaining <= 0) return -1;
            ByteBuffer buf = ByteBuffer.allocate(1);
            int read = channel.read(buf);
            if (read <= 0) return -1;
            remaining -= read;
            return buf.get(0) & 0xFF;
        }

        @Override
        public int read(byte[] b, int off, int len) throws IOException {
            if (remaining <= 0) return -1;
            int toRead = (int) Math.min(len, remaining);
            ByteBuffer buf = ByteBuffer.wrap(b, off, toRead);
            int read = channel.read(buf);
            if (read <= 0) return -1;
            remaining -= read;
            return read;
        }

        @Override
        public void close() throws IOException {
            channel.close();
        }
    }
}
