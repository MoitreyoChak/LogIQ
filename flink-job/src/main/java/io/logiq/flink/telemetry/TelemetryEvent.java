package io.logiq.flink.telemetry;

import java.io.Serializable;

public class TelemetryEvent implements Serializable {
    public long timestampMs;
    public long tenantId;
    public String service;
    public int latencyMs;
    public int statusCode;
    public int errorCount;
    public int requestCount;
}
