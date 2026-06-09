package io.logiq.api.controller;

import io.logiq.api.dto.LogSearchRequest;
import io.logiq.api.dto.LogSearchResponse;
import io.logiq.api.service.ElasticsearchService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.io.IOException;
import java.util.List;

@RestController
@RequestMapping("/api/v1/logs")
@CrossOrigin(origins = "*") // For MVP frontend
public class LogController {

    private final ElasticsearchService elasticsearchService;

    public LogController(ElasticsearchService elasticsearchService) {
        this.elasticsearchService = elasticsearchService;
    }

    @PostMapping("/search")
    public ResponseEntity<List<LogSearchResponse>> searchLogs(
            @RequestHeader(value = "X-Tenant-Id", defaultValue = "1") long tenantId,
            @RequestBody LogSearchRequest request) {
        try {
            List<LogSearchResponse> responses = elasticsearchService.searchLogs(tenantId, request);
            return ResponseEntity.ok(responses);
        } catch (Throwable e) {
            e.printStackTrace();
            return ResponseEntity.internalServerError().build();
        }
    }
}
