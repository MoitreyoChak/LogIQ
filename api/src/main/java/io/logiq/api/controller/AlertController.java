package io.logiq.api.controller;

import io.logiq.api.repo.Alert;
import io.logiq.api.repo.AlertRepository;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1/alerts")
public class AlertController {

    private final AlertRepository alertRepository;

    public AlertController(AlertRepository alertRepository) {
        this.alertRepository = alertRepository;
    }

    private Long getTenantId() {
        return 1L;
    }

    @GetMapping
    public List<Alert> listAlerts() {
        return alertRepository.findAll().stream()
                .filter(a -> a.getTenantId().equals(getTenantId()))
                // Sort by createdAt descending
                .sorted((a1, a2) -> Long.compare(a2.getCreatedAt(), a1.getCreatedAt()))
                .toList();
    }
}
