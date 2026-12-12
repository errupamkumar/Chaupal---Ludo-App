# Chaupal Runbook

For on-call engineers. Each alert in `infra/observability/prometheus/alerts.yml` links to a section here. Sections marked _(to be written)_ are filled in as the relevant feature ships.

## Services

| Deployable | Role | Scales on | Probes (management port) |
|---|---|---|---|
| api-app | REST APIs | CPU, request rate | `/actuator/health/liveness`, `/actuator/health/readiness` |
| realtime-app | WebSocket matches | Active WebSocket connections | same |
| worker-app | Async jobs | Outbox backlog | same |

Metrics: `/actuator/prometheus`. Logs: ECS JSON on stdout, searchable by `trace.id`. Traces: Tempo via the OpenTelemetry collector.

## Known limitations

- **realtime-app must run as exactly one replica** until ADR-0008 (match ownership and failover) is implemented (F-05). Restarting it ends all live matches; players see "connection lost" and their matches are gone. Deploy realtime-app outside peak hours.

## Android release signing (P0-4)

Google Play App Signing holds the **app signing key**. We hold only the **upload key**, which signs what we upload. If the upload key is lost, Play support can reset it, so losing it is an inconvenience, not a disaster. It must still never be committed or shared.

**Create the upload key (once, by the owner, on a trusted computer):**

```sh
keytool -genkeypair -v -storetype PKCS12 -keystore chaupal-upload.p12 \
  -alias chaupal -keyalg RSA -keysize 4096 -validity 10000
```

- Use a long random password. Put it in a password manager.
- Keep `chaupal-upload.p12` **outside** the repository, for example `~/keys/chaupal-upload.p12`.
- Back up the file and the password **separately**. For example:
  - the file on an encrypted USB drive and in a private cloud folder;
  - the password only in the password manager.

**Point the build at it** in `~/.gradle/gradle.properties` (your home folder, never the project's `gradle.properties`):

```properties
chaupalReleaseStoreFile=/home/you/keys/chaupal-upload.p12
chaupalReleaseStorePassword=...
chaupalReleaseKeyAlias=chaupal
chaupalReleaseKeyPassword=...
```

CI uses the same names as environment variables:

- `CHAUPAL_RELEASE_STORE_FILE`
- `CHAUPAL_RELEASE_STORE_PASSWORD`
- `CHAUPAL_RELEASE_KEY_ALIAS`
- `CHAUPAL_RELEASE_KEY_PASSWORD`

Store them as encrypted repository secrets. Decode the keystore from a base64 secret at build time.

**Builds:**

| Command (in `mobile/android`) | Result |
|---|---|
| `./gradlew bundleRelease -PchaupalVersionCode=N` | Signed AAB for Play. Every upload needs a higher `N`. |
| `./gradlew assembleRelease` without the key | Fails with instructions, on purpose. |
| `./gradlew assembleRelease -PchaupalTestSigning=true -PchaupalAbiSplits=true` | Debug-signed test APKs, one per CPU type, for testers' phones. Play rejects these. |

Don't combine `-PchaupalAbiSplits=true` with `bundleRelease`: the Android Gradle Plugin refuses split APKs and a bundle in the same build. Run them separately.

## Deploy _(to be written with the Helm charts)_

Migrations run first as a pre-deploy job (`CHAUPAL_MIGRATE_ON_START=true` on a one-off api-app pod); apps start with it `false`. Migrations are expand/contract, so the previous release keeps working against the new schema.

## Rollback _(to be written with the Helm charts)_

## Alerts

### high-error-rate

`ApiHighErrorRate`: more than 0.1 % of requests return 5xx for 10 minutes.

1. Grafana → "Chaupal — service overview": which app, which routes (`uri` label).
2. Search logs for `log.level:ERROR` in that app; follow a `trace.id` into Tempo.
3. If it started with a deploy, roll back. If a dependency is failing (Postgres, Redis, a provider), check its dashboard and circuit-breaker metrics.

### high-latency

`ApiLatencyP95High`: REST p95 above 300 ms for 10 minutes. Check database connection-pool saturation, slow queries, Redis latency and CPU throttling; scale out api-app if CPU-bound.

### instance-down

`InstanceDown`: Prometheus can't scrape an instance for 2 minutes. Check pod status and recent restarts (`kubectl describe pod`), OOM kills and liveness-probe failures.

### memory-pressure

`JvmHeapNearlyFull`: heap above 90 % for 15 minutes. Take a heap dump if safe, then restart the pod; open an incident if it recurs.

## Common incidents _(to be written as they are learned)_
