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
TTL toDateTime(start_time) + INTERVAL 3 DAY;
