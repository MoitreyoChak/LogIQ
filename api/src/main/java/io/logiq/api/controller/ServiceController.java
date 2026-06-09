package io.logiq.api.controller;

import io.logiq.api.repo.ApiKey;
import io.logiq.api.repo.ApiKeyRepository;
import io.logiq.api.repo.Service;
import io.logiq.api.repo.ServiceRepository;
import io.logiq.api.repo.User;
import io.logiq.api.repo.UserRepository;
import io.logiq.api.repo.AlertRule;
import io.logiq.api.repo.AlertRuleRepository;
import io.logiq.api.service.AlertRuleService;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.ZonedDateTime;
import java.time.temporal.ChronoUnit;
import java.util.Base64;
import java.util.List;

@RestController
@RequestMapping("/api/v1/services")
public class ServiceController {

    private final ServiceRepository serviceRepository;
    private final ApiKeyRepository apiKeyRepository;
    private final UserRepository userRepository;
    private final AlertRuleRepository alertRuleRepository;
    private final AlertRuleService alertRuleService;
    private final SecureRandom secureRandom = new SecureRandom();

    public ServiceController(ServiceRepository serviceRepository, ApiKeyRepository apiKeyRepository, UserRepository userRepository, AlertRuleRepository alertRuleRepository, AlertRuleService alertRuleService) {
        this.serviceRepository = serviceRepository;
        this.apiKeyRepository = apiKeyRepository;
        this.userRepository = userRepository;
        this.alertRuleRepository = alertRuleRepository;
        this.alertRuleService = alertRuleService;
    }

    private Long getTenantId() {
        return 1L;
    }

    private User getMockUser() {
        // Find or create mock user for MVP
        List<User> users = userRepository.findAll();
        if (users.isEmpty()) {
            User u = new User();
            u.setEmail("admin@logiq.io");
            u.setName("Admin User");
            u.setTenantId(1L);
            return userRepository.save(u);
        }
        return users.get(0);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public RegisterServiceResponse registerService(@RequestBody RegisterServiceRequest req) {
        User user = getMockUser();

        Service service = new Service();
        service.setOwner(user);
        service.setTenantId(getTenantId());
        service.setName(req.name);
        service.setDescription(req.description);
        service = serviceRepository.save(service);

        byte[] keyBytes = new byte[32];
        secureRandom.nextBytes(keyBytes);
        String plaintextKey = Base64.getUrlEncoder().withoutPadding().encodeToString(keyBytes);

        ApiKey apiKey = new ApiKey();
        apiKey.setService(service);
        apiKey.setTenantId(getTenantId());
        apiKey.setKeyHash(hashKey(plaintextKey));
        apiKeyRepository.save(apiKey);

        return new RegisterServiceResponse(service.getId(), service.getName(), plaintextKey);
    }

    @GetMapping
    @Transactional(readOnly = true)
    public List<ServiceHealthDto> listServices() {
        return serviceRepository.findAll().stream()
                .filter(s -> s.getTenantId().equals(getTenantId()))
                .map(s -> {
                    String health = "NO_DATA";
                    if (s.getLastSignalReceivedAt() != null) {
                        long minutesSinceSignal = ChronoUnit.MINUTES.between(s.getLastSignalReceivedAt(), ZonedDateTime.now());
                        health = minutesSinceSignal <= 5 ? "OK" : "DEGRADED";
                    }
                    return new ServiceHealthDto(s.getId(), s.getName(), s.getDescription(), health, s.getLastSignalReceivedAt());
                })
                .toList();
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void deleteService(@PathVariable Long id) {
        Service service = serviceRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Service not found"));
        if (!service.getTenantId().equals(getTenantId())) {
            throw new IllegalArgumentException("Tenant mismatch");
        }

        // Delete all associated alert rules using the service to ensure Flink tombstones are sent
        List<AlertRule> rules = alertRuleRepository.findByService(service);
        for (AlertRule rule : rules) {
            alertRuleService.deleteRule(rule.getId(), getTenantId());
        }

        // Delete the API key associated with this service
        apiKeyRepository.deleteByService(service);

        // Delete the service itself
        serviceRepository.delete(service);
    }

    private String hashKey(String plaintextKey) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(plaintextKey.getBytes());
            return Base64.getEncoder().encodeToString(hash);
        } catch (NoSuchAlgorithmException e) {
            throw new RuntimeException("SHA-256 not available", e);
        }
    }

    public static class RegisterServiceRequest {
        public String name;
        public String description;
    }

    public static class RegisterServiceResponse {
        public Long id;
        public String name;
        public String apiKey;

        public RegisterServiceResponse(Long id, String name, String apiKey) {
            this.id = id;
            this.name = name;
            this.apiKey = apiKey;
        }
    }

    public static class ServiceHealthDto {
        public Long id;
        public String name;
        public String description;
        public String health;
        public ZonedDateTime lastSignalReceivedAt;

        public ServiceHealthDto(Long id, String name, String description, String health, ZonedDateTime lastSignalReceivedAt) {
            this.id = id;
            this.name = name;
            this.description = description;
            this.health = health;
            this.lastSignalReceivedAt = lastSignalReceivedAt;
        }
    }
}
