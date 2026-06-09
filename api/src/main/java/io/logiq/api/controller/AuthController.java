package io.logiq.api.controller;

import io.logiq.api.repo.ApiKey;
import io.logiq.api.repo.ApiKeyRepository;
import io.logiq.api.repo.Service;
import io.logiq.api.repo.ServiceRepository;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.ZonedDateTime;
import java.util.Base64;
import java.util.Optional;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {

    private final ApiKeyRepository apiKeyRepository;
    private final ServiceRepository serviceRepository;

    public AuthController(ApiKeyRepository apiKeyRepository, ServiceRepository serviceRepository) {
        this.apiKeyRepository = apiKeyRepository;
        this.serviceRepository = serviceRepository;
    }

    @PostMapping("/validate")
    @Transactional
    public ResponseEntity<ValidateResponse> validate(@RequestBody ValidateRequest req) {
        if (req.apiKey == null || req.apiKey.isEmpty()) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        String hash = hashKey(req.apiKey);
        // Find api key by hash, making sure it's not revoked
        Optional<ApiKey> keyOpt = apiKeyRepository.findAll().stream()
                .filter(k -> k.getKeyHash().equals(hash) && k.getRevokedAt() == null)
                .findFirst();

        if (keyOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        ApiKey key = keyOpt.get();
        Service service = key.getService();
        service.setLastSignalReceivedAt(ZonedDateTime.now());
        serviceRepository.save(service);

        return ResponseEntity.ok(new ValidateResponse(service.getTenantId(), service.getId()));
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

    public static class ValidateRequest {
        public String apiKey;
    }

    public static class ValidateResponse {
        public Long tenantId;
        public Long serviceId;

        public ValidateResponse(Long tenantId, Long serviceId) {
            this.tenantId = tenantId;
            this.serviceId = serviceId;
        }
    }
}
