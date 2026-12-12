# ==============================================================================
# DineFlow API Gateway Production Dockerfile (Multi-Stage, Non-Root, Graceful)
# ==============================================================================
FROM eclipse-temurin:25-jdk-alpine AS builder
WORKDIR /build

COPY pom.xml ./
COPY src ./src
RUN apk add --no-cache maven && mvn -B -DskipTests clean package

FROM eclipse-temurin:25-jre-alpine AS runtime
LABEL org.opencontainers.image.title="dineflow-gateway" \
      org.opencontainers.image.description="DineFlow Spring Cloud API Gateway" \
      org.opencontainers.image.vendor="DineFlow"

WORKDIR /app
RUN addgroup -S dineflow && adduser -S dineflow -G dineflow \
    && mkdir -p /app/tmp \
    && chown -R dineflow:dineflow /app

COPY --from=builder --chown=dineflow:dineflow /build/target/*.jar /app/dineflow-gateway.jar

USER dineflow
EXPOSE 8090
STOPSIGNAL SIGTERM

HEALTHCHECK --interval=30s --timeout=5s --start-period=35s --retries=3 \
    CMD wget -qO- http://127.0.0.1:8090/actuator/health || exit 1

ENTRYPOINT ["java", \
    "-XX:MaxRAMPercentage=75.0", \
    "-XX:+ExitOnOutOfMemoryError", \
    "-Djava.io.tmpdir=/app/tmp", \
    "-jar", "/app/dineflow-gateway.jar"]
