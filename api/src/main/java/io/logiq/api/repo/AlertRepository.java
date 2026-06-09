package io.logiq.api.repo;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface AlertRepository extends JpaRepository<Alert, Long> {
    @org.springframework.data.jpa.repository.Modifying
    @org.springframework.data.jpa.repository.Query("DELETE FROM Alert a WHERE a.rule = :rule")
    void deleteAllByRule(@org.springframework.data.repository.query.Param("rule") AlertRule rule);
}
