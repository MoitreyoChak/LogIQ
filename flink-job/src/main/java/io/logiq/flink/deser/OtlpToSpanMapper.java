package io.logiq.flink.deser;

import io.opentelemetry.proto.collector.trace.v1.ExportTraceServiceRequest;
import io.opentelemetry.proto.common.v1.AnyValue;
import io.opentelemetry.proto.common.v1.KeyValue;
import io.opentelemetry.proto.trace.v1.ResourceSpans;
import io.opentelemetry.proto.trace.v1.ScopeSpans;
import io.opentelemetry.proto.trace.v1.Span;
import org.apache.flink.api.common.functions.FlatMapFunction;
import org.apache.flink.util.Collector;

import java.util.HashMap;
import java.util.Map;

public class OtlpToSpanMapper implements FlatMapFunction<byte[], SpanEvent> {
    
    private static final char[] HEX_ARRAY = "0123456789abcdef".toCharArray();

    public static String bytesToHex(byte[] bytes) {
        if (bytes == null) return "";
        char[] hexChars = new char[bytes.length * 2];
        for (int j = 0; j < bytes.length; j++) {
            int v = bytes[j] & 0xFF;
            hexChars[j * 2] = HEX_ARRAY[v >>> 4];
            hexChars[j * 2 + 1] = HEX_ARRAY[v & 0x0F];
        }
        return new String(hexChars);
    }

    @Override
    public void flatMap(byte[] bytes, Collector<SpanEvent> out) throws Exception {
        if (bytes == null || bytes.length == 0) return;
        ExportTraceServiceRequest request = ExportTraceServiceRequest.parseFrom(bytes);

        for (ResourceSpans resourceSpans : request.getResourceSpansList()) {
            String serviceName = "unknown";
            String tenantIdStr = "1";
            for (KeyValue kv : resourceSpans.getResource().getAttributesList()) {
                if ("service.name".equals(kv.getKey())) {
                    serviceName = getStringValue(kv.getValue());
                } else if ("tenant.id".equals(kv.getKey())) {
                    tenantIdStr = getStringValue(kv.getValue());
                }
            }

            long tenantId = 0;
            try {
                tenantId = Long.parseLong(tenantIdStr);
            } catch (NumberFormatException ignored) {}

            for (ScopeSpans scopeSpans : resourceSpans.getScopeSpansList()) {
                for (Span span : scopeSpans.getSpansList()) {
                    SpanEvent event = new SpanEvent();
                    event.traceId = bytesToHex(span.getTraceId().toByteArray());
                    event.spanId = bytesToHex(span.getSpanId().toByteArray());
                    event.parentSpanId = span.getParentSpanId().isEmpty() ? null : bytesToHex(span.getParentSpanId().toByteArray());
                    
                    event.tenantId = tenantId;
                    event.service = serviceName;
                    event.operationName = span.getName();
                    event.startTimeMs = span.getStartTimeUnixNano() / 1_000_000;
                    event.durationMs = (span.getEndTimeUnixNano() - span.getStartTimeUnixNano()) / 1_000_000;
                    
                    event.statusCode = 0;
                    event.statusMessage = span.getStatus().getMessage();
                    
                    Map<String, String> attrs = new HashMap<>();
                    for (KeyValue kv : span.getAttributesList()) {
                        String key = kv.getKey();
                        String val = getStringValue(kv.getValue());
                        attrs.put(key, val);
                        
                        if ("http.response.status_code".equals(key)) {
                            try {
                                event.statusCode = Integer.parseInt(val);
                            } catch (NumberFormatException ignored) {}
                        }
                    }
                    event.attributes = attrs;
                    
                    // Fallback to OTLP status if http status code not present
                    if (event.statusCode == 0) {
                        event.statusCode = span.getStatus().getCodeValue() == 2 /* ERROR */ ? 500 : 200;
                    }
                    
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
}
