package io.logiq.api.dto;

public class LogSearchRequest {
    private String service;
    private String keyword;
    private String severity;
    private Long startTimeMs;
    private Long endTimeMs;
    private int size = 100;

    public String getService() { return service; }
    public void setService(String service) { this.service = service; }
    public String getKeyword() { return keyword; }
    public void setKeyword(String keyword) { this.keyword = keyword; }
    public String getSeverity() { return severity; }
    public void setSeverity(String severity) { this.severity = severity; }
    public Long getStartTimeMs() { return startTimeMs; }
    public void setStartTimeMs(Long startTimeMs) { this.startTimeMs = startTimeMs; }
    public Long getEndTimeMs() { return endTimeMs; }
    public void setEndTimeMs(Long endTimeMs) { this.endTimeMs = endTimeMs; }
    public int getSize() { return size; }
    public void setSize(int size) { this.size = size; }
}
