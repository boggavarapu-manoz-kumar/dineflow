# DineFlow Cloud Object Storage, Media Security & Migration Architecture

**Document Version**: 1.0 (Sprint 6 — Prompt 04)  
**Scope**: Provider-independent object storage (`com.dineflow.storage.*`), menu & logo image delivery (`PublicImageController`), private GST invoice PDFs (`DocumentStorageService`), and zero-downtime local-to-cloud migration (`StorageMigrationService`).

---

## 1. Provider-Neutral Storage Architecture

All business services (`LocalImageStorageService`, `DocumentStorageService`, `InvoiceService`, `MenuService`) depend exclusively on `ObjectStorageService` — never on AWS SDK or local `java.nio.file` APIs.

| Layer | Class | Responsibility |
|---|---|---|
| **Domain Adapters** | `LocalImageStorageService` (`ImageStorageService`), `DocumentStorageService` | Preserves existing menu image & invoice PDF contracts |
| **Unified Policy Facade** | `ObjectStorageService` | Enforces tenant ownership, opaque UUID keys, file size limits, magic-byte signature validation, PNG/ImageIO pixel dimension bounds, SHA-256 checksums, short-lived signed URLs, and zero-downtime local-fallback reads |
| **Provider SPI** | `BinaryObjectStorage` | Minimal provider-neutral contract (`putObject`, `getObject`, `deleteObject`, `exists`, `generatePresignedDownloadUrl`) |
| **Local Dev/Test Provider** | `LocalBinaryObjectStorage` (`dineflow.storage.type=local`) | Sandboxed filesystem under `dineflow.storage.local-root-path` with path-traversal canonicalization check |
| **Cloud Production Provider** | `S3BinaryObjectStorage` (`dineflow.storage.type=s3`) | AWS SDK v2 S3 client + `S3Presigner`, works with **AWS S3**, **Cloudflare R2**, **GCS S3-Interop**, and **MinIO**. Enforces `SSE-AES256`, `apiCallTimeoutMs=15000`, `apiCallAttemptTimeoutMs=5000`. |

> [!IMPORTANT]
> `ProductionConfigurationValidator.validateStorage()` **fails startup** if `dineflow.storage.type != s3` or `S3_BUCKET` is blank under the `prod` profile.

---

## 2. Media Categories, Access Model & Key Structure

User-supplied filenames are **never** used in storage keys. Every object receives a random UUID filename with a server-derived extension under a tenant-isolated prefix:

| Category (`StorageCategory`) | Key Pattern | Max Size | Access Model | Public Route Allowed? |
|---|---|---|---|---|
| `MENU_IMAGE` | `images/<tenantId>/<itemId>/<uuid>.<ext>` | `5 MB` (max `4096×4096` px) | Public read via DB-verified `PublicImageController` (active item check + tenant match) or CDN origin | **Yes** (`images/*` only) |
| `RESTAURANT_LOGO` | `images/logos/<tenantId>/<tenantId>/<uuid>.<ext>` | `5 MB` (max `4096×4096` px) | Public read for restaurant branding | **Yes** (`images/*` only) |
| `INVOICE_PDF` | `documents/invoices/<tenantId>/<invoiceId>/<uuid>.pdf` | `10 MB` | **Private only** — authenticated tenant-scoped download or short-lived presigned URL (`300s` default, `900s` hard cap) | **Strictly Blocked** (`403 FORBIDDEN_STORAGE_SCOPE`) |
| `BUSINESS_DOCUMENT` | `documents/general/<tenantId>/<entityId>/<uuid>.<ext>` | `10 MB` | **Private only** — authenticated tenant-scoped download or short-lived presigned URL | **Strictly Blocked** (`403 FORBIDDEN_STORAGE_SCOPE`) |

---

## 3. Upload & Access Security Policy

1. **Magic-Byte Signature Verification**: Rejects executables/scripts disguised as PNG/JPEG/WebP/PDF (`IMAGE_SIGNATURE_MISMATCH` / `CONTENT_SIGNATURE_MISMATCH`).
2. **Allowlisted Media Types**: Images allow only `image/jpeg`, `image/png`, `image/webp` (`image/svg+xml` is explicitly blocked to prevent stored XSS). Invoices allow only `application/pdf`.
3. **Pixel-Dimension Guard**: Inspects PNG IHDR / `ImageIO` decoded dimensions and rejects uploads exceeding `4096×4096` (`IMAGE_DIMENSIONS_EXCEEDED`) to mitigate decompression bombs.
4. **Path Traversal & Key Regex**: Rejects `..`, `\`, leading `/`, `//`, null bytes, and any key failing `^[a-zA-Z0-9/_\-.]{5,512}$`.
5. **Cross-Tenant Isolation**: `assertTenantOwnsKey(tenantId, objectKey)` enforces that every private download, signed URL generation, and deletion belongs to the authenticated `tenantId` (`403 CROSS_TENANT_STORAGE_ACCESS`).
6. **Integrity Verification**: Every upload computes and stores SHA-256 metadata; `downloadAndVerify()` validates checksums on read (`500 CHECKSUM_MISMATCH`).
7. **Zero Credential Exposure**: Never log `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, or presigned query strings. Prefer IAM Instance Roles / IRSA in production.

---

## 4. Image Delivery, CDN & Optimization Evaluation

- **Cache Headers**: `PublicImageController` returns `Cache-Control: max-age=86400, public` and `X-Content-Type-Options: nosniff`. Because object filenames are random UUIDs (immutable on replacement), a CDN (CloudFront / Cloudflare) can safely cache `/api/v1/public/images/*` at the edge with near-100% hit ratio.
- **Missing Object Fallback**: Missing keys return clean HTTP `404`; frontend renders branded placeholder art without broken-image icons.
- **Why No Custom Image-Processing Pipeline Yet**: Building a self-hosted Sharp/ImageMagick thumbnail pipeline adds CPU/memory attack surface and operational overhead not justified at current scale. Recommend enabling managed CDN image optimization (Cloudflare Images / CloudFront Functions) only after production traffic justifies multi-width responsive variants.

---

## 5. Safe Local-to-Cloud Migration & Rollback Procedure

Implemented in `StorageMigrationService`:

1. **Step 1 — Backup**: Snapshot the local `uploads/` directory (`tar -czf uploads-backup-<ts>.tar.gz uploads/`) before any migration.
2. **Step 2 — Non-Destructive Inventory**: Run `inventoryDirectory(localRoot)` to record exact file count, total bytes, and tenant prefixes.
3. **Step 3 — Dual-Read Cutover**: Deploy production with `STORAGE_TYPE=s3` and `dineflow.storage.local-fallback-read-enabled=true`. New uploads go directly to S3; reads check S3 first and transparently fall back to local disk for unmigrated files.
4. **Step 4 — Verified Migration with Retries**: Run `migrateDirectoryToTarget(localRoot, s3Storage, false, 2)`:
   - Skips objects already present in S3 with matching SHA-256 (idempotent).
   - Preserves `tenantId` and `sha256` metadata.
   - Retries transient S3 errors up to `maxRetries`.
   - Re-downloads every uploaded object and verifies SHA-256 before counting it verified.
   - **Never deletes source files** (`deleteVerifiedSource=false`).
5. **Step 5 — Verification & Cleanup**: Confirm `failedCount == 0` and `verifiedCount == scannedFiles`. Only after 7 days of clean production S3 reads and confirmed offline backup, disable `local-fallback-read-enabled=false` and archive/remove legacy local files.
6. **Rollback**: Because original local files are preserved untouched until Step 5, switching `STORAGE_TYPE=local` immediately restores local serving without data loss.
