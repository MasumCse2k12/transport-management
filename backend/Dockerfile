# ---- build ----
FROM gradle:9.6.1-jdk25 AS build
WORKDIR /app
COPY settings.gradle.kts build.gradle.kts ./
RUN gradle dependencies --no-daemon -q > /dev/null || true   # cache deps layer
COPY src ./src
RUN gradle bootJar --no-daemon -q

# ---- test (CI only: docker build --target test) ----
FROM build AS test
RUN gradle test --no-daemon

# ---- runtime ----
FROM eclipse-temurin:25-jre AS runtime
WORKDIR /app
RUN useradd --system --uid 1001 app
COPY --from=build /app/build/libs/ayon-transport-api-1.0.0.jar app.jar
USER app
EXPOSE 8080
# Compact object headers (JEP 519, Java 25) cut heap usage on small VPS boxes
ENTRYPOINT ["java", "-XX:+UseCompactObjectHeaders", "-XX:MaxRAMPercentage=75", "-jar", "app.jar"]
