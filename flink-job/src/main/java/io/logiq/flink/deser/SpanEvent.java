package io.logiq.flink.deser;

import java.io.Serializable;
import java.util.Map;

public class SpanEvent implements Serializable {
    public String traceId;
    public String spanId;
    public String parentSpanId;
    public long tenantId;
    public String service;
    public String operationName;
    public long startTimeMs;
    public long durationMs;
    public int statusCode;
    public String statusMessage;
    public Map<String, String> attributes;
}
