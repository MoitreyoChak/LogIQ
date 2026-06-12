package io.logiq.api.dto;

import java.util.Map;

public class TraceSpan {
    private String traceId;
    private String spanId;
    private String parentSpanId;
    private String service;
    private String operationName;
    private long startTimeMs;
    private long durationMs;
    private int statusCode;
    private String statusMessage;
    private Map<String, String> attributes;

    public TraceSpan() {}

    public TraceSpan(String traceId, String spanId, String parentSpanId, String service, String operationName, long startTimeMs, long durationMs, int statusCode, String statusMessage, Map<String, String> attributes) {
        this.traceId = traceId;
        this.spanId = spanId;
        this.parentSpanId = parentSpanId;
        this.service = service;
        this.operationName = operationName;
        this.startTimeMs = startTimeMs;
        this.durationMs = durationMs;
        this.statusCode = statusCode;
        this.statusMessage = statusMessage;
        this.attributes = attributes;
    }

    public String getTraceId() {
        return traceId;
    }

    public void setTraceId(String traceId) {
        this.traceId = traceId;
    }

    public String getSpanId() {
        return spanId;
    }

    public void setSpanId(String spanId) {
        this.spanId = spanId;
    }

    public String getParentSpanId() {
        return parentSpanId;
    }

    public void setParentSpanId(String parentSpanId) {
        this.parentSpanId = parentSpanId;
    }

    public String getService() {
        return service;
    }

    public void setService(String service) {
        this.service = service;
    }

    public String getOperationName() {
        return operationName;
    }

    public void setOperationName(String operationName) {
        this.operationName = operationName;
    }

    public long getStartTimeMs() {
        return startTimeMs;
    }

    public void setStartTimeMs(long startTimeMs) {
        this.startTimeMs = startTimeMs;
    }

    public long getDurationMs() {
        return durationMs;
    }

    public void setDurationMs(long durationMs) {
        this.durationMs = durationMs;
    }

    public int getStatusCode() {
        return statusCode;
    }

    public void setStatusCode(int statusCode) {
        this.statusCode = statusCode;
    }

    public String getStatusMessage() {
        return statusMessage;
    }

    public void setStatusMessage(String statusMessage) {
        this.statusMessage = statusMessage;
    }

    public Map<String, String> getAttributes() {
        return attributes;
    }

    public void setAttributes(Map<String, String> attributes) {
        this.attributes = attributes;
    }
}
