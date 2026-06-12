package io.logiq.api.dto;

public class MetricPoint {
    private long timestampMs;
    private double value;

    public MetricPoint() {}

    public MetricPoint(long timestampMs, double value) {
        this.timestampMs = timestampMs;
        this.value = value;
    }

    public long getTimestampMs() { return timestampMs; }
    public void setTimestampMs(long timestampMs) { this.timestampMs = timestampMs; }
    public double getValue() { return value; }
    public void setValue(double value) { this.value = value; }
}
