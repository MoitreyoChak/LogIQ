package io.logiq.api.repo;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface SavedMetricRepository extends JpaRepository<SavedMetric, Long> {
}
