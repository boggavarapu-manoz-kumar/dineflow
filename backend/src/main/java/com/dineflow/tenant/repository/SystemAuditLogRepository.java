package com.dineflow.tenant.repository;

import com.dineflow.tenant.domain.SystemAuditLog;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface SystemAuditLogRepository extends JpaRepository<SystemAuditLog, UUID> {
    List<SystemAuditLog> findAllByTenantIdOrderByCreatedAtDesc(UUID tenantId);
}
