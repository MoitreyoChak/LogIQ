package io.logiq.api.repo;

import jakarta.persistence.*;
import java.time.ZonedDateTime;

@Entity
@Table(name = "api_keys")
public class ApiKey {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "service_id", nullable = false)
    private Service service;
    @Column(name = "tenant_id", nullable = false)
    private Long tenantId;
    @Column(name = "key_hash", nullable = false)
    private String keyHash;
    @Column(name = "created_at", insertable = false, updatable = false)
    private ZonedDateTime createdAt;
    @Column(name = "revoked_at")
    private ZonedDateTime revokedAt;

    // Getters and setters
    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public Service getService() { return service; }
    public void setService(Service service) { this.service = service; }
    public Long getTenantId() { return tenantId; }
    public void setTenantId(Long tenantId) { this.tenantId = tenantId; }
    public String getKeyHash() { return keyHash; }
    public void setKeyHash(String keyHash) { this.keyHash = keyHash; }
    public ZonedDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(ZonedDateTime createdAt) { this.createdAt = createdAt; }
    public ZonedDateTime getRevokedAt() { return revokedAt; }
    public void setRevokedAt(ZonedDateTime revokedAt) { this.revokedAt = revokedAt; }
}
