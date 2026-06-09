package io.logiq.api.dto;

import java.util.List;
import java.util.Map;

public class LogSearchResponse {
    private long timestampMs;
    private String service;
    private String severity;
    private String message;
    private Map<String, Object> attributes;

    public long getTimestampMs() { return timestampMs; }
    public void setTimestampMs(long timestampMs) { this.timestampMs = timestampMs; }
    public String getService() { return service; }
    public void setService(String service) { this.service = service; }
    public String getSeverity() { return severity; }
    public void setSeverity(String severity) { this.severity = severity; }
    public String getMessage() { return message; }
    public void setMessage(String message) { this.message = message; }
    public Map<String, Object> getAttributes() { return attributes; }
    public void setAttributes(Map<String, Object> attributes) { this.attributes = attributes; }
}
