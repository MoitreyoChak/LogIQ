package io.logiq.api.controller;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.logiq.api.dto.AnalyticsQueryDto;
import io.logiq.api.dto.SavedMetricDto;
import io.logiq.api.repo.SavedMetric;
import io.logiq.api.repo.SavedMetricRepository;
import io.logiq.api.repo.User;
import io.logiq.api.repo.UserRepository;
import io.logiq.api.service.QueryBuilderService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.sql.SQLException;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/v1/analytics")
public class AnalyticsController {

    private final QueryBuilderService queryBuilderService;
    private final SavedMetricRepository savedMetricRepository;
    private final UserRepository userRepository;
    private final ObjectMapper objectMapper;

    // Hardcode tenant_id and user_id for MVP
    private final Long TENANT_ID = 1L;
    private final Long USER_ID = 1L;

    public AnalyticsController(QueryBuilderService queryBuilderService, SavedMetricRepository savedMetricRepository, UserRepository userRepository, ObjectMapper objectMapper) {
        this.queryBuilderService = queryBuilderService;
        this.savedMetricRepository = savedMetricRepository;
        this.userRepository = userRepository;
        this.objectMapper = objectMapper;
    }

    @PostMapping("/query")
    public ResponseEntity<List<Map<String, Object>>> executeQuery(@RequestBody AnalyticsQueryDto query) {
        try {
            return ResponseEntity.ok(queryBuilderService.executeQuery(TENANT_ID, query));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().build();
        } catch (SQLException e) {
            return ResponseEntity.internalServerError().build();
        }
    }

    @GetMapping("/metrics")
    public ResponseEntity<List<SavedMetricDto>> getSavedMetrics() {
        List<SavedMetric> metrics = savedMetricRepository.findAll();
        List<SavedMetricDto> dtos = metrics.stream().map(this::toDto).collect(Collectors.toList());
        return ResponseEntity.ok(dtos);
    }

    @PostMapping("/metrics")
    public ResponseEntity<SavedMetricDto> saveMetric(@RequestBody SavedMetricDto dto) {
        User user = userRepository.findById(USER_ID).orElseThrow();
        SavedMetric metric = new SavedMetric();
        metric.setUser(user);
        metric.setTenantId(TENANT_ID);
        metric.setName(dto.getName());
        metric.setMetric(dto.getMetric());
        metric.setField(dto.getField());
        
        try {
            metric.setGroupBy(objectMapper.writeValueAsString(dto.getGroupBy()));
            metric.setTimeRange(objectMapper.writeValueAsString(dto.getTimeRange()));
            metric.setFilters(objectMapper.writeValueAsString(dto.getFilters()));
        } catch (JsonProcessingException e) {
            return ResponseEntity.badRequest().build();
        }
        
        SavedMetric saved = savedMetricRepository.save(metric);
        return ResponseEntity.ok(toDto(saved));
    }

    @DeleteMapping("/metrics/{id}")
    public ResponseEntity<Void> deleteMetric(@PathVariable Long id) {
        savedMetricRepository.deleteById(id);
        return ResponseEntity.ok().build();
    }

    private SavedMetricDto toDto(SavedMetric metric) {
        SavedMetricDto dto = new SavedMetricDto();
        dto.setId(metric.getId());
        dto.setName(metric.getName());
        dto.setMetric(metric.getMetric());
        dto.setField(metric.getField());
        dto.setCreatedAt(metric.getCreatedAt());
        
        try {
            if (metric.getGroupBy() != null) {
                dto.setGroupBy(objectMapper.readValue(metric.getGroupBy(), new TypeReference<List<String>>() {}));
            }
            if (metric.getTimeRange() != null) {
                dto.setTimeRange(objectMapper.readValue(metric.getTimeRange(), new TypeReference<Map<String, String>>() {}));
            }
            if (metric.getFilters() != null) {
                dto.setFilters(objectMapper.readValue(metric.getFilters(), new TypeReference<Map<String, String>>() {}));
            }
        } catch (JsonProcessingException e) {
            // log error
        }
        return dto;
    }
}
