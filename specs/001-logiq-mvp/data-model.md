# Data Model: LogIQ Observability Platform MVP

## 1. PostgreSQL Schema (Control Plane)

```sql
CREATE TABLE users (
    id BIGSERIAL PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    tenant_id BIGINT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE services (
    id BIGSERIAL PRIMARY KEY,
    owner_user_id BIGINT REFERENCES users(id) NOT NULL,
    tenant_id BIGINT NOT NULL,
    name TEXT NOT NULL,
    description TEXT,
    last_signal_received_at TIMESTAMPTZ,
    registered_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE (tenant_id, name)
);

CREATE TABLE api_keys (
    id BIGSERIAL PRIMARY KEY,
    service_id BIGINT REFERENCES services(id) ON DELETE CASCADE,
    tenant_id BIGINT NOT NULL,
    key_hash TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    revoked_at TIMESTAMPTZ
);
CREATE INDEX api_keys_hash_idx ON api_keys(key_hash) WHERE revoked_at IS NULL;

CREATE TABLE alert_rules (
    id BIGSERIAL PRIMARY KEY,
    service_id BIGINT REFERENCES services(id) NOT NULL,
    tenant_id BIGINT NOT NULL,
    name TEXT NOT NULL,
    metric TEXT NOT NULL CHECK (metric IN ('latency','error_rate','error_count')),
    rule_type TEXT NOT NULL CHECK (rule_type IN ('STATIC','SPIKE')),
    thresholds JSONB NOT NULL,            -- {"LOW":50,"MED":200,"HIGH":500}
    window_minutes INT NOT NULL,
    cooldown_minutes INT NOT NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE alerts (
    id BIGSERIAL PRIMARY KEY,
    rule_id BIGINT REFERENCES alert_rules(id) NOT NULL,
    tenant_id BIGINT NOT NULL,
    service TEXT NOT NULL,
    severity TEXT NOT NULL CHECK (severity IN ('LOW','MED','HIGH')),
    status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN','ACKNOWLEDGED','ESCALATED')),
    created_at BIGINT NOT NULL,            -- epoch ms
    summary TEXT NOT NULL,
    UNIQUE (rule_id, created_at)            -- idempotency
);
CREATE INDEX alerts_status_idx ON alerts(tenant_id, status, created_at DESC);

CREATE TABLE saved_metrics (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT REFERENCES users(id) NOT NULL,
    tenant_id BIGINT NOT NULL,
    name TEXT NOT NULL,
    metric TEXT NOT NULL,
    field TEXT NOT NULL,
    group_by JSONB NOT NULL,
    time_range JSONB,
    filters JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW()
);
```

## 2. Elasticsearch Index Template (Logs)
**Index Pattern**: `logs-YYYY-MM-DD`
**Deterministic Document ID**: `sha256(timestamp, trace_id, span_id, message)`

```json
{
  "index_patterns": ["logs-*"],
  "settings": {
    "number_of_shards": 1,
    "number_of_replicas": 0,
    "index.mapping.total_fields.limit": 1500
  },
  "mappings": {
    "dynamic_templates": [
      { "strings_as_keyword": { "match_mapping_type": "string", "mapping": { "type": "keyword", "ignore_above": 256 } } }
    ],
    "properties": {
      "timestamp":  { "type": "date" },
      "service":    { "type": "keyword" },
      "severity":   { "type": "keyword" },
      "message":    { "type": "text", "analyzer": "standard" },
      "trace_id":   { "type": "keyword" },
      "span_id":    { "type": "keyword" },
      "metadata":   { "type": "object", "dynamic": true }
    }
  }
}
```

## 3. ClickHouse Schema (Metrics and Traces)

```sql
CREATE TABLE telemetry (
    timestamp      DateTime,
    tenant_id      UInt64,
    service        LowCardinality(String),
    latency_ms     UInt32,
    status_code    UInt16,
    error_count    UInt32,
    request_count  UInt32
) ENGINE = MergeTree()
PARTITION BY toYYYYMMDD(timestamp)
ORDER BY (tenant_id, service, timestamp)
TTL timestamp + INTERVAL 7 DAY;

CREATE TABLE traces (
    trace_id       String,
    span_id        String,
    parent_span_id Nullable(String),
    tenant_id      UInt64,
    service        LowCardinality(String),
    operation_name String,
    start_time     DateTime64(3),
    duration_ms    UInt32,
    status_code    UInt16,
    status_message Nullable(String),
    attributes     Map(String, String)
) ENGINE = MergeTree()
PARTITION BY toYYYYMMDD(start_time)
ORDER BY (tenant_id, trace_id, start_time)
TTL start_time + INTERVAL 3 DAY;
```
