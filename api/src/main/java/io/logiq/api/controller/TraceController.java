package io.logiq.api.controller;

import io.logiq.api.dto.TraceSpan;
import io.logiq.api.service.ClickHouseService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.sql.SQLException;
import java.util.List;

@RestController
@RequestMapping("/api/v1/traces")
public class TraceController {

    private final ClickHouseService clickHouseService;

    public TraceController(ClickHouseService clickHouseService) {
        this.clickHouseService = clickHouseService;
    }

    @GetMapping("/{traceId}")
    public ResponseEntity<List<TraceSpan>> getTrace(@PathVariable String traceId) {
        // hardcoding tenantId to 1 for MVP as per spec
        long tenantId = 1L;
        try {
            List<TraceSpan> spans = clickHouseService.getTraceSpans(tenantId, traceId);
            return ResponseEntity.ok(spans);
        } catch (SQLException e) {
            return ResponseEntity.internalServerError().build();
        }
    }
}
