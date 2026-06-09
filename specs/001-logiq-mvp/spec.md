# Specification: LogIQ Observability Platform MVP

## 1. Product Summary
Build **LogIQ**: an observability and alerting platform for software-engineering teams. Customer services send telemetry (logs, metrics, traces) into LogIQ via the OpenTelemetry Protocol (OTLP). The platform surfaces production anomalies as actionable alerts, lets engineers investigate raw logs behind those alerts, and lets them define custom analytical metrics on the same data stream. 

The MVP demonstrates an end-to-end pipeline from customer-service instrumentation to alert firing in under five seconds, featuring Alert Rules, Alerts List and Detail, Logs Explorer, Analytics Dashboard, Trace Waterfall, and Service Registration.

## 2. Key Entities
- **Alert Rule**: Defines what to alert on (metric, type, thresholds) and how to throttle re-firing (cooldown). Bound to a specific Service. Types: `STATIC`, `SPIKE`. Metrics: `latency`, `error_rate`, `error_count`.
- **Alert Event**: An instance of an alert firing when thresholds are breached. Contains metadata, related metric chart data, and related logs. Statuses: `OPEN`, `ACKNOWLEDGED`, `ESCALATED`.
- **Service**: A customer application registered in LogIQ, identified by name, producing OTLP telemetry.
- **Log Record**: A raw log entry with a severity level, timestamp, service name, trace ID (optional), and message.
- **Trace/Span**: Hierarchical representation of a request's call graph across services.
- **Saved Query (Analytics)**: A custom analytical metric definition saved for later reuse, including metric function, field, group-by dimensions, filters, and time range.

## 3. Users and Personas
- **Primary: Backend engineer (On-call)** - Receives alerts, investigates incidents by reading logs in context, and validates fixes via metrics.
- **Secondary: Platform / SRE engineer** - Defines alert rules, builds analytics dashboards, onboards new services, and manages API keys.

## 4. User Scenarios & Acceptance Criteria

### Surface 1: Alert Rules
- **Scenario 1.1**: As a backend engineer, I create a STATIC alert rule for my service's `latency` metric with thresholds `{LOW: 100, MED: 250, HIGH: 500}` (ms) and a 10-minute cooldown.
  - *Acceptance*: Alerts appear when the window-averaged latency exceeds thresholds. Alert severity matches the highest breached threshold.
- **Scenario 1.2**: As a backend engineer, I create a SPIKE alert rule on `error_count` with thresholds `{LOW: 2, MED: 5, HIGH: 10}` (multipliers).
  - *Acceptance*: Rule fires when the current window's error count is >= 2x the previous window. Does not fire if the previous window had zero events.
- **Scenario 1.3**: As an SRE, I list all alert rules, edit thresholds, and toggle rules active/inactive.
  - *Acceptance*: Edits and state toggles (active/inactive/deleted) take effect on incoming telemetry within 5 seconds. Deleted/inactive rules stop firing within 5 seconds but historical alerts remain visible.
  - *Acceptance*: The API enforces threshold ordering (LOW < MED < HIGH), rejects mis-ordered values (HTTP 400), and validates metric-specific constraints (`error_rate` 0-100, `latency` > 0 ms, `error_count` >= 0).
  - *Acceptance*: Cooldown is enforced per rule, suppressing subsequent alerts for the duration regardless of severity.

### Surface 2: Alerts (List and Detail)
- **Scenario 2.1**: As an on-call engineer, I monitor the alerts list and click an alert to view its details, then mark it Acknowledged.
  - *Acceptance*: New alerts appear within 10 seconds of firing without a manual refresh.
  - *Acceptance*: The list is filterable by service, severity, and status via URL-syncable chips.
  - *Acceptance*: Alert detail page loads in <= 1 second p95, showing metadata, a 30-minute metric chart, and up to 50 recent error logs. Sections render independently with loading skeletons. Slow log queries degrade gracefully.
  - *Acceptance*: "Investigate in Logs Explorer" button populates the Logs Explorer URL with correct filters. Status transitions (e.g., Acknowledged) persist with an audit timestamp.

### Surface 3: Logs Explorer
- **Scenario 3.1**: As an engineer, I search logs and navigate to a trace.
  - *Acceptance*: Search results for up to 24-hour ranges return in <= 1 second p95. Keyword matches are highlighted.
  - *Acceptance*: Clicking a trace ID opens the Trace Waterfall pre-loaded with that trace.
  - *Acceptance*: The full search state is encoded in the URL for sharing. Dates display in local timezone, UTC on hover.

### Surface 4: Trace Waterfall
- **Scenario 4.1**: As an engineer, I view the Trace Waterfall to see the call graph and identify slow spans.
  - *Acceptance*: Renders all spans for a trace within 1 second. Width is proportional to duration, indentation shows parent-child relationships. Hover/click shows full attributes.

### Surface 5: Analytics Dashboard
- **Scenario 5.1**: As an engineer, I build a custom metric query, view the chart, and save it.
  - *Acceptance*: Query execution for up to 7-day ranges returns in <= 3 seconds p95. Results respect event-time grouping correctly.
  - *Acceptance*: Query builder strictly uses whitelisted metric functions, fields, group-by dimensions, and operators.
  - *Acceptance*: Saved metrics are scoped to the user, listable, and shareable via URL.

### Surface 6: Service Registration
- **Scenario 6.1**: As a service owner, I register a new service, receive an API key, and configure OTel.
  - *Acceptance*: The plaintext API key is shown exactly once. Only its hash (SHA-256 with salt or bcrypt) is stored and used for OTLP authentication.
  - *Acceptance*: Telemetry appears in the platform within 30 seconds of the service starting. The health dashboard updates automatically to show "OK", "Degraded", or "No data".

## 5. Functional Requirements
- **FR1 (Ingestion)**: System must accept standard OpenTelemetry Protocol (OTLP) telemetry.
- **FR2 (Rule Evaluation)**: Rules must evaluate metrics using processing-time tumbling windows.
- **FR3 (Security & Multi-tenancy)**: All UI endpoints must authenticate via session cookie. Multi-tenancy is enforced via a tenant ID derived from authentication. Cross-tenant access is strictly blocked at the query layer.
- **FR4 (Resilience)**: At-least-once delivery semantics from ingestion to storage. System must support re-processing raw signals (Kafka replay) for the last 7 days.
- **FR5 (Tail-Sampling)**: The ingestion pipeline must preserve 100% of error traces, 100% of slow traces (>1s), and 5% of healthy traces.

## 6. Success Criteria
- **Performance**: Threshold breach to alert visible in UI <= 5 seconds. Alert detail composite loads in <= 1 second p95. Log search (24h) <= 1 second p95. Analytics query (7d) <= 3 seconds p95.
- **Throughput Capability**: System sustains 30,000 spans/sec or 50,000 log records/sec per collector replica, bursting to 3x for 60 seconds.
- **Quality**: End-to-end flow from OTLP emission to alerts visualization works flawlessly for Phase 1. 

## 7. Assumptions & Dependencies
- Data retention policies: 7 days for raw logs/metrics, 3 days for raw traces, 30 days for invalid signals, indefinite for alerts.
- Single shared OTel Collector tier with tenant_id stamping is sufficient.
- Stub authentication with a hardcoded user is acceptable for the MVP.
- Development requires a fully reproducible local docker-compose stack.

## 8. Out of Scope
- Drag-and-drop BI dashboards (Tableau/Looker style).
- ML-based anomaly detection, forecasting, or continuous dynamic baselines.
- AI-generated alert summaries (schema placeholder only).
- WebSocket / SSE push for alerts (10-second polling is used).
- Mobile/responsive UI (Desktop only).
- Production-grade authentication (OIDC, SAML, SSO).
- GraalVM native-image support.
- Custom OTel Collector components (only contrib distribution used).
- Internationalization, localization, dark mode, theming.
