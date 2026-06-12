package io.logiq.flink.deser;

import java.io.Serializable;
import java.util.Map;

public class LogEvent implements Serializable {
    public long timestampMs;
    public String tenantId;
    public String service;
    public String severity;
    public String message;
    public String traceId;
    public String spanId;
    public Map<String, String> attributes;

    @Override
    public String toString() {
        return "LogEvent{" +
                "timestampMs=" + timestampMs +
                ", tenantId='" + tenantId + '\'' +
                ", service='" + service + '\'' +
                ", severity='" + severity + '\'' +
                ", message='" + message + '\'' +
                ", traceId='" + traceId + '\'' +
                ", spanId='" + spanId + '\'' +
                '}';
    }
}
