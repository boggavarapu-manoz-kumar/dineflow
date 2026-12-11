FROM eclipse-temurin:25-jdk-alpine AS build
WORKDIR /app
COPY pom.xml .
COPY src ./src
RUN apk add --no-cache maven && mvn -B -DskipTests clean package

FROM eclipse-temurin:25-jre-alpine
WORKDIR /app
RUN addgroup -S dineflow && adduser -S dineflow -G dineflow
COPY --from=build /app/target/*.jar app.jar
USER dineflow
EXPOSE 8090
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75.0", "-jar", "app.jar"]
