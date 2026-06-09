package io.logiq.api.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.logiq.api.repo.AlertRule;
import io.logiq.api.repo.AlertRuleRepository;
import io.logiq.api.repo.AlertRepository;
import io.logiq.api.repo.Service;
import io.logiq.api.repo.ServiceRepository;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.transaction.annotation.Transactional;

import java.time.ZonedDateTime;
import java.util.List;

@org.springframework.stereotype.Service
public class AlertRuleService {

    private final AlertRuleRepository alertRuleRepository;
    private final ServiceRepository serviceRepository;
    private final AlertRepository alertRepository;
    private final KafkaTemplate<String, String> kafkaTemplate;
    private final ObjectMapper objectMapper;

    private static final String TOPIC = "rule-updates";

    public AlertRuleService(AlertRuleRepository alertRuleRepository,
                            ServiceRepository serviceRepository,
                            AlertRepository alertRepository,
                            KafkaTemplate<String, String> kafkaTemplate,
                            ObjectMapper objectMapper) {
        this.alertRuleRepository = alertRuleRepository;
        this.serviceRepository = serviceRepository;
        this.alertRepository = alertRepository;
        this.kafkaTemplate = kafkaTemplate;
        this.objectMapper = objectMapper;
    }

    @Transactional
    public AlertRule createRule(Long serviceId, Long tenantId, String name, String metric, String ruleType, String thresholdsJson, Integer windowMinutes, Integer cooldownMinutes) {
        validateThresholds(thresholdsJson);

        Service service = serviceRepository.findById(serviceId)
                .orElseThrow(() -> new IllegalArgumentException("Service not found"));
        if (!service.getTenantId().equals(tenantId)) {
            throw new IllegalArgumentException("Tenant mismatch");
        }

        AlertRule rule = new AlertRule();
        rule.setService(service);
        rule.setTenantId(tenantId);
        rule.setName(name);
        rule.setMetric(metric);
        rule.setRuleType(ruleType);
        rule.setThresholds(thresholdsJson);
        rule.setWindowMinutes(windowMinutes);
        rule.setCooldownMinutes(cooldownMinutes);
        rule.setActive(true);

        AlertRule saved = alertRuleRepository.save(rule);
        publishRuleUpdate(saved);
        return saved;
    }

    @Transactional
    public AlertRule updateRule(Long id, Long tenantId, String thresholdsJson, Boolean active) {
        AlertRule rule = alertRuleRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Rule not found"));
        if (!rule.getTenantId().equals(tenantId)) {
            throw new IllegalArgumentException("Tenant mismatch");
        }
        
        if (thresholdsJson != null) {
            validateThresholds(thresholdsJson);
            rule.setThresholds(thresholdsJson);
        }
        if (active != null) {
            rule.setActive(active);
        }
        rule.setUpdatedAt(ZonedDateTime.now());

        AlertRule saved = alertRuleRepository.save(rule);
        publishRuleUpdate(saved);
        return saved;
    }

    @Transactional
    public void deleteRule(Long id, Long tenantId) {
        AlertRule rule = alertRuleRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Rule not found"));
        if (!rule.getTenantId().equals(tenantId)) {
            throw new IllegalArgumentException("Tenant mismatch");
        }
        alertRepository.deleteAllByRule(rule);
        alertRuleRepository.delete(rule);
        // Publish tombstone to kafka to remove from flink broadcast state
        kafkaTemplate.send(TOPIC, String.valueOf(rule.getId()), "{\"id\":" + rule.getId() + ",\"active\":false}");
    }

    private void validateThresholds(String thresholdsJson) {
        try {
            JsonNode tree = objectMapper.readTree(thresholdsJson);
            if (tree.has("LOW") && tree.has("MED") && tree.has("HIGH")) {
                double low = tree.get("LOW").asDouble();
                double med = tree.get("MED").asDouble();
                double high = tree.get("HIGH").asDouble();
                if (!(low < med && med < high)) {
                    throw new IllegalArgumentException("Thresholds must be strictly increasing: LOW < MED < HIGH");
                }
            } else {
                throw new IllegalArgumentException("Thresholds must contain LOW, MED, and HIGH");
            }
        } catch (IllegalArgumentException e) {
            throw e;
        } catch (Exception e) {
            throw new IllegalArgumentException("Invalid thresholds JSON");
        }
    }

    private void publishRuleUpdate(AlertRule rule) {
        try {
            // Need a flat DTO so we don't serialize the entire Service entity
            RuleDto dto = new RuleDto(rule);
            String json = objectMapper.writeValueAsString(dto);
            kafkaTemplate.send(TOPIC, String.valueOf(rule.getId()), json);
        } catch (Exception e) {
            throw new RuntimeException("Failed to serialize rule", e);
        }
    }

    @EventListener(ApplicationReadyEvent.class)
    @Transactional(readOnly = true)
    public void publishAllActiveRules() {
        List<AlertRule> allRules = alertRuleRepository.findAll();
        for (AlertRule rule : allRules) {
            if (rule.getActive()) {
                publishRuleUpdate(rule);
            } else {
                kafkaTemplate.send(TOPIC, String.valueOf(rule.getId()), "{\"id\":" + rule.getId() + ",\"active\":false}");
            }
        }
    }

    public static class RuleDto {
        public Long id;
        public Long serviceId;
        public String service;
        public Long tenantId;
        public String name;
        public String metric;
        public String ruleType;
        public String thresholds;
        public Integer windowMinutes;
        public Integer cooldownMinutes;
        public Boolean active;

        public RuleDto(AlertRule rule) {
            this.id = rule.getId();
            this.serviceId = rule.getService().getId();
            this.service = rule.getService().getName();
            this.tenantId = rule.getTenantId();
            this.name = rule.getName();
            this.metric = rule.getMetric();
            this.ruleType = rule.getRuleType();
            this.thresholds = rule.getThresholds();
            this.windowMinutes = rule.getWindowMinutes();
            this.cooldownMinutes = rule.getCooldownMinutes();
            this.active = rule.getActive();
        }
    }
}
