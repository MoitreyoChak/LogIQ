<!--
Sync Impact Report:
- Version change: 0.0.0 -> 1.0.0 (Initial Constitution)
- Modified principles: N/A (Initial Constitution)
- Added sections: Article I through XIV, Amendment Process
- Removed sections: N/A
- Templates requiring updates: N/A (Templates not yet initialized)
- Follow-up TODOs: Initialize remaining speckit templates.
-->
# LogIQ Constitution

This document establishes the foundational principles that govern all design and implementation decisions for LogIQ. Every spec, plan, task, and code change must respect these principles. Deviations require explicit amendment of this document; they are not exceptions to be granted case-by-case.

The principles are written enforceably so a reviewer (human or AI) can point to a specific article when challenging a design.

---

## Article I — OpenTelemetry is the Canonical Interface

All telemetry ingestion happens via the OpenTelemetry Protocol (OTLP). The platform exposes no custom protocols, no proprietary SDKs, and no platform-specific agents to customers.

**Rationale.** OpenTelemetry is the industry standard. Custom protocols increase customer integration friction and tie them to LogIQ-specific tooling that may not survive long-term. Aligning with OTel gives free auto-instrumentation across many languages, ecosystem compatibility, and zero source-code changes on the customer side.

**Implementation rules.**
- Customers integrate by configuring the standard OTel SDK with environment variables: `OTEL_SERVICE_NAME`, `OTEL_EXPORTER_OTLP_ENDPOINT`, and an API key supplied by LogIQ.
- We do not ship custom Java agents, Node modules, or Python libraries as customer-facing artifacts.
- Onboarding documentation refers exclusively to standard OTel SDK configuration.
- Non-OTel sources (Nginx, legacy applications) integrate via the OTel Collector's `filelog` receiver running in the customer's infrastructure; LogIQ provides config templates, not custom adapters.

---

## Article II — The Collector is the Normalization Boundary

All schema validation, enrichment, filtering, and cardinality control happens at the OTel Collector layer. Downstream components (Kafka, Flink, storage) operate on the assumption of clean, validated inputs. Bad data is routed to a dead-letter topic; malformed signals never reach the main processing pipeline.

**Rationale.** Defensive parsing in Flink to handle malformed inputs creates sprawling, hard-to-test code paths. Enforcing schema at the Collector — closest to the customer — keeps downstream code focused on its actual purpose and makes failure modes visible to customers via the dead-letter inspection UI.

**Implementation rules.**
- The Collector validates `service.name` presence, timestamp sanity (not absurdly future or past), and attribute key hygiene (length, character set).
- Failed validation routes to the `logs-invalid` Kafka topic with the failure reason in `logiq.invalid_reason`.
- The Collector ships OTLP-protobuf to Kafka without reshaping into LogIQ-internal schemas.
- Schema-aware reshaping (OTLP → `LogEvent`) lives in the Flink deserializer only.

---

## Article III — SQL and Query Injection Are Prevented by Construction

Any dynamic SQL or external query construction uses a strict whitelist of identifiers combined with parameter binding for values. String concatenation of user input into queries is forbidden absolutely.

**Rationale.** SQL injection is the highest-impact vulnerability class for a system that accepts user-defined queries. Architectural prevention is more reliable than per-call sanitization, which inevitably misses cases.

**Implementation rules.**
- The `QueryBuilderService` whitelists are the only acceptable construction path:
  - `ALLOWED_METRICS = { count, avg, sum, p95 }`
  - `ALLOWED_FIELDS = { latency_ms, status_code, error_count, request_count }`
  - `ALLOWED_GROUP_BY = { hour, day, service, status_code }`
  - `ALLOWED_OPERATORS = { =, !=, >, <, >=, <=, BETWEEN }`
- Filter values are bound as JDBC `PreparedStatement` parameters; they never enter the SQL string.
- Elasticsearch queries use the official Java client's typed builder API. The DSL is never constructed via string concatenation.
- Adding a new field, metric, or operator requires updating the whitelist constant. PRs that bypass the whitelist are rejected.

---

## Article IV — Cardinality Budgets Are Enforced at the Collector

High-cardinality attributes (user_id, order_id, request_id, full URLs, emails, IP addresses) are permitted on logs and traces but forbidden on metric dimensions. The OTel Collector's `spanmetrics` connector dimension whitelist is the enforcement point.

**Rationale.** Cardinality explosions are the canonical failure mode of metrics systems. A single careless customer attribute can balloon ClickHouse storage 1000x and degrade dashboard queries from milliseconds to seconds. Whitelisting at the Collector prevents accidents from propagating.

**Implementation rules.**
- The spanmetrics connector enumerates allowed dimensions explicitly: `service.name`, `http.route`, `http.request.method`, `http.response.status_code`, `deployment.environment`, `db.system`. Attributes not listed are silently dropped before metric derivation.
- `http.route` (template form, e.g., `/api/orders/{id}`) is used; `http.url` (concrete path, e.g., `/api/orders/12345`) is forbidden on metrics.
- High-cardinality attributes are preserved on the originating span/log so trace search and log filtering work normally.
- New metric dimensions require updating the spanmetrics config and verifying cardinality budget (target: <10K series per service).

---

## Article V — Time Semantics Differ by Use Case

Analytics aggregates use event-time tumbling windows with a 10-second bounded-out-of-orderness watermark. Alert evaluation uses processing-time lazy tumbling via a manual `WindowAccumulator`. Time semantics are never mixed within a single pipeline.

**Rationale.** Analytics queries are grouped by when events actually occurred; users expect event-time correctness for queries like "request count per hour." Alerts are about current operational state; processing time is the right semantic — a delayed event from five minutes ago should not fire a "current spike" alert. Conflating them produces wrong charts or wrong alerts.

**Implementation rules.**
- Pipeline 2 (telemetry aggregates → ClickHouse): `TumblingEventTimeWindows.of(Time.seconds(30))` with `WatermarkStrategy.forBoundedOutOfOrderness(Duration.ofSeconds(10))`. The row's `timestamp` column is stamped with the window's event-time start.
- Pipeline 3 (alert evaluation → Postgres): processing time via the `WindowAccumulator`, rolled lazily on the next event past the window boundary.
- Pipelines 1 (logs → ES) and 4 (traces → ClickHouse): preserve the event's original timestamp directly; no windowing.
- Late events in analytics aggregates are dropped, with the count tracked as `flink_late_events_dropped` metric.

---

## Article VI — Sinks Are Idempotent

All sinks (Elasticsearch, ClickHouse, Postgres) use deterministic keys or upserts so at-least-once delivery is safe. Exactly-once semantics are not a goal of this project.

**Rationale.** Exactly-once across heterogeneous sinks requires two-phase commit, which is complex, slow, and introduces failure modes of its own. Idempotent sinks achieve equivalent end-state correctness at substantially less cost.

**Implementation rules.**
- Elasticsearch document IDs are deterministic from `(timestamp, trace_id, span_id, message-hash)`. Repeated writes are no-ops at the index level.
- ClickHouse insertions use `ReplacingMergeTree` engines (for tables where duplicates matter) or accept duplicates that are deduplicated at query time.
- Postgres alert insertions use `(rule_id, fired_at_window)` as a uniqueness constraint; conflicting inserts are upserts via `ON CONFLICT DO NOTHING`.
- Flink consumers use at-least-once Kafka source semantics with checkpoint-based offset management.

---

## Article VII — Backpressure Stops at the Collector

Customer SDKs must never experience slowness caused by LogIQ. Every internal boundary has a bounded queue, a timeout, and a drop policy. Lost telemetry is preferable to slow customer services.

**Rationale.** Observability that degrades the system it observes is worse than no observability at all. Backpressure propagating into a customer's HTTP request handler is unacceptable in every operational scenario.

**Implementation rules.**
- Collector receivers honor `memory_limiter` and return `RESOURCE_EXHAUSTED` to producers when memory is tight. Customer SDKs retry with backoff against their own local buffer.
- Collector exporters use bounded `sending_queue` (5000 records); overflow drops with a counter increment.
- Flink TaskManager memory is budgeted; state backend (HashMap) operates well within the budget.
- ES/ClickHouse/Postgres sinks have bounded retries; permanent failures drop with a metric increment, never block upstream.

---

## Article VIII — Kafka is Replayable; Replay is the Recovery Path

Kafka topics retain raw signals long enough that processing bugs can be fixed and the data reprocessed. Retention is sized for 7 days of normal operation. Fix-and-replay is the standard recovery procedure for processing-layer bugs.

**Rationale.** Without replay, every bug in Flink causes data loss. With replay, bugs are recoverable. This shifts the engineering failure budget from "must be perfect" to "must be fixable."

**Implementation rules.**
- Topic retention: `raw-logs` 7 days, `raw-traces` 3 days, `raw-metrics` 7 days, `logs-invalid` 30 days, `rule-updates` indefinite (compacted).
- Flink savepoints are taken before any deployment that changes processing logic.
- The recovery runbook documents: stop Flink → savepoint → fix code → redeploy → restore from offset N or savepoint.

---

## Article IX — Self-Monitoring via OTel (Dogfooding)

Every LogIQ-authored component (the Spring Boot API; eventually any future services) reports its own telemetry through LogIQ via the OTel agent. Infrastructure-level monitoring of stateful components (Kafka brokers, Flink TaskManagers, ES/CH/PG clusters) is separate from this customer-data path.

**Rationale.** Dogfooding ensures we experience the same product behavior our customers do. A bug in log ingestion surfaces in our own dashboards before customers report it. It is also a continuous integration test of the platform.

**Implementation rules.**
- The Spring Boot API runs with `OTEL_SERVICE_NAME=logiq-api`, pointing at our own Collector.
- The OTel Collector exposes its internal metrics at `:8888/metrics` (Prometheus format); these are scraped by a separate infrastructure monitoring path, not by LogIQ itself (to avoid circular dependency).
- Sample alert rules monitor `logiq-api` error rate and latency as part of the seed dataset.

---

## Article X — Reproducible Local Development

The entire LogIQ stack — OTel Collector, Kafka, Flink (JobManager + TaskManagers), Elasticsearch, ClickHouse, Postgres, API, and frontend — comes up with a single `docker compose up` command. Local development uses the same images and configurations as production, with sizing differences only.

**Rationale.** "Works on my machine" is the most expensive failure mode in distributed systems. Reproducible local development ensures every contributor exercises the same integration behavior, and that demo/portfolio environments match what a reviewer can actually run.

**Implementation rules.**
- A single `docker-compose.yml` at the repository root brings up every component.
- Init containers create Kafka topics, Postgres schema (Flyway migrations), ClickHouse tables, and Elasticsearch index templates.
- Inter-service connection strings use service-name DNS (`kafka:9092`, `postgres:5432`, etc.).
- Production differences (replication factors, replica counts, persistent volume claims) are introduced via environment-variable overrides or alternate compose files; the base image is identical.

---

## Article XI — Configuration Over Custom Code

The OTel Collector and Kafka are configured exclusively via YAML and shell scripts. Custom Collector components (custom receivers, processors, exporters written in Go) are forbidden in v1. Application-level Java code lives only in the Flink job and the Spring Boot API.

**Rationale.** Custom Collector components require a custom build process (the OpenTelemetry Collector Builder), version coordination with upstream OTel, and ongoing maintenance burden. The `otel/opentelemetry-collector-contrib` distribution covers every feature LogIQ needs at MVP.

**Implementation rules.**
- The Collector binary is `otel/opentelemetry-collector-contrib`, pinned to a specific version.
- All Collector logic lives in `infra/otel-collector/config.yaml`.
- Kafka topic creation is a shell script in `infra/kafka/create-topics.sh`, executed by an init container.
- ClickHouse and Elasticsearch schemas are SQL/JSON files applied by init containers.
- Custom Go/Rust/etc. code in the data path is rejected.

---

## Article XII — Build Order Matters

Implementation proceeds in strict priority order:

1. **Phase 0**: Foundation — docker-compose stack, all stores running, Collector receiving OTLP, Kafka topics created, schemas applied.
2. **Phase 1**: Alert system MVP — STATIC rules only, single service, basic Alerts list and detail view.
3. **Phase 2**: SPIKE rules, Logs Explorer with structured search and keyword highlighting.
4. **Phase 3**: Alert Detail composite view, "Investigate in Logs Explorer" handoff.
5. **Phase 4**: Analytics page with query builder and saved metrics.
6. **Phase 5**: Trace Waterfall view.

**Rationale.** Building the alert system first forces every downstream system (Collector, Kafka, Flink, API, frontend) to function end-to-end. Subsequent features extend established patterns rather than introducing new ones. Building features in parallel fragments the design and produces components that do not compose cleanly.

**Implementation rules.**
- A later phase does not start until the previous phase is demoable end-to-end.
- Each phase has a working demo as its exit criterion.
- Refactoring across phase boundaries is permitted and encouraged; greenfield rewrites are not.

---

## Article XIII — No Premature Complexity

The following patterns and features are explicitly deferred. They will not be built unless empirical evidence demonstrates necessity:

- Transactional outbox pattern for Postgres-Kafka writes (Kafka compaction plus the `publishAllActiveRules()` safety net is sufficient).
- Custom OTel Collector components (contrib distribution covers all v1 requirements).
- Exactly-once semantics in Flink (idempotent sinks satisfy correctness requirements).
- Event-time alert evaluation (processing time is correct for alerts).
- Production-grade authentication (OIDC, SSO) — stub auth with hardcoded user for MVP.
- WebSocket / Server-Sent Events push for real-time alerts (10-second polling is acceptable).
- Mobile or responsive UI.
- Dynamic-baseline alerts (Flink rolling baselines) — STATIC and SPIKE rule types only.
- AI-generated alert summaries (schema placeholder, no implementation).
- GraalVM native-image support for instrumented services.
- Two-tier Collector deployment (load-balancing tier in front of gateway tier) — single gateway tier with deferred tail-sampling correctness considerations.

**Rationale.** Each deferred feature has a defined re-evaluation condition. Speculative complexity wastes implementation effort and obscures the core design.

---

## Article XIV — Schema Discipline

OTLP protobuf is the wire format on Kafka for raw signals (`raw-logs`, `raw-traces`, `raw-metrics`). LogIQ-internal types (`LogEvent`, `AlertRule`, `AlertEvent`) are derived only at integration boundaries (Flink deserializers, API DTOs). Schema changes happen in Flink, decoupled from Collector deployment.

**Rationale.** Coupling the Collector to LogIQ-internal schemas means every internal type change requires a coordinated Collector + Flink deployment. Standard OTLP on the wire keeps the Collector stateless and lets internal types evolve in Flink alone.

**Implementation rules.**
- The Collector's Kafka exporter uses `encoding: otlp_proto`.
- Flink's Kafka source deserializes via the OTel Java SDK protobuf parser.
- Semantic-convention knowledge (which OTel attribute maps to which `LogEvent` field) lives in one place: the Flink `OtlpToLogEventMapper`.
- The exception: low-volume control topics (`rule-updates`, `logs-invalid`) may use JSON for human inspectability.

---

## Amendment Process

This constitution may be amended only by explicit decision after evidence has accumulated against an existing principle. An amendment requires:

1. Documented empirical evidence (logs, metrics, performance data, customer feedback, or interview feedback).
2. A new version of this document with the amended principle clearly marked and dated.
3. Updates to dependent specs, plans, and code where the amended principle had downstream impact.

Decisions that contradict this constitution without going through the amendment process are not permitted, even if they appear locally reasonable.
