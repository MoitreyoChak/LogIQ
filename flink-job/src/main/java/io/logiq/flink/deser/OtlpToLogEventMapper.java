package io.logiq.flink.deser;

import io.opentelemetry.proto.collector.logs.v1.ExportLogsServiceRequest;
import io.opentelemetry.proto.common.v1.AnyValue;
import io.opentelemetry.proto.common.v1.KeyValue;
import io.opentelemetry.proto.logs.v1.LogRecord;
import io.opentelemetry.proto.logs.v1.ResourceLogs;
import io.opentelemetry.proto.logs.v1.ScopeLogs;
import org.apache.flink.api.common.functions.FlatMapFunction;
import org.apache.flink.util.Collector;

import java.util.HashMap;
import java.util.Map;

public class OtlpToLogEventMapper implements FlatMapFunction<byte[], LogEvent> {
    @Override
    public void flatMap(byte[] bytes, Collector<LogEvent> out) throws Exception {
        if (bytes == null || bytes.length == 0) return;
        ExportLogsServiceRequest request = ExportLogsServiceRequest.parseFrom(bytes);

        for (ResourceLogs resourceLogs : request.getResourceLogsList()) {
            String serviceName = "unknown";
            String tenantId = "1";
            for (KeyValue kv : resourceLogs.getResource().getAttributesList()) {
                if ("service.name".equals(kv.getKey())) {
                    serviceName = getStringValue(kv.getValue());
                } else if ("tenant.id".equals(kv.getKey())) {
                    tenantId = getStringValue(kv.getValue());
                }
            }

            for (ScopeLogs scopeLogs : resourceLogs.getScopeLogsList()) {
                for (LogRecord record : scopeLogs.getLogRecordsList()) {
                    LogEvent event = new LogEvent();
                    event.timestampMs = record.getTimeUnixNano() / 1_000_000;
                    event.service = serviceName;
                    event.tenantId = tenantId;
                    event.severity = record.getSeverityText();
                    if (event.severity == null || event.severity.isEmpty()) {
                        event.severity = record.getSeverityNumber().name();
                    }
                    event.message = getStringValue(record.getBody());

                    if (!record.getTraceId().isEmpty()) {
                        event.traceId = bytesToHex(record.getTraceId().toByteArray());
                    }
                    if (!record.getSpanId().isEmpty()) {
                        event.spanId = bytesToHex(record.getSpanId().toByteArray());
                    }

                    Map<String, String> attrs = new HashMap<>();
                    for (KeyValue kv : record.getAttributesList()) {
                        attrs.put(kv.getKey(), getStringValue(kv.getValue()));
                    }
                    event.attributes = attrs;
                    out.collect(event);
                }
            }
        }
    }

    private String getStringValue(AnyValue value) {
        if (value.hasStringValue()) return value.getStringValue();
        if (value.hasIntValue()) return String.valueOf(value.getIntValue());
        if (value.hasDoubleValue()) return String.valueOf(value.getDoubleValue());
        if (value.hasBoolValue()) return String.valueOf(value.getBoolValue());
        return "";
    }

    private static final char[] HEX_ARRAY = "0123456789abcdef".toCharArray();
    private String bytesToHex(byte[] bytes) {
        char[] hexChars = new char[bytes.length * 2];
        for (int j = 0; j < bytes.length; j++) {
            int v = bytes[j] & 0xFF;
            hexChars[j * 2] = HEX_ARRAY[v >>> 4];
            hexChars[j * 2 + 1] = HEX_ARRAY[v & 0x0F];
        }
        return new String(hexChars);
    }
}
