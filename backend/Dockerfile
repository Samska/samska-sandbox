# Backend image for the hosted demo (Compose and Railway; the port follows $PORT, default 8080). Build from the repository root: docker build -f backend/Dockerfile backend
FROM eclipse-temurin:25-jdk AS build
WORKDIR /build
# The Maven wrapper unpacks its distribution with unzip; without it the wrapper falls back to another archive
# and fails its checksum check ("Failed to validate Maven distribution SHA-256").
RUN apt-get update && apt-get install -y --no-install-recommends unzip && rm -rf /var/lib/apt/lists/*
COPY .mvn .mvn
COPY mvnw pom.xml ./
RUN chmod +x mvnw
# Maven Central answers HTTP 429 now and then when a build starts many downloads at once (the wrapper's own
# download of Maven included), so each download step retries with a growing pause instead of failing the build.
RUN for attempt in 1 2 3 4 5; do ./mvnw -B -q dependency:go-offline && exit 0; echo "Maven download failed (attempt $attempt), retrying"; sleep $((attempt * 20)); done; exit 1
COPY src src
RUN for attempt in 1 2 3; do ./mvnw -B -q -DskipTests package && cp target/*.jar app.jar && exit 0; echo "Maven build failed (attempt $attempt), retrying"; sleep $((attempt * 20)); done; exit 1

FROM eclipse-temurin:25-jre
RUN useradd --system --uid 10001 --no-create-home samska
WORKDIR /app
COPY --from=build /build/app.jar app.jar
USER 10001
EXPOSE 8080
# Railway bills memory by the gigabyte-minute. With no container limit, -XX:MaxRAMPercentage=75 let the heap grow to
# about 6 GB, so the fixed caps below keep one backend near 300 MB (SS-167). Change them here and redeploy; flags on
# this command line win over JAVA_TOOL_OPTIONS.
# SerialGC is enough for one small heap and has the smallest footprint; an out-of-memory error ends the process so
# Railway restarts it instead of leaving it half alive.
ENTRYPOINT ["java", "-XX:+UseSerialGC", "-Xms64m", "-Xmx256m", "-XX:MaxMetaspaceSize=160m", "-XX:ReservedCodeCacheSize=64m", "-Xss512k", "-XX:+ExitOnOutOfMemoryError", "-jar", "/app/app.jar"]
