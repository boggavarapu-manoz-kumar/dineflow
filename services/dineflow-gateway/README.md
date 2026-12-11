# DineFlow API Gateway (`dineflow-gateway`)

Strangler Fig edge proxy for DineFlow's incremental microservices migration.

## Responsibilities
- Preserves `/api/v1/**` public API paths so React frontend clients require zero breaking changes.
- Routes traffic per path prefix to either the monolith (`MONOLITH_URL`) or extracted microservices (`MEDIA_SERVICE_URL`, `ORGANIZATION_SERVICE_URL`, `IDENTITY_SERVICE_URL`, `MENU_SERVICE_URL`, `REPORTING_SERVICE_URL`).
- Sanitizes & propagates `X-Correlation-ID` and attaches `X-DineFlow-Routed-By` / `X-DineFlow-Route-Id` headers.
- Exposes `/actuator/health`, `/actuator/metrics`, and `/actuator/prometheus`.

## Local Build & Run
```bash
# Install parent POM and shared contracts first (one-time)
../../backend/mvnw -f ../../platform/dineflow-parent/pom.xml install
../../backend/mvnw -f ../../contracts/dineflow-contracts/pom.xml install

# Test and run gateway independently
../../backend/mvnw test
../../backend/mvnw spring-boot:run
```
