package io.logiq.api.service;

import io.logiq.api.dto.AnalyticsQueryDto;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.*;

@Service
public class QueryBuilderService {

    private static final Set<String> ALLOWED_METRICS = Set.of("COUNT", "SUM", "AVG", "MAX", "P95");
    private static final Set<String> ALLOWED_FIELDS = Set.of("id", "service", "severity", "trace_id", "latency_ms", "error_count", "*");
    private static final Set<String> ALLOWED_INTERVALS = Set.of("30 SECOND", "1 MINUTE", "5 MINUTE", "1 HOUR", "1 DAY");

    private final String clickhouseUrl;

    public QueryBuilderService(@Value("${spring.clickhouse.url:jdbc:ch://localhost:8123/default}") String clickhouseUrl) {
        this.clickhouseUrl = clickhouseUrl;
    }

    public List<Map<String, Object>> executeQuery(long tenantId, AnalyticsQueryDto query) throws SQLException {
        validateRequest(query);

        StringBuilder sql = new StringBuilder("SELECT ");
        
        // Time bucket
        if (query.getInterval() != null && !query.getInterval().isEmpty()) {
            sql.append("toUnixTimestamp(toStartOfInterval(timestamp, INTERVAL ").append(query.getInterval()).append(")) * 1000 AS ts_ms, ");
        }

        // Group by fields selection
        if (query.getGroupBy() != null && !query.getGroupBy().isEmpty()) {
            for (String gb : query.getGroupBy()) {
                sql.append(gb).append(", ");
            }
        }

        // Aggregation function
        String aggFunc = buildAggFunction(query.getMetric(), query.getField());
        sql.append(aggFunc).append(" AS val FROM telemetry WHERE tenant_id = ? ");

        // Time filters
        if (query.getStartMs() != null) {
            sql.append("AND timestamp >= toDateTime(? / 1000) ");
        }
        if (query.getEndMs() != null) {
            sql.append("AND timestamp <= toDateTime(? / 1000) ");
        }

        // Custom filters
        List<String> filterValues = new ArrayList<>();
        if (query.getFilters() != null) {
            for (Map.Entry<String, String> filter : query.getFilters().entrySet()) {
                sql.append("AND ").append(filter.getKey()).append(" = ? ");
                filterValues.add(filter.getValue());
            }
        }

        // GROUP BY clause
        List<String> groupBys = new ArrayList<>();
        if (query.getInterval() != null && !query.getInterval().isEmpty()) {
            groupBys.add("ts_ms");
        }
        if (query.getGroupBy() != null) {
            groupBys.addAll(query.getGroupBy());
        }
        
        if (!groupBys.isEmpty()) {
            sql.append("GROUP BY ").append(String.join(", ", groupBys)).append(" ");
        }
        
        if (query.getInterval() != null && !query.getInterval().isEmpty()) {
            sql.append("ORDER BY ts_ms ASC ");
        } else {
            sql.append("ORDER BY val DESC ");
        }
        
        sql.append("LIMIT 10000");

        return executeClickHouseSql(sql.toString(), tenantId, query, filterValues);
    }

    private String buildAggFunction(String metric, String field) {
        if ("P95".equals(metric)) {
            return "quantile(0.95)(" + field + ")";
        } else if ("COUNT".equals(metric) && "*".equals(field)) {
            return "COUNT(*)";
        } else {
            return metric + "(" + field + ")";
        }
    }

    private void validateRequest(AnalyticsQueryDto query) {
        if (!ALLOWED_METRICS.contains(query.getMetric().toUpperCase())) {
            throw new IllegalArgumentException("Invalid metric: " + query.getMetric());
        }
        if (!ALLOWED_FIELDS.contains(query.getField().toLowerCase())) {
            throw new IllegalArgumentException("Invalid field: " + query.getField());
        }
        if (query.getInterval() != null && !query.getInterval().isEmpty() && !ALLOWED_INTERVALS.contains(query.getInterval().toUpperCase())) {
            throw new IllegalArgumentException("Invalid interval: " + query.getInterval());
        }
        if (query.getGroupBy() != null) {
            for (String gb : query.getGroupBy()) {
                if (!ALLOWED_FIELDS.contains(gb.toLowerCase())) {
                    throw new IllegalArgumentException("Invalid group_by field: " + gb);
                }
            }
        }
        if (query.getFilters() != null) {
            for (String f : query.getFilters().keySet()) {
                if (!ALLOWED_FIELDS.contains(f.toLowerCase())) {
                    throw new IllegalArgumentException("Invalid filter field: " + f);
                }
            }
        }
    }

    private List<Map<String, Object>> executeClickHouseSql(String sql, long tenantId, AnalyticsQueryDto query, List<String> filterValues) throws SQLException {
        List<Map<String, Object>> results = new ArrayList<>();
        Properties properties = new Properties();

        try (Connection conn = DriverManager.getConnection(clickhouseUrl, properties);
             PreparedStatement stmt = conn.prepareStatement(sql)) {
             
            int paramIndex = 1;
            stmt.setLong(paramIndex++, tenantId);
            
            if (query.getStartMs() != null) {
                stmt.setLong(paramIndex++, query.getStartMs());
            }
            if (query.getEndMs() != null) {
                stmt.setLong(paramIndex++, query.getEndMs());
            }
            
            for (String fv : filterValues) {
                stmt.setString(paramIndex++, fv);
            }

            try (ResultSet rs = stmt.executeQuery()) {
                var meta = rs.getMetaData();
                int colCount = meta.getColumnCount();
                
                while (rs.next()) {
                    Map<String, Object> row = new HashMap<>();
                    for (int i = 1; i <= colCount; i++) {
                        row.put(meta.getColumnLabel(i), rs.getObject(i));
                    }
                    results.add(row);
                }
            }
        }
        return results;
    }
}
