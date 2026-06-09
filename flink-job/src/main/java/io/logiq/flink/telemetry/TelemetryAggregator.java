package io.logiq.flink.telemetry;

import io.logiq.flink.deser.LogEvent;
import org.apache.flink.api.common.functions.AggregateFunction;

public class TelemetryAggregator implements AggregateFunction<LogEvent, TelemetryEvent, TelemetryEvent> {

    @Override
    public TelemetryEvent createAccumulator() {
        return new TelemetryEvent();
    }

    @Override
    public TelemetryEvent add(LogEvent logEvent, TelemetryEvent accumulator) {
        if (accumulator.tenantId == 0 && logEvent.tenantId != null) {
            try {
                accumulator.tenantId = Long.parseLong(logEvent.tenantId);
            } catch (NumberFormatException e) {
                accumulator.tenantId = 0;
            }
        }
        if (accumulator.service == null) {
            accumulator.service = logEvent.service;
        }
        
        accumulator.requestCount++;
        
        if ("ERROR".equalsIgnoreCase(logEvent.severity) || "FATAL".equalsIgnoreCase(logEvent.severity)) {
            accumulator.errorCount++;
        }

        // Try to extract latency and status code if available
        if (logEvent.attributes != null) {
            String latencyStr = logEvent.attributes.get("http.response.latency_ms");
            if (latencyStr != null) {
                try {
                    int latency = Integer.parseInt(latencyStr);
                    // Simple average or max? Let's keep a running sum for average
                    accumulator.latencyMs += latency;
                } catch (NumberFormatException ignored) {}
            }
            
            String statusCodeStr = logEvent.attributes.get("http.response.status_code");
            if (statusCodeStr != null && accumulator.statusCode == 0) {
                try {
                    accumulator.statusCode = Integer.parseInt(statusCodeStr);
                } catch (NumberFormatException ignored) {}
            }
        }

        return accumulator;
    }

    @Override
    public TelemetryEvent getResult(TelemetryEvent accumulator) {
        if (accumulator.requestCount > 0) {
            // compute average latency
            accumulator.latencyMs = accumulator.latencyMs / accumulator.requestCount;
        }
        return accumulator;
    }

    @Override
    public TelemetryEvent merge(TelemetryEvent a, TelemetryEvent b) {
        a.requestCount += b.requestCount;
        a.errorCount += b.errorCount;
        a.latencyMs += b.latencyMs; // Needs correct weighting if we want exact average
        if (a.statusCode == 0) {
            a.statusCode = b.statusCode;
        }
        return a;
    }
}
