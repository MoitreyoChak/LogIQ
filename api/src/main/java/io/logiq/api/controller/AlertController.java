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
    private final io.logiq.api.service.AlertDetailService alertDetailService;

    public AlertController(AlertRepository alertRepository, io.logiq.api.service.AlertDetailService alertDetailService) {
        this.alertRepository = alertRepository;
        this.alertDetailService = alertDetailService;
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

    @org.springframework.web.bind.annotation.GetMapping("/{id}")
    public io.logiq.api.dto.AlertDetailResponse getAlert(@org.springframework.web.bind.annotation.PathVariable Long id) {
        return alertDetailService.getAlertDetail(getTenantId(), id);
    }

    @org.springframework.web.bind.annotation.PutMapping("/{id}/status")
    public Alert updateStatus(@org.springframework.web.bind.annotation.PathVariable Long id, 
                              @org.springframework.web.bind.annotation.RequestBody java.util.Map<String, String> body) {
        Alert alert = alertRepository.findById(id)
                .filter(a -> a.getTenantId().equals(getTenantId()))
                .orElseThrow(() -> new IllegalArgumentException("Alert not found"));
        if (body.containsKey("status")) {
            alert.setStatus(body.get("status"));
            return alertRepository.save(alert);
        }
        return alert;
    }
}
