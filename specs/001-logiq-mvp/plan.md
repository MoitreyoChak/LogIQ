# Implementation Plan: LogIQ Observability Platform MVP

## 1. Technical Context & Constitution Check

### Constitution Alignment Check
| Article | Status | Verification Notes |
| :--- | :--- | :--- |
| I. OTel Canonical Interface | ✅ Pass | Customer-side relies solely on standard OTel SDK. |
| II. Normalization Boundary | ✅ Pass | Validation and routing handled via OTel Collector `transform` & `routing` processors. |
| III. SQL Injection Prevention | ✅ Pass | `QueryBuilderService` strictly uses whitelist constants + parameter binding. |
| IV. Cardinality Budgets | ✅ Pass | `spanmetrics` connector uses explicit dimension whitelist. |
| V. Time Semantics | ✅ Pass | Flink Pipeline 2 uses Event Time; Pipeline 3 (Alerts) uses Processing Time. |
| VI. Idempotent Sinks | ✅ Pass | ES uses deterministic IDs; Postgres uses UPSERT on `UNIQUE` constraints. |
| VII. Backpressure at Collector | ✅ Pass | Collector uses `memory_limiter` and `batch` queue limits. |
| VIII. Kafka Replayable | ✅ Pass | Topics configured with 7-day or 3-day retention. |
| IX. Dogfooding | ✅ Pass | Spring Boot API is self-instrumented. |
| X. Reproducible Local Dev | ✅ Pass | Single `docker-compose.yml` for all services provided. |
| XI. Config Over Custom Code | ✅ Pass | `otel-collector-contrib` used without custom Go code. |
| XII. Build Order | ✅ Pass | Phases 0-5 established strictly in the plan. |
| XIII. No Premature Complexity | ✅ Pass | Excluded features (ML, drag/drop BI, exact-once) are absent from plan. |
| XIV. Schema Discipline | ✅ Pass | `otlp_proto` on wire; conversion inside Flink only. |

## 2. Technology Stack & Rationale

| Layer | Choice | Why |
|---|---|---|
| Instrumentation | OpenTelemetry SDK | Industry standard; zero customer code changes; OTLP wire compatibility. |
| Telemetry collector | OpenTelemetry Collector (contrib) | Configuration-driven; spanmetrics connector; native Kafka exporter; no custom Go required. |
| Message broker | Apache Kafka | Durable, replayable, partitioned log; supports log compaction for rule-updates state-backup. |
| Stream processor | Apache Flink | Stateful stream processing with broadcast state and manual windows. |
| Log storage | Elasticsearch | Sub-second full-text search across logs; native highlighting; daily-index TTL pattern. |
| Metric storage | ClickHouse | Columnar OLAP for high-throughput aggregation queries; LowCardinality optimization. |
| Control-plane storage | PostgreSQL | ACID semantics for alert rules, services, alerts, users, saved metrics. |
| Backend API | Spring Boot (Java 17+) | Mature ecosystem; first-class JPA, Kafka, REST tooling; OTel Java agent integration. |
| Frontend | React 18 + Vite + TypeScript | Type-safe API integration; TanStack Query for server state. |
| Local orchestration | Docker Compose | Single `docker compose up` brings up the entire stack identically to production. |

## 3. End-to-End Data Flow

```
Customer services (OTel SDK)
        ↓ OTLP/gRPC (port 4317) or OTLP/HTTP (port 4318)
        ↓ Authentication via bearer-token API key
LogIQ OTel Collector
   ├── memory_limiter
   ├── resource (add tenant_id, deployment.environment)
   ├── filter (drop DEBUG/TRACE in production)
   ├── transform (validate schema)
   ├── routing (split valid vs invalid)
   ├── tail_sampling (traces pipeline only)
   ├── spanmetrics connector
   ├── batch
   └── kafka exporter (OTLP protobuf)
        ↓
Kafka cluster
   ├── raw-logs (7d)
   ├── raw-traces (3d)
   ├── raw-metrics (7d)
   ├── logs-invalid (30d, DLQ)
   └── rule-updates (compact)
        ↓
Apache Flink job
   ├── Pipeline 1: Logs → Elasticsearch
   ├── Pipeline 2: Logs → ClickHouse telemetry table
   ├── Pipeline 3: Logs + Rule broadcast → AlertEvaluator → Postgres alerts table
   └── Pipeline 4: Spans → ClickHouse traces table
        ↓
Spring Boot API
   ├── Alert Rule CRUD
   ├── Alert list and detail (fan-out across PG, ClickHouse, ES)
   ├── Logs search
   ├── Analytics queries
   └── Service registration
        ↓
React frontend
   ├── /alerts (list & detail)
   ├── /rules (list & editor)
   ├── /logs (Explorer)
   ├── /traces/:id (Waterfall)
   └── /analytics (Dashboard)
```

## 4. Key Design Decisions

1. **Gateway-only Collector**: No customer-side agent, acceptable for MVP.
2. **OTLP-protobuf on Kafka**: Keeps Collector stateless; type schema evolution isolated in Flink.
3. **Tail sampling**: Centralized at the Collector (100% errors, 100% slow, 5% baseline).
4. **Spanmetrics**: Derive latency at the Collector via connector (whitelist cardinality).
5. **Log compaction**: `rule-updates` is used as Flink broadcast state backup.
6. **Time semantics**: Event time for analytics, processing time for alerts (lazy WindowAccumulator).
7. **CompletableFuture.allOf**: Fast fan-out in Spring Boot for alert composite view (ES + ClickHouse + Postgres).
8. **Stub Auth**: Acceptable for MVP (tenant_id enforcement maintained).

## 5. Build Priority (Phases)
- **Phase 0 (Foundation)**: Local compose stack, Collector receiving OTLP, schemas applied, test log pipeline to ES.
- **Phase 1 (Alert MVP)**: STATIC rules, API CRUD, Flink evaluator, Alerts UI.
- **Phase 2 (Logs Explorer)**: UI structured search, SPIKE rule type.
- **Phase 3 (Alert Detail)**: Composite view with metric chart + logs, investigate handoff.
- **Phase 4 (Analytics)**: Query builder UI, QueryBuilderService.
- **Phase 5 (Traces)**: Trace waterfall UI.
