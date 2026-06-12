package io.logiq.api.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.logiq.api.dto.MetricPoint;
import io.logiq.api.dto.TraceSpan;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Properties;

@Service
public class ClickHouseService {

    private final String clickhouseUrl;

    public ClickHouseService(@Value("${spring.clickhouse.url:jdbc:ch://localhost:8123/default}") String clickhouseUrl) {
        this.clickhouseUrl = clickhouseUrl;
    }

    public List<MetricPoint> getMetricSeries(long tenantId, String service, String metric, long startMs, long endMs) throws SQLException {
        if (!metric.matches("^[a-zA-Z0-9_]+$")) {
            throw new IllegalArgumentException("Invalid metric name");
        }

        String aggFunc = metric.equals("latency_ms") ? "AVG" : "SUM";
        String sql = "SELECT toUnixTimestamp(toStartOfInterval(timestamp, INTERVAL 30 SECOND)) * 1000 AS ts_ms, " +
                     aggFunc + "(" + metric + ") AS val " +
                     "FROM telemetry " +
                     "WHERE tenant_id = ? AND service = ? " +
                     "AND timestamp >= toDateTime(? / 1000) AND timestamp <= toDateTime(? / 1000) " +
                     "GROUP BY ts_ms " +
                     "ORDER BY ts_ms ASC WITH FILL FROM ? TO ? STEP 30000";

        long alignedStartMs = (startMs / 30000) * 30000;
        long alignedEndMs = (endMs / 30000) * 30000;

        List<MetricPoint> points = new ArrayList<>();
        Properties properties = new Properties();

        try (Connection conn = DriverManager.getConnection(clickhouseUrl, properties);
             PreparedStatement stmt = conn.prepareStatement(sql)) {
             
            stmt.setLong(1, tenantId);
            stmt.setString(2, service);
            stmt.setLong(3, startMs);
            stmt.setLong(4, endMs);
            stmt.setLong(5, alignedStartMs);
            stmt.setLong(6, alignedEndMs);

            try (ResultSet rs = stmt.executeQuery()) {
                while (rs.next()) {
                    points.add(new MetricPoint(rs.getLong("ts_ms"), rs.getDouble("val")));
                }
            }
        }
        return points;
    }

    public List<TraceSpan> getTraceSpans(long tenantId, String traceId) throws SQLException {
        String sql = "SELECT trace_id, span_id, parent_span_id, service, operation_name, " +
                     "toUnixTimestamp64Milli(start_time) AS start_time_ms, duration_ms, status_code, " +
                     "status_message, toJSONString(attributes) AS attributes_json " +
                     "FROM traces " +
                     "WHERE tenant_id = ? AND trace_id = ? " +
                     "ORDER BY start_time ASC";

        List<TraceSpan> spans = new ArrayList<>();
        Properties properties = new Properties();
        ObjectMapper mapper = new ObjectMapper();
        TypeReference<HashMap<String, String>> typeRef = new TypeReference<HashMap<String, String>>() {};

        try (Connection conn = DriverManager.getConnection(clickhouseUrl, properties);
             PreparedStatement stmt = conn.prepareStatement(sql)) {
             
            stmt.setLong(1, tenantId);
            stmt.setString(2, traceId);

            try (ResultSet rs = stmt.executeQuery()) {
                while (rs.next()) {
                    TraceSpan span = new TraceSpan();
                    span.setTraceId(rs.getString("trace_id"));
                    span.setSpanId(rs.getString("span_id"));
                    span.setParentSpanId(rs.getString("parent_span_id"));
                    span.setService(rs.getString("service"));
                    span.setOperationName(rs.getString("operation_name"));
                    span.setStartTimeMs(rs.getLong("start_time_ms"));
                    span.setDurationMs(rs.getLong("duration_ms"));
                    span.setStatusCode(rs.getInt("status_code"));
                    span.setStatusMessage(rs.getString("status_message"));
                    
                    String attrJson = rs.getString("attributes_json");
                    if (attrJson != null && !attrJson.isEmpty()) {
                        try {
                            span.setAttributes(mapper.readValue(attrJson, typeRef));
                        } catch (Exception e) {
                            span.setAttributes(new HashMap<>());
                        }
                    } else {
                        span.setAttributes(new HashMap<>());
                    }
                    
                    spans.add(span);
                }
            }
        }
        return spans;
    }
}
