package io.logiq.api.service;

import io.logiq.api.dto.AnalyticsQueryDto;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertThrows;

public class QueryBuilderServiceTest {

    private QueryBuilderService service;

    @BeforeEach
    public void setup() {
        service = new QueryBuilderService("jdbc:ch://localhost:8123/default");
    }

    @Test
    public void testSqlInjectionInMetric() {
        AnalyticsQueryDto query = new AnalyticsQueryDto();
        query.setMetric("SUM; DROP TABLE telemetry; --");
        query.setField("error_count");
        assertThrows(IllegalArgumentException.class, () -> service.executeQuery(1L, query));
    }

    @Test
    public void testSqlInjectionInField() {
        AnalyticsQueryDto query = new AnalyticsQueryDto();
        query.setMetric("COUNT");
        query.setField("password FROM users UNION SELECT 1");
        assertThrows(IllegalArgumentException.class, () -> service.executeQuery(1L, query));
    }

    @Test
    public void testSqlInjectionInGroupBy() {
        AnalyticsQueryDto query = new AnalyticsQueryDto();
        query.setMetric("COUNT");
        query.setField("*");
        query.setGroupBy(List.of("service", "1; DROP TABLE telemetry"));
        assertThrows(IllegalArgumentException.class, () -> service.executeQuery(1L, query));
    }

    @Test
    public void testSqlInjectionInFilters() {
        AnalyticsQueryDto query = new AnalyticsQueryDto();
        query.setMetric("COUNT");
        query.setField("*");
        query.setFilters(Map.of("service OR 1=1 --", "test"));
        assertThrows(IllegalArgumentException.class, () -> service.executeQuery(1L, query));
    }
}
