package io.logiq.api.controller;

import com.fasterxml.jackson.databind.JsonNode;
import io.logiq.api.repo.AlertRule;
import io.logiq.api.repo.AlertRuleRepository;
import io.logiq.api.service.AlertRuleService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/rules")
public class AlertRuleController {

    private final AlertRuleService alertRuleService;
    private final AlertRuleRepository alertRuleRepository;

    public AlertRuleController(AlertRuleService alertRuleService, AlertRuleRepository alertRuleRepository) {
        this.alertRuleService = alertRuleService;
        this.alertRuleRepository = alertRuleRepository;
    }

    // For MVP, mock the authenticated user's tenant ID
    private Long getTenantId() {
        return 1L;
    }

    @GetMapping
    public List<AlertRule> listRules() {
        return alertRuleRepository.findAll().stream()
                .filter(r -> r.getTenantId().equals(getTenantId()))
                .toList();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public AlertRule createRule(@RequestBody CreateRuleRequest req) {
        String thresholdsStr = req.thresholds != null ? req.thresholds.toString() : null;
        return alertRuleService.createRule(
                req.serviceId,
                getTenantId(),
                req.name,
                req.metric,
                req.ruleType,
                thresholdsStr,
                req.windowMinutes,
                req.cooldownMinutes
        );
    }

    @PutMapping("/{id}")
    public AlertRule updateRule(@PathVariable Long id, @RequestBody UpdateRuleRequest req) {
        String thresholdsStr = req.thresholds != null ? req.thresholds.toString() : null;
        return alertRuleService.updateRule(id, getTenantId(), thresholdsStr, req.active);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteRule(@PathVariable Long id) {
        alertRuleService.deleteRule(id, getTenantId());
    }

    public static class CreateRuleRequest {
        public Long serviceId;
        public String name;
        public String metric;
        public String ruleType;
        public JsonNode thresholds;
        public Integer windowMinutes;
        public Integer cooldownMinutes;
    }

    public static class UpdateRuleRequest {
        public JsonNode thresholds;
        public Boolean active;
    }
}
