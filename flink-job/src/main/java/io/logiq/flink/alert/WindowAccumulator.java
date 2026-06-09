package io.logiq.flink.alert;

import java.io.Serializable;

public class WindowAccumulator implements Serializable {
    public long windowStartMs;
    public long windowEndMs;
    public long errorCount;
    public long totalCount;

    public WindowAccumulator() {
    }

    public WindowAccumulator(long windowStartMs, long windowEndMs) {
        this.windowStartMs = windowStartMs;
        this.windowEndMs = windowEndMs;
        this.errorCount = 0;
        this.totalCount = 0;
    }

    public void add(String severity) {
        this.totalCount++;
        if ("ERROR".equalsIgnoreCase(severity) || "FATAL".equalsIgnoreCase(severity) || "SEVERITY_NUMBER_ERROR".equalsIgnoreCase(severity) || "SEVERITY_NUMBER_FATAL".equalsIgnoreCase(severity)) {
            this.errorCount++;
        }
    }

    public double getErrorRate() {
        if (totalCount == 0) return 0.0;
        return (double) errorCount / totalCount;
    }
}
