package com.dineflow.storage;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Stream;

/**
 * Controlled local-to-cloud object migration utility.
 * Supports non-destructive inventory, idempotent migration (skips already-verified objects),
 * transient failure retries, tenant metadata preservation, mandatory SHA-256 verification,
 * and safe source retention unless verification succeeds AND deleteVerifiedSource is requested.
 */
@Service
public class StorageMigrationService {

    private static final Logger log = LoggerFactory.getLogger(StorageMigrationService.class);
    private static final int DEFAULT_MAX_RETRIES = 2;

    public record InventorySummary(
            int totalFiles,
            long totalBytes,
            Set<String> tenantSegments,
            List<String> relativeKeys
    ) {}

    public record MigrationSummary(
            int scannedFiles,
            int migratedFiles,
            int skippedAlreadyPresent,
            int verifiedCount,
            int failedCount,
            List<String> errors
    ) {}

    /**
     * Non-destructive dry-run inventory of local files prior to migration.
     */
    public InventorySummary inventoryDirectory(Path sourceRoot) {
        Path normalizedRoot = sourceRoot.toAbsolutePath().normalize();
        if (!Files.exists(normalizedRoot) || !Files.isDirectory(normalizedRoot)) {
            return new InventorySummary(0, 0L, Set.of(), List.of());
        }
        long totalBytes = 0L;
        Set<String> tenants = new LinkedHashSet<>();
        List<String> keys = new ArrayList<>();
        try (Stream<Path> walk = Files.walk(normalizedRoot)) {
            List<Path> files = walk.filter(Files::isRegularFile).toList();
            for (Path file : files) {
                String relativeKey = normalizedRoot.relativize(file).toString().replace("\\", "/");
                keys.add(relativeKey);
                totalBytes += Files.size(file);
                extractTenantSegment(relativeKey).ifPresent(tenants::add);
            }
        } catch (IOException e) {
            log.error("Failed to inventory source directory {}: {}", normalizedRoot, e.getMessage());
        }
        return new InventorySummary(keys.size(), totalBytes, Set.copyOf(tenants), List.copyOf(keys));
    }

    public MigrationSummary migrateDirectoryToTarget(Path sourceRoot,
                                                     BinaryObjectStorage targetStorage,
                                                     boolean deleteVerifiedSource) {
        return migrateDirectoryToTarget(sourceRoot, targetStorage, deleteVerifiedSource, DEFAULT_MAX_RETRIES);
    }

    public MigrationSummary migrateDirectoryToTarget(Path sourceRoot,
                                                     BinaryObjectStorage targetStorage,
                                                     boolean deleteVerifiedSource,
                                                     int maxRetries) {
        Path normalizedRoot = sourceRoot.toAbsolutePath().normalize();
        if (!Files.exists(normalizedRoot) || !Files.isDirectory(normalizedRoot)) {
            return new MigrationSummary(0, 0, 0, 0, 0, List.of("Source root does not exist: " + normalizedRoot));
        }

        int attemptsAllowed = Math.max(1, maxRetries + 1);
        int scanned = 0;
        int migrated = 0;
        int skipped = 0;
        int verified = 0;
        int failed = 0;
        List<String> errors = new ArrayList<>();

        try (Stream<Path> walk = Files.walk(normalizedRoot)) {
            List<Path> files = walk.filter(Files::isRegularFile).toList();
            for (Path file : files) {
                scanned++;
                String relativeKey = normalizedRoot.relativize(file).toString().replace("\\", "/");
                try {
                    byte[] localBytes = Files.readAllBytes(file);
                    String localChecksum = ObjectStorageService.computeSha256(localBytes);

                    // Idempotent skip if target already holds an identical verified copy
                    if (targetStorage.exists(relativeKey)) {
                        Optional<byte[]> existing = targetStorage.getObject(relativeKey);
                        if (existing.isPresent() && localChecksum.equals(ObjectStorageService.computeSha256(existing.get()))) {
                            skipped++;
                            verified++;
                            continue;
                        }
                    }

                    Map<String, String> metadata = new HashMap<>();
                    metadata.put("sha256", localChecksum);
                    metadata.put("migratedFrom", "LOCAL_FILE");
                    extractTenantSegment(relativeKey).ifPresent(t -> metadata.put("tenantId", t));

                    boolean uploadedAndVerified = false;
                    Exception lastException = null;

                    for (int attempt = 1; attempt <= attemptsAllowed; attempt++) {
                        try {
                            targetStorage.putObject(relativeKey, localBytes, inferContentType(relativeKey), metadata);
                            Optional<byte[]> remoteBytes = targetStorage.getObject(relativeKey);
                            if (remoteBytes.isPresent()
                                    && localChecksum.equals(ObjectStorageService.computeSha256(remoteBytes.get()))) {
                                uploadedAndVerified = true;
                                break;
                            }
                            lastException = new IllegalStateException("Checksum verification mismatch after upload");
                        } catch (Exception ex) {
                            lastException = ex;
                            log.warn("Migration attempt {}/{} failed for key={}: {}",
                                    attempt, attemptsAllowed, relativeKey, ex.getMessage());
                        }
                    }

                    if (!uploadedAndVerified) {
                        failed++;
                        String reason = lastException != null ? lastException.getMessage() : "unknown verification failure";
                        errors.add("Failed migrating key=" + relativeKey + " after " + attemptsAllowed + " attempt(s): " + reason);
                        continue;
                    }

                    migrated++;
                    verified++;

                    if (deleteVerifiedSource) {
                        Files.deleteIfExists(file);
                    }
                } catch (Exception e) {
                    failed++;
                    errors.add("Failed migrating key=" + relativeKey + ": " + e.getMessage());
                    log.error("Migration error for key={}: {}", relativeKey, e.getMessage());
                }
            }
        } catch (IOException e) {
            failed++;
            errors.add("Failed traversing source directory: " + e.getMessage());
        }

        return new MigrationSummary(scanned, migrated, skipped, verified, failed, List.copyOf(errors));
    }

    private Optional<String> extractTenantSegment(String relativeKey) {
        String[] parts = relativeKey.split("/");
        if (parts.length >= 3 && ("images".equals(parts[0]) || "documents".equals(parts[0]))) {
            // images/<tenantId>/... or images/logos/<tenantId>/... or documents/invoices/<tenantId>/...
            if ("logos".equals(parts[1]) || "invoices".equals(parts[1]) || "general".equals(parts[1])) {
                return parts.length >= 4 ? Optional.of(parts[2]) : Optional.empty();
            }
            return Optional.of(parts[1]);
        }
        return Optional.empty();
    }

    private String inferContentType(String key) {
        String lower = key.toLowerCase();
        if (lower.endsWith(".pdf")) return "application/pdf";
        if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
        if (lower.endsWith(".png")) return "image/png";
        if (lower.endsWith(".webp")) return "image/webp";
        return "application/octet-stream";
    }
}
