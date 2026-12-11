# DineFlow — Enterprise Monorepo Structure & Microservices Platform Standards

**Effective Date**: 2026-12-04  
**Baseline**: Java 25, Spring Boot 4.1.3, React 19, PostgreSQL 16, Redis/Valkey, RabbitMQ.

---

## 1. Repository Strategy: Independently Buildable Monorepo

**Decision**: Use a **monorepo with independently buildable service directories** (rather than multi-repo) throughout the Strangler Fig migration.

**Justification**:
- Enables atomic cross-cutting changes to shared versioned contracts (`contracts/`) alongside service consumers and the monolith during Waves 1–9.
- Eliminates version-drift hell across 9+ repositories while the team size is compact and extraction waves are actively underway.
- Preserves **independent buildability & deployability**: every directory under `services/` has its own `pom.xml`, `Dockerfile`, `.env.example`, `README.md`, and isolated CI job in `.github/workflows/ci.yml` — any service can later be split into its own repo in <1 hour if organizational scale demands it.

---

## 2. Actual Repository Layout (Only Real, Approved Projects)

```text
dineflow/
├── backend/                          # Existing Sprint 1-6 Monolith (intact & functional)
├── frontend/                         # Existing React 19 SPA (intact & functional)
├── platform/
│   └── dineflow-parent/              # Shared Maven Parent POM (Java 25, Boot 4.1.3, zero runtime coupling)
├── contracts/
│   ├── dineflow-contracts/           # Pure Java v1 contracts (zero Spring/JPA/business logic)
│   ├── api/                          # OpenAPI 3.1 route specifications
│   ├── events/                       # Versioned JSON Event Envelope schemas
│   └── schemas/                      # Shared JSON Error & Pagination schemas
├── services/
│   └── dineflow-gateway/             # Phase 0 Strangler Fig API Gateway (independently buildable)
├── infrastructure/
│   ├── docker/                       # Multi-service local platform Compose (PG16, Redis, RabbitMQ, MinIO)
│   └── postgres/                     # Isolated per-service PostgreSQL schema initialization
├── architecture/
│   └── microservices/                # Master Prompt 01 & 02 architecture blueprints & standards
├── deploy/                           # Production Nginx TLS & Prometheus/Grafana configs
├── load-tests/                       # Staging-safe k6 load-testing suite
├── docs/                             # Operational runbooks & security guides
└── .github/workflows/ci.yml          # Per-project CI pipeline (parent, contracts, gateway, monolith, frontend)
```

*No empty placeholder service directories are created; each Wave 1–9 service (`media-service`, `organization-service`, `identity-service`, etc.) is added only when its extraction wave begins.*

---

## 3. Service Structure & Clean Architecture Standard

Every new service under `services/<service-name>/` MUST follow:

```text
services/<service-name>/
├── src/
│   ├── main/java/com/dineflow/<service>/
│   │   ├── api/            # REST controllers & request/response DTOs
│   │   ├── application/    # Use-case services & transaction orchestration
│   │   ├── domain/         # Entities, aggregates, value objects, invariants
│   │   ├── infrastructure/ # Repositories, S3/HTTP/MQ adapters
│   │   └── config/         # Security, CORS, OpenAPI, properties
│   ├── main/resources/
│   │   ├── application.yml
│   │   └── db/migration/   # Service-owned Flyway V1__*.sql migrations
│   └── test/
├── Dockerfile              # Multi-stage non-root eclipse-temurin:25-jre-alpine
├── pom.xml                 # Inherits com.dineflow:dineflow-parent
├── README.md
└── .env.example            # Sanitized env template (zero real secrets)
```

---

## 4. Build, Contract & Engineering Standards

- **Build Reproducibility**: `dineflow-parent` pins Java `25`, UTF-8 encoding, `project.build.outputTimestamp`, Spring Boot `4.1.3`, and OWASP Dependency-Check (`-Psecurity-scan`, fails on CVSS >= 8). **Zero forced runtime dependencies** in parent POM.
- **Shared Contracts Rule (`contracts/dineflow-contracts`)**: Allowed ONLY: header constants, JWT claim names, `ApiEnvelope`, `ApiErrorContract`, `PageResult`, and versioned `DomainEventEnvelope` (`v1`). Strictly **prohibits** JPA entities, Spring beans, repositories, or domain business rules.
- **API Versioning**: All public REST endpoints prefixed `/api/v1/...`; internal service-to-service endpoints prefixed `/internal/v1/...` (blocked at API Gateway).
- **Error Handling**: All errors conform to `contracts/schemas/api-error.v1.schema.json` (`success=false`, machine-readable `UPPER_SNAKE_CASE` `errorCode`, sanitized message, `correlationId`, zero stack traces in prod).
- **Logging & Traceability**: Structured JSON logs in staging/prod containing `correlationId`, `tenantId`, `service`, and `level`. Never log raw JWTs, passwords, refresh tokens, or card/webhook secrets.
- **Health Checks**: Expose `/actuator/health/liveness` and `/actuator/health/readiness` (Kubernetes probes) + `/actuator/prometheus` (restricted to internal network/monitoring).
- **Migrations**: Flyway strictly incremental (`V1__<snake_case_description>.sql`), never edit applied migrations, `baseline-on-migrate: false` in `prod`, isolated schema per service.
- **Test Naming**: `*UnitTests.java` (fast pure unit), `*IntegrationTests.java` (Spring context / DB / HTTP), `*ContractTests.java` (schema & API contracts).
- **Docker Standards**: Multi-stage build, non-root `dineflow` user, `-XX:MaxRAMPercentage=75.0`, graceful shutdown (`30s`).
