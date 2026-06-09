package io.logiq.api.repo;

import jakarta.persistence.*;
import java.time.ZonedDateTime;

@Entity
@Table(name = "services")
@com.fasterxml.jackson.annotation.JsonIgnoreProperties({"hibernateLazyInitializer", "handler"})
public class Service {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @com.fasterxml.jackson.annotation.JsonIgnore
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "owner_user_id", nullable = false)
    private User owner;
    @Column(name = "tenant_id", nullable = false)
    private Long tenantId;
    @Column(nullable = false)
    private String name;
    private String description;
    @Column(name = "last_signal_received_at")
    private ZonedDateTime lastSignalReceivedAt;
    @Column(name = "registered_at", insertable = false, updatable = false)
    private ZonedDateTime registeredAt;

    // Getters and setters
    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public User getOwner() { return owner; }
    public void setOwner(User owner) { this.owner = owner; }
    public Long getTenantId() { return tenantId; }
    public void setTenantId(Long tenantId) { this.tenantId = tenantId; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public ZonedDateTime getLastSignalReceivedAt() { return lastSignalReceivedAt; }
    public void setLastSignalReceivedAt(ZonedDateTime lastSignalReceivedAt) { this.lastSignalReceivedAt = lastSignalReceivedAt; }
    public ZonedDateTime getRegisteredAt() { return registeredAt; }
    public void setRegisteredAt(ZonedDateTime registeredAt) { this.registeredAt = registeredAt; }
}
