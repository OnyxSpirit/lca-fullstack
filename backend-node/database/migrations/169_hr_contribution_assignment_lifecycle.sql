-- Les affectations historiques et leurs instantanés restent référencés.
ALTER TABLE employee_contribution_assignments
 ADD COLUMN status ENUM('ACTIVE','CANCELLED') NOT NULL DEFAULT 'ACTIVE' AFTER allocation_origin,
 ADD COLUMN cancelled_at DATETIME NULL AFTER effective_end,
 ADD COLUMN cancelled_by BIGINT UNSIGNED NULL AFTER cancelled_at,
 ADD COLUMN deleted_at DATETIME NULL AFTER cancelled_by,
 ADD COLUMN deleted_by BIGINT UNSIGNED NULL AFTER deleted_at,
 ADD COLUMN active_effective_start DATE GENERATED ALWAYS AS (CASE WHEN status='ACTIVE' AND deleted_at IS NULL THEN effective_start ELSE NULL END) STORED,
 ADD UNIQUE KEY uk_contribution_assignment_active(employee_profile_id,contribution_type_id,active_effective_start),
 DROP INDEX uk_contribution_assignment,
 ADD CONSTRAINT fk_contribution_assignment_canceller FOREIGN KEY(cancelled_by) REFERENCES users(id) ON DELETE RESTRICT,
 ADD CONSTRAINT fk_contribution_assignment_deleter FOREIGN KEY(deleted_by) REFERENCES users(id) ON DELETE RESTRICT;
