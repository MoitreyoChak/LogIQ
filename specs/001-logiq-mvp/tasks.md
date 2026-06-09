# Tasks for LogIQ MVP

## Phase 0 — Foundation

### T001 — Initialize repository structure
- [x] T001 Initialize repository structure (`api/`, `flink-job/`, `frontend/`, `infra/`, `docker-compose.yml`, `README.md`)
**Phase:** 0
**Description:** Set up the fundamental mono-repo directory structure to house the API, frontend, stream processor, and infrastructure configs.
**Acceptance criteria:**
- Directories `api/`, `flink-job/`, `frontend/`, and `infra/` exist.
- `README.md` and `docker-compose.yml` placeholders are created.
**Dependencies:** none
**Constitution articles:** Article X (Reproducible Local Dev)
**Effort:** S

### T002 — Create docker-compose.yml
- [x] T002 [P] Create `docker-compose.yml` with all 9 services
**Phase:** 0
**Description:** Define local orchestration for collector, kafka, kafka-init, flink (JM + 2 TM), elasticsearch, clickhouse, postgres, api, and frontend.
**Acceptance criteria:**
- `docker-compose.yml` is populated with correct images, ports, network aliases, and persistent volumes.
- `docker compose up -d` starts all containers without crashing.
**Dependencies:** T001
**Constitution articles:** Article X (Reproducible Local Dev)
**Effort:** M

### T003 — Write OTel Collector configuration
- [x] T003 [P] Write `infra/otel-collector/config.yaml`
**Phase:** 0
**Description:** Configure OTLP receivers, processing pipeline (memory_limiter, filter, tail_sampling), spanmetrics connector, and kafka exporter.
**Acceptance criteria:**
- Config defines 4 pipelines (logs, traces, metrics, logs/invalid).
- Kafka exporter uses OTLP-proto encoding and targets local Kafka.
- Spanmetrics defines the exact dimension whitelist.
**Dependencies:** T001
**Constitution articles:** Article II (Normalization Boundary), Article IV (Cardinality Budgets), Article XI (Config Over Custom Code)
**Effort:** M

### T004 — Write Kafka topics init script
- [x] T004 [P] Write `infra/kafka/create-topics.sh`
**Phase:** 0
**Description:** Create a shell script to initialize the 5 required Kafka topics with correct partitions, retention, and compaction policies.
**Acceptance criteria:**
- Script uses `kafka-topics` to create `raw-logs`, `raw-traces`, `raw-metrics`, `logs-invalid`, and `rule-updates`.
- `rule-updates` is configured with `cleanup.policy=compact`.
**Dependencies:** T001
**Constitution articles:** Article VIII (Kafka Replay), Article XI (Config Over Custom Code)
**Effort:** S

### T005 — Write Postgres schema migration
- [x] T005 [P] Write `api/src/main/resources/db/migration/V001__initial.sql`
**Phase:** 0
**Description:** Define the relational control-plane tables for users, services, api_keys, alert_rules, alerts, and saved_metrics.
**Acceptance criteria:**
- SQL file contains valid Postgres DDL.
- Unique constraints correctly enforce idempotency.
**Dependencies:** T001
**Constitution articles:** Article VI (Idempotent Sinks)
**Effort:** M

### T006 — Write ClickHouse schema initialization
- [x] T006 [P] Write `infra/clickhouse/schema.sql`
**Phase:** 0
**Description:** Define the `telemetry` and `traces` tables using the MergeTree engine and TTLs.
**Acceptance criteria:**
- SQL file contains valid ClickHouse DDL.
- `LowCardinality` and correct `ORDER BY` keys are configured.
**Dependencies:** T001
**Constitution articles:** Article VI (Idempotent Sinks)
**Effort:** S

### T007 — Write Elasticsearch index template
- [x] T007 [P] Write `infra/elasticsearch/index-template.json`
**Phase:** 0
**Description:** Define the mappings for the `logs-*` index pattern, capping dynamic fields to prevent mapping explosion.
**Acceptance criteria:**
- JSON template limits fields to 1500.
- `message` is mapped as text; other standard fields mapped as keywords.
**Dependencies:** T001
**Constitution articles:** Article VI (Idempotent Sinks)
**Effort:** S

### T008 — Write standalone test producer
- [x] T008 Write `tools/otlp-test-producer/producer.py`
**Phase:** 0
**Description:** Create a small Python script using the OTel SDK to emit synthetic logs and traces to the Collector for end-to-end testing.
**Acceptance criteria:**
- Script runs and successfully transmits OTLP data to `localhost:4317`.
**Dependencies:** T002, T003
**Constitution articles:** Article I (OTel Canonical Interface)
**Effort:** S

### T009 — Document local-dev commands
- [x] T009 Write Quickstart in `README.md`
**Phase:** 0
**Description:** Document the commands needed to bring up the environment and seed data.
**Acceptance criteria:**
- README contains `docker compose up` and test script instructions.
**Dependencies:** T008
**Constitution articles:** Article X (Reproducible Local Dev)
**Effort:** S


## Phase 1 — Alert System MVP

### T010 — Bootstrap Spring Boot API project
- [x] T010 [US1] Bootstrap Spring Boot in `api/`
**Phase:** 1
**Description:** Initialize the Spring Boot Java project with required dependencies (Web, JPA, Flyway, Kafka).
**Acceptance criteria:**
- `pom.xml` and `application.yml` are configured.
- App starts up and Flyway applies `V001__initial.sql`.
- OTel Java agent is configured with `OTEL_SERVICE_NAME=logiq-api`.
**Dependencies:** T005
**Constitution articles:** Article IX (Dogfooding)
**Effort:** S

### T011 — Implement JPA Entities and Repositories
- [x] T011 [P] [US1] Implement JPA entities in `api/src/main/java/io/logiq/api/repo/`
**Phase:** 1
**Description:** Map the Postgres tables (User, Service, ApiKey, AlertRule, Alert) to Java entities and create Spring Data repositories.
**Acceptance criteria:**
- Entities compile and map correctly to the DB schema.
**Dependencies:** T010
**Constitution articles:** none
**Effort:** M

### T012 — Implement AlertRuleService
- [x] T012 [US1] Implement `api/src/main/java/io/logiq/api/service/AlertRuleService.java`
**Phase:** 1
**Description:** Create the service to handle rule CRUD, validate thresholds (LOW < MED < HIGH), and publish updates to the Kafka `rule-updates` topic.
**Acceptance criteria:**
- Service saves rules to DB and emits Kafka events.
- Invalid threshold definitions throw exceptions.
**Dependencies:** T011
**Constitution articles:** none
**Effort:** M

### T013 — Implement publishAllActiveRules startup sync
- [x] T013 [US1] Add `publishAllActiveRules` to `AlertRuleService.java`
**Phase:** 1
**Description:** Implement the safety-net sync that publishes all active rules to Kafka upon API startup to maintain the compacted topic.
**Acceptance criteria:**
- `@EventListener(ApplicationReadyEvent.class)` triggers a full DB read and Kafka broadcast of active rules.
**Dependencies:** T012
**Constitution articles:** none
**Effort:** S

### T014 — Implement AlertRuleController
- [x] T014 [US1] Implement `api/src/main/java/io/logiq/api/controller/AlertRuleController.java`
**Phase:** 1
**Description:** Expose REST endpoints for GET, POST, PUT, DELETE operations on alert rules.
**Acceptance criteria:**
- Endpoints return expected JSON envelopes and HTTP status codes.
**Dependencies:** T012
**Constitution articles:** none
**Effort:** S

### T015 — Implement ServiceController and API Key generation
- [x] T015 [US1] Implement `api/src/main/java/io/logiq/api/controller/ServiceController.java`
**Phase:** 1
**Description:** Allow service registration and generate 32-byte salted API keys.
**Acceptance criteria:**
- Endpoint `POST /api/v1/services` returns the plaintext API key exactly once; stores the hash in DB.
**Dependencies:** T011
**Constitution articles:** none
**Effort:** M

### T015a — Add GET /services endpoint with health status
- [x] T015a [P] [US6] Add `GET /api/v1/services` to `ServiceController.java`
**Phase:** 1
**Description:** Return the list of services owned by the authenticated user, each enriched with a derived health status computed from `last_signal_received_at`. Serves both the rule-editor service dropdown and the health dashboard.
**Acceptance criteria:**
- `GET /api/v1/services` returns each service with id, name, and a `health` field: `OK` if `last_signal_received_at` is within 5 minutes, `DEGRADED` if older, `NO_DATA` if null.
- Scoped to the authenticated user's tenant.
**Dependencies:** T015
**Constitution articles:** none
**Effort:** S

### T015b — Update last_signal_received_at during API-key validation
- [x] T015b [US6] Update `last_signal_received_at` in the API-key validation path
**Phase:** 1
**Description:** When the Collector validates an API key against the API (on auth-cache miss, ~once per 60s per service), bump that service's `last_signal_received_at` to NOW(). This is the data source for the health dashboard; without it, health is always NO_DATA.
**Acceptance criteria:**
- `services.last_signal_received_at` updates within ~60 seconds of a service beginning to emit telemetry.
- The update happens on the auth-validation cache miss, not on every ingestion request (avoids write amplification on the hot path).
**Dependencies:** T015
**Constitution articles:** Article VII (Backpressure Stops at Collector — must not block the auth hot path)
**Effort:** S

### T016 — Bootstrap Flink Job Project
- [x] T016 [US1] Bootstrap Flink project in `flink-job/`
**Phase:** 1
**Description:** Set up the Maven project for the Flink stream processor.
**Acceptance criteria:**
- `pom.xml` configured with Flink 1.18 dependencies.
- Empty `LogIQJob` main class exists.
**Dependencies:** none
**Constitution articles:** none
**Effort:** S

### T017 — Implement OTLP Deserializer
- [x] T017 [US1] Implement `flink-job/src/main/java/io/logiq/flink/deser/OtlpToLogEventMapper.java`
**Phase:** 1
**Description:** Parse OTLP protobuf bytes from Kafka into an internal `LogEvent` POJO.
**Acceptance criteria:**
- Correctly extracts timestamp, service, severity, message, and metadata attributes.
**Dependencies:** T016
**Constitution articles:** Article XIV (Schema Discipline)
**Effort:** M

### T018 — Implement WindowAccumulator
- [x] T018 [P] [US1] Implement `flink-job/src/main/java/io/logiq/flink/alert/WindowAccumulator.java`
**Phase:** 1
**Description:** Create the POJO representing the manual tumbling window state (counting errors, latencies).
**Acceptance criteria:**
- Class tracks aggregated metrics properly and can roll over state.
**Dependencies:** T016
**Constitution articles:** Article V (Time Semantics)
**Effort:** S

### T019 — Implement AlertEvaluator Core Logic
- [x] T019 [US1] Implement `flink-job/src/main/java/io/logiq/flink/alert/AlertEvaluator.java`
**Phase:** 1
**Description:** Create the `KeyedBroadcastProcessFunction` handling log events and broadcasting rule updates.
**Acceptance criteria:**
- `processBroadcastElement` updates the `MapStateDescriptor` with incoming rules.
- `processElement` accumulates log metrics.
**Dependencies:** T018
**Constitution articles:** none
**Effort:** M

### T020 — Implement STATIC Rule Evaluation
- [x] T020 [US1] Add STATIC evaluation to `AlertEvaluator.java`
**Phase:** 1
**Description:** Evaluate window state against STATIC rule thresholds and enforce cooldowns using `MapState<Long, Long>`.
**Acceptance criteria:**
- An alert event is yielded when a threshold is breached.
- Subsequent breaches within the cooldown period are suppressed.
**Dependencies:** T019
**Constitution articles:** Article V (Time Semantics)
**Effort:** L

### T021 — Wire Flink Pipeline 3 (Alerts)
- [x] T021 [US1] Wire Pipeline 3 in `flink-job/src/main/java/io/logiq/flink/LogIQJob.java`
**Phase:** 1
**Description:** Connect the Kafka raw-logs source, the broadcast rule-updates stream, the AlertEvaluator, and the Postgres JDBC sink.
**Acceptance criteria:**
- Flink job executes.
- Generated alerts are inserted into the Postgres `alerts` table with `batchSize=1`.
**Dependencies:** T017, T020
**Constitution articles:** none
**Effort:** M

### T022 — Wire Flink Pipeline 1 (Logs to ES)
- [x] T022 [US1] Wire Pipeline 1 in `LogIQJob.java`
**Phase:** 1
**Description:** Connect the logs stream directly to the Elasticsearch sink.
**Acceptance criteria:**
- Flink routes parsed logs to Elasticsearch using deterministic document IDs.
**Dependencies:** T017, T021
**Constitution articles:** Article VI (Idempotent Sinks)
**Effort:** S

### T023 — Implement AlertController
- [ ] T023 [US1] Implement `api/src/main/java/io/logiq/api/controller/AlertController.java`
**Phase:** 1
**Description:** Build the endpoints to list alerts (with pagination/filters) and update alert status (OPEN to ACKNOWLEDGED).
**Acceptance criteria:**
- GET `/alerts` returns paginated results.
- PUT `/alerts/{id}/status` correctly updates the database.
**Dependencies:** T011
**Constitution articles:** none
**Effort:** S

### T024 — Scaffold Frontend React App
- [x] T024 [US2] Scaffold React app in `frontend/`
**Phase:** 1
**Description:** Set up Vite, React, TypeScript, Tailwind, React Router, and TanStack Query.
**Acceptance criteria:**
- Standard Vite React app runs on port 3000.
**Dependencies:** none
**Constitution articles:** none
**Effort:** S

### T025 — Create Base UI Layout
- [x] T025 [US1] Create `frontend/src/pages/LoginPage.tsx` and `AuthenticatedLayout.tsx`
**Phase:** 1
**Description:** Implement a stub login page that always succeeds, and a standard sidebar layout for the application.
**Acceptance criteria:**
- App routes through login to the authenticated layout structure.
**Dependencies:** T024
**Constitution articles:** none
**Effort:** S

### T026 — Build Rule Management UI
- [x] T026 [US1] Build `RulesListPage.tsx` and `RuleEditorPage.tsx` in `frontend/src/pages/`
**Phase:** 1
**Description:** Create interfaces to list existing rules and a form to create/edit rules with dynamic threshold validation.
**Acceptance criteria:**
- UI successfully calls the API to create and edit alert rules.
**Dependencies:** T014, T015a, T025
**Constitution articles:** none
**Effort:** M

### T027 — Build Alerts List UI
- [x] T027 [US1] Build `AlertsListPage.tsx` in `frontend/src/pages/`
**Phase:** 1
**Description:** Implement the main alerts dashboard with URL-syncable filters and 10-second TanStack Query polling.
**Acceptance criteria:**
- Alerts are listed; URL updates when filters change; auto-refreshes every 10s.
**Dependencies:** T023, T025
**Constitution articles:** none
**Effort:** M

### T028 — Build Minimal Alert Detail UI
- [x] T028 [US1] Build `AlertDetailPage.tsx` in `frontend/src/pages/`
**Phase:** 1
**Description:** Create a basic detail view showing Postgres alert metadata and an Acknowledge/Escalate button.
**Acceptance criteria:**
- Alert metadata is displayed; status update buttons successfully call the API.
**Dependencies:** T023, T025
**Constitution articles:** none
**Effort:** S

### T028a — Build Service Registration UI
- [x] T028a [US6] Build `ServiceRegistrationPage.tsx` (or a registration modal) in `frontend/src/`
**Phase:** 1
**Description:** UI to register a new service and display the generated API key exactly once, with copy-to-clipboard and a clear non-dismissable "shown only once" warning. Also lists existing services with their health badge and shows a pre-filled OTel agent config snippet.
**Acceptance criteria:**
- User registers a service via the UI; the one-time API key is displayed with copy support and a warning that it cannot be retrieved again.
- Existing services are listed with their health badge (OK / Degraded / No data) from `GET /api/v1/services`.
- A copyable OTel agent snippet is shown, pre-filled with the OTLP endpoint and the new key.
**Dependencies:** T015, T015a, T025
**Constitution articles:** none
**Effort:** M

### T029 — End-to-End Phase 1 Demo
- [ ] T029 [US1] Perform manual Phase 1 E2E test
**Phase:** 1
**Description:** Start the stack, create a STATIC rule, use the test producer to emit an error, and verify the alert appears in the UI.
**Acceptance criteria:**
- The end-to-end pipeline successfully detects the anomaly and surfaces the alert within 5 seconds.
**Dependencies:** T004, T022, T026, T027, T028, T028a
**Constitution articles:** none
**Effort:** S


## Phase 2 — Logs Explorer and SPIKE Rules

### T030 — Wire Flink Pipeline 2 (Telemetry)
- [x] T030 [US2] Wire Pipeline 2 in `LogIQJob.java`
**Phase:** 2
**Description:** Implement 30s event-time tumbling windows to aggregate logs into RED metrics and sink to ClickHouse `telemetry` table.
**Acceptance criteria:**
- Aggregated rows correctly written to ClickHouse with `window.getStart()` timestamp.
- Late events are dropped appropriately.
**Dependencies:** T021
**Constitution articles:** Article V (Time Semantics)
**Effort:** L

### T031 — Implement SPIKE Rule Evaluation
- [x] T031 [US2] Add SPIKE rule support to `AlertEvaluator.java`
**Phase:** 2
**Description:** Track `previousWindow` state and implement SPIKE evaluation (ratio of current to previous, handling missing baseline).
**Acceptance criteria:**
- Evaluator rolls over windows and correctly triggers SPIKE thresholds based on relative change.
**Dependencies:** T020
**Constitution articles:** none
**Effort:** M

### T032 — Wire Flink Pipeline 4 (Traces)
- [x] T032 [P] [US2] Wire Pipeline 4 in `LogIQJob.java`
**Phase:** 2
**Description:** Direct mapping of OTLP spans to ClickHouse `traces` row format, dumping straight to the JDBC sink.
**Acceptance criteria:**
- Spans emitted by the test producer appear in the ClickHouse `traces` table.
**Dependencies:** T021
**Constitution articles:** none
**Effort:** S

### T033 — Implement ElasticsearchService Search
- [x] T033 [US2] Implement `api/src/main/java/io/logiq/api/service/ElasticsearchService.java`
**Phase:** 2
**Description:** Build typed bool-queries via the official Java client for structured log searching, including `<mark>` tag highlighting.
**Acceptance criteria:**
- Returns log records matching complex intents (service, time range, keywords).
**Dependencies:** T010
**Constitution articles:** none
**Effort:** M

### T034 — Implement LogController
- [x] T034 [US2] Implement `api/src/main/java/io/logiq/api/controller/LogController.java`
**Phase:** 2
**Description:** Expose the log search API (and a trace-logs fetcher) to the frontend.
**Acceptance criteria:**
- `POST /api/v1/logs/search` returns the highlighted log JSON array.
**Dependencies:** T033
**Constitution articles:** none
**Effort:** S

### T035 — Build LogsExplorerPage UI
- [x] T035 [US2] Build `LogsExplorerPage.tsx` in `frontend/src/pages/`
**Phase:** 2
**Description:** Create the Logs Explorer with a structured filter form, URL-syncable state, and highlighted results rendering.
**Acceptance criteria:**
- User can search logs; UI correctly renders `<mark>` tags; URL state stays in sync with form inputs.
**Dependencies:** T034, T025
**Constitution articles:** none
**Effort:** L


## Phase 3 — Alert Detail Composite View

### T036 — Implement ClickHouse Metric Fetcher
- [ ] T036 [P] [US3] Add `getMetricSeries` to `ClickHouseService.java`
**Phase:** 3
**Description:** Query ClickHouse for time-series data to populate the alert detail metric chart.
**Acceptance criteria:**
- Returns correctly aggregated time buckets for a given service and metric.
**Dependencies:** T010
**Constitution articles:** Article III (SQL Injection Prevention)
**Effort:** S

### T037 — Implement ES Recent Errors Fetcher
- [ ] T037 [P] [US3] Add `getRecentErrors` to `ElasticsearchService.java`
**Phase:** 3
**Description:** Fetch a limited number of error logs that occurred around the time the alert fired.
**Acceptance criteria:**
- Returns the top 50 logs matching `severity=ERROR` for the relevant timeframe.
**Dependencies:** T033
**Constitution articles:** none
**Effort:** S

### T038 — Implement AlertDetailService Fan-out
- [ ] T038 [US3] Implement `api/src/main/java/io/logiq/api/service/AlertDetailService.java`
**Phase:** 3
**Description:** Use `CompletableFuture.allOf` with a dedicated 50-thread I/O executor to fetch DB metadata, ClickHouse metrics, and ES logs in parallel.
**Acceptance criteria:**
- Response aggregates all three sources.
- 2-second timeout per future falls back to graceful empty results.
**Dependencies:** T023, T036, T037
**Constitution articles:** none
**Effort:** M

### T039 — Update AlertController for Detail Composite
- [ ] T039 [US3] Update `AlertController.getById`
**Phase:** 3
**Description:** Switch the controller to use the new `AlertDetailService` composite response instead of just Postgres data.
**Acceptance criteria:**
- API returns the full composite detail payload.
**Dependencies:** T038
**Constitution articles:** none
**Effort:** S

### T040 — Build Composite AlertDetailPage UI
- [ ] T040 [US3] Update `AlertDetailPage.tsx`
**Phase:** 3
**Description:** Render the Recharts metric chart, list of related logs, and the "Investigate in Logs Explorer" handoff link.
**Acceptance criteria:**
- Page progressively renders with skeleton loaders; handoff link correctly prefills the Logs Explorer URL.
**Dependencies:** T039, T028
**Constitution articles:** none
**Effort:** M


## Phase 4 — Analytics Dashboard

### T041 — Implement QueryBuilderService Core
- [ ] T041 [US4] Implement `api/src/main/java/io/logiq/api/service/QueryBuilderService.java`
**Phase:** 4
**Description:** Build the safe SQL generation logic against ClickHouse, heavily relying on whitelisted constants for metrics, fields, and operators.
**Acceptance criteria:**
- Generates valid ClickHouse SQL; utilizes PreparedStatement binding for values.
- Applies `LIMIT 10000` and resource constraint session settings.
**Dependencies:** T010
**Constitution articles:** Article III (SQL Injection Prevention)
**Effort:** L

### T042 — Implement AnalyticsController
- [ ] T042 [US4] Implement `api/src/main/java/io/logiq/api/controller/AnalyticsController.java`
**Phase:** 4
**Description:** Expose endpoints for `/query` (executing ad-hoc analytics), `/metrics` (saving a query), and listing saved queries.
**Acceptance criteria:**
- Endpoints return correctly shaped JSON for charting; saved metrics write to Postgres.
**Dependencies:** T041
**Constitution articles:** none
**Effort:** M

### T043 — Build AnalyticsPage UI
- [ ] T043 [US4] Build `AnalyticsPage.tsx` in `frontend/src/pages/`
**Phase:** 4
**Description:** Create the frontend query builder form (metric, field, group-bys, filters) and render results via Recharts.
**Acceptance criteria:**
- Users can construct complex queries and see the multi-line chart results.
- Sidebar allows saving and reloading previously constructed queries.
**Dependencies:** T042, T025
**Constitution articles:** none
**Effort:** L

### T043a — Build Service Health Dashboard UI
- [ ] T043a [US6] Build `ServiceHealthPage.tsx` in `frontend/src/pages/`
**Phase:** 4
**Description:** A focused operational dashboard showing one tile per registered service with its current health (OK / Degraded / No data), auto-refreshing. This is CUSTOMER-SERVICE health from `last_signal_received_at` — NOT LogIQ's own internal infra metrics, which per Article IX are monitored by a separate Prometheus/Grafana path to avoid a circular dependency. LogIQ's own `logiq-api` service, being dogfooded, already appears here like any other service.
**Acceptance criteria:**
- One tile per service, color-coded by health, polling `GET /api/v1/services` every 10-30 seconds.
- A service that stops emitting transitions OK → Degraded within ~5 minutes; the UI reflects it on the next poll.
- The page does NOT query the Collector's `:8888/metrics` or any LogIQ-internal telemetry source.
**Dependencies:** T015a, T015b, T025
**Constitution articles:** Article IX (Dogfooding — and its boundary: no self-monitoring circular dependency)
**Effort:** S

### T044 — Write QueryBuilder Adversarial Tests
- [ ] T044 [P] [US4] Write `QueryBuilderServiceTest.java`
**Phase:** 4
**Description:** Test the query builder against SQL injection attempts disguised as field names or operators.
**Acceptance criteria:**
- Tests verify that malicious payloads throw exceptions (HTTP 400) and do not result in malformed SQL.
**Dependencies:** T041
**Constitution articles:** Article III (SQL Injection Prevention)
**Effort:** S


## Phase 5 — Trace Waterfall

### T045 — Implement Trace Span Fetcher
- [ ] T045 [P] [US5] Add `getTraceSpans` to `ClickHouseService.java`
**Phase:** 5
**Description:** Fetch all spans sharing a specific `trace_id`, ordered chronologically by `start_time`.
**Acceptance criteria:**
- Returns the complete list of span metadata needed to reconstruct the waterfall.
**Dependencies:** T010
**Constitution articles:** none
**Effort:** S

### T046 — Implement TraceController
- [ ] T046 [US5] Implement `api/src/main/java/io/logiq/api/controller/TraceController.java`
**Phase:** 5
**Description:** Expose the trace fetch API endpoint to the frontend.
**Acceptance criteria:**
- `GET /api/v1/traces/{traceId}` returns the array of spans.
**Dependencies:** T045
**Constitution articles:** none
**Effort:** S

### T047 — Build TraceWaterfallPage UI
- [ ] T047 [US5] Build `TraceWaterfallPage.tsx` in `frontend/src/pages/`
**Phase:** 5
**Description:** Implement the parent-child tree construction logic and render the horizontal Gantt-style timeline.
**Acceptance criteria:**
- Span bars are proportionally sized by duration and correctly indented based on `parent_span_id`.
- Hovering shows span attributes.
**Dependencies:** T046, T025
**Constitution articles:** none
**Effort:** L

### T048 — Link Logs to Traces
- [ ] T048 [US5] Update `LogsExplorerPage.tsx`
**Phase:** 5
**Description:** Turn `trace_id` fields in log search results into clickable links targeting the new Trace Waterfall page.
**Acceptance criteria:**
- Clicking a trace ID navigates to `/traces/:traceId` and successfully renders the waterfall.
**Dependencies:** T035, T047
**Constitution articles:** none
**Effort:** S
