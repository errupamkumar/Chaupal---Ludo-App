# syntax=docker/dockerfile:1.7
# Builds one backend deployable: docker build --build-arg APP=api-app -f infra/docker/backend.Dockerfile backend

FROM eclipse-temurin:21-jdk AS build
ARG APP
WORKDIR /src
COPY . .
RUN --mount=type=cache,target=/root/.gradle \
    ./gradlew --no-daemon ":${APP}:bootJar" -x test \
 && java -Djarmode=tools -jar "apps/${APP}/build/libs/${APP}.jar" extract --layers --launcher --destination /app

# Distroless: no shell or package manager; runs as the non-root user 65532.
FROM gcr.io/distroless/java21-debian12:nonroot
WORKDIR /app
COPY --from=build /app/dependencies/ ./
COPY --from=build /app/spring-boot-loader/ ./
COPY --from=build /app/snapshot-dependencies/ ./
COPY --from=build /app/application/ ./
USER nonroot
ENTRYPOINT ["java", "-XX:+UseZGC", "-XX:+ExitOnOutOfMemoryError", "org.springframework.boot.loader.launch.JarLauncher"]
