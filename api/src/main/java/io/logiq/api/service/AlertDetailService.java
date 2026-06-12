package io.logiq.api.service;

import io.logiq.api.dto.AlertDetailResponse;
import io.logiq.api.dto.LogSearchResponse;
import io.logiq.api.dto.MetricPoint;
import io.logiq.api.repo.Alert;
import io.logiq.api.repo.AlertRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.util.Collections;
import java.util.List;
import java.util.concurrent.*;

@Service
public class AlertDetailService {

    private static final Logger log = LoggerFactory.getLogger(AlertDetailService.class);
    private final AlertRepository alertRepository;
    private final ClickHouseService clickHouseService;
    private final ElasticsearchService elasticsearchService;
    private final ExecutorService ioExecutor;

    public AlertDetailService(AlertRepository alertRepository,
                              ClickHouseService clickHouseService,
                              ElasticsearchService elasticsearchService) {
        this.alertRepository = alertRepository;
        this.clickHouseService = clickHouseService;
        this.elasticsearchService = elasticsearchService;
        this.ioExecutor = Executors.newFixedThreadPool(50);
    }

    public AlertDetailResponse getAlertDetail(long tenantId, long alertId) {
        Alert alert = alertRepository.findById(alertId)
                .filter(a -> a.getTenantId().equals(tenantId))
                .orElseThrow(() -> new IllegalArgumentException("Alert not found"));

        long alertTime = alert.getCreatedAt();
        long startMs = alertTime - 5 * 60 * 1000; // 5 mins before
        long endMs = alertTime + 5 * 60 * 1000;   // 5 mins after

        CompletableFuture<List<MetricPoint>> metricsFuture = CompletableFuture.supplyAsync(() -> {
            try {
                String metric = alert.getRule() != null ? alert.getRule().getMetric() : "error_count";
                return clickHouseService.getMetricSeries(tenantId, alert.getService(), metric, startMs, endMs);
            } catch (Exception e) {
                log.error("Failed to fetch ClickHouse metrics", e);
                return Collections.<MetricPoint>emptyList();
            }
        }, ioExecutor);

        CompletableFuture<List<LogSearchResponse>> logsFuture = CompletableFuture.supplyAsync(() -> {
            try {
                return elasticsearchService.getRecentErrors(tenantId, alert.getService(), alertTime);
            } catch (Exception e) {
                log.error("Failed to fetch ES logs", e);
                return Collections.<LogSearchResponse>emptyList();
            }
        }, ioExecutor);

        try {
            CompletableFuture.allOf(metricsFuture, logsFuture).get(2, TimeUnit.SECONDS);
        } catch (Exception e) {
            log.warn("Fan-out timed out or failed", e);
        }

        List<MetricPoint> metrics = metricsFuture.isDone() && !metricsFuture.isCompletedExceptionally() 
                ? metricsFuture.join() : Collections.emptyList();
        List<LogSearchResponse> logs = logsFuture.isDone() && !logsFuture.isCompletedExceptionally() 
                ? logsFuture.join() : Collections.emptyList();

        return new AlertDetailResponse(alert, metrics, logs);
    }
}
