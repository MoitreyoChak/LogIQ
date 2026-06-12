package io.logiq.api.dto;

import java.util.List;
import java.util.Map;

public class AnalyticsQueryDto {
    private String metric; // COUNT, SUM, AVG, MAX, P95
    private String field;  // e.g. latency_ms, error_count
    private List<String> groupBy; // e.g. ["service", "severity"]
    private Map<String, String> filters; // e.g. {"service": "payment-api"}
    private Long startMs; 
    private Long endMs; 
    private String interval; // e.g. "1 HOUR"

    public String getMetric() { return metric; }
    public void setMetric(String metric) { this.metric = metric; }
    public String getField() { return field; }
    public void setField(String field) { this.field = field; }
    public List<String> getGroupBy() { return groupBy; }
    public void setGroupBy(List<String> groupBy) { this.groupBy = groupBy; }
    public Map<String, String> getFilters() { return filters; }
    public void setFilters(Map<String, String> filters) { this.filters = filters; }
    public Long getStartMs() { return startMs; }
    public void setStartMs(Long startMs) { this.startMs = startMs; }
    public Long getEndMs() { return endMs; }
    public void setEndMs(Long endMs) { this.endMs = endMs; }
    public String getInterval() { return interval; }
    public void setInterval(String interval) { this.interval = interval; }
}
