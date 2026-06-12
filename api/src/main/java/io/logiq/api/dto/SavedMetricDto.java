package io.logiq.api.dto;

import java.time.ZonedDateTime;
import java.util.List;
import java.util.Map;

public class SavedMetricDto {
    private Long id;
    private String name;
    private String metric;
    private String field;
    private List<String> groupBy;
    private Map<String, String> timeRange;
    private Map<String, String> filters;
    private ZonedDateTime createdAt;

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getMetric() { return metric; }
    public void setMetric(String metric) { this.metric = metric; }
    public String getField() { return field; }
    public void setField(String field) { this.field = field; }
    public List<String> getGroupBy() { return groupBy; }
    public void setGroupBy(List<String> groupBy) { this.groupBy = groupBy; }
    public Map<String, String> getTimeRange() { return timeRange; }
    public void setTimeRange(Map<String, String> timeRange) { this.timeRange = timeRange; }
    public Map<String, String> getFilters() { return filters; }
    public void setFilters(Map<String, String> filters) { this.filters = filters; }
    public ZonedDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(ZonedDateTime createdAt) { this.createdAt = createdAt; }
}
