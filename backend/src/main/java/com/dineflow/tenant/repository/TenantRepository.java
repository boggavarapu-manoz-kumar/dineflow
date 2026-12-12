package com.dineflow.tenant.repository;

import com.dineflow.tenant.domain.Tenant;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface TenantRepository extends JpaRepository<Tenant, UUID> {
    boolean existsBySlugIgnoreCase(String slug);
    Optional<Tenant> findBySlugIgnoreCase(String slug);
    List<Tenant> findAllByOrderByCreatedAtDesc();
}
