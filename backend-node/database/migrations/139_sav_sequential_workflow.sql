-- EVOLUTION-LCA-SAV-02 : parcours séquentiel diagnostic, devis et ordre de réparation.
-- Migration strictement additive. Les dossiers historiques conservent leur comportement
-- lorsque workflow_step est NULL ; seuls les nouveaux parcours portent une étape active.

ALTER TABLE service_diagnostics
  ADD COLUMN active_step ENUM('D02','D03','D04','D05','CLOSED') NOT NULL DEFAULT 'D02' AFTER status,
  ADD COLUMN reception_observations TEXT NULL AFTER complaint,
  ADD COLUMN controls_performed TEXT NULL AFTER reception_observations,
  ADD COLUMN anomalies_found TEXT NULL AFTER controls_performed,
  ADD COLUMN diagnostic_results TEXT NULL AFTER anomalies_found,
  ADD COLUMN recommendations TEXT NULL AFTER diagnostic_results,
  ADD COLUMN client_request_key VARCHAR(64) NULL AFTER recommendations,
  ADD COLUMN workflow_version INT UNSIGNED NOT NULL DEFAULT 0 AFTER client_request_key,
  ADD UNIQUE KEY uq_service_diagnostic_request (agency_id,created_by,client_request_key),
  ADD KEY idx_service_diagnostic_step (agency_id,active_step,updated_at);

-- Reprise déterministe des lignes issues de la fondation 135.
UPDATE service_diagnostics
SET active_step=CASE status
  WHEN 'RECEIVED' THEN 'D02'
  WHEN 'IN_PROGRESS' THEN 'D03'
  WHEN 'FINALIZED' THEN 'D04'
  WHEN 'QUOTED' THEN 'CLOSED'
  WHEN 'REFUSED' THEN 'CLOSED'
  WHEN 'ACCEPTED' THEN 'CLOSED'
END;

CREATE TABLE service_diagnostic_technicians (
  diagnostic_id BIGINT UNSIGNED NOT NULL,
  employee_profile_id BIGINT UNSIGNED NOT NULL,
  assigned_by BIGINT UNSIGNED NOT NULL,
  assigned_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  removed_at DATETIME NULL,
  removed_by BIGINT UNSIGNED NULL,
  PRIMARY KEY (diagnostic_id,employee_profile_id),
  KEY idx_service_diagnostic_technician_employee (employee_profile_id,removed_at),
  CONSTRAINT fk_service_diagnostic_technician_diagnostic FOREIGN KEY (diagnostic_id) REFERENCES service_diagnostics(id) ON DELETE RESTRICT,
  CONSTRAINT fk_service_diagnostic_technician_employee FOREIGN KEY (employee_profile_id) REFERENCES employee_profiles(id) ON DELETE RESTRICT,
  CONSTRAINT fk_service_diagnostic_technician_assigned_by FOREIGN KEY (assigned_by) REFERENCES users(id) ON DELETE RESTRICT,
  CONSTRAINT fk_service_diagnostic_technician_removed_by FOREIGN KEY (removed_by) REFERENCES users(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE service_workflow_history (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  agency_id BIGINT UNSIGNED NOT NULL,
  entity_type ENUM('DIAGNOSTIC','REPAIR_ORDER') NOT NULL,
  entity_id BIGINT UNSIGNED NOT NULL,
  from_step VARCHAR(20) NULL,
  to_step VARCHAR(20) NOT NULL,
  action_code VARCHAR(80) NOT NULL,
  note TEXT NULL,
  request_key VARCHAR(64) NULL,
  changed_by BIGINT UNSIGNED NOT NULL,
  changed_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_service_workflow_request (entity_type,entity_id,request_key),
  KEY idx_service_workflow_entity (entity_type,entity_id,changed_at,id),
  KEY idx_service_workflow_agency (agency_id,changed_at),
  CONSTRAINT fk_service_workflow_agency FOREIGN KEY (agency_id) REFERENCES agencies(id) ON DELETE RESTRICT,
  CONSTRAINT fk_service_workflow_changed_by FOREIGN KEY (changed_by) REFERENCES users(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

ALTER TABLE repair_orders
  ADD COLUMN workflow_step ENUM('OR01','OR02','OR03','OR04','OR05','COMPLETED') NULL AFTER status,
  ADD COLUMN workflow_version INT UNSIGNED NOT NULL DEFAULT 0 AFTER workflow_step,
  ADD COLUMN preparation_notes TEXT NULL AFTER workflow_version,
  ADD COLUMN work_notes TEXT NULL AFTER preparation_notes,
  ADD COLUMN reconciliation_notes TEXT NULL AFTER work_notes,
  ADD COLUMN finalization_notes TEXT NULL AFTER reconciliation_notes,
  ADD KEY idx_repair_order_workflow_step (agency_id,workflow_step,updated_at);

CREATE TABLE repair_order_technicians (
  repair_order_id BIGINT UNSIGNED NOT NULL,
  employee_profile_id BIGINT UNSIGNED NOT NULL,
  assigned_by BIGINT UNSIGNED NOT NULL,
  assigned_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  removed_at DATETIME NULL,
  removed_by BIGINT UNSIGNED NULL,
  PRIMARY KEY (repair_order_id,employee_profile_id),
  KEY idx_repair_order_technician_employee (employee_profile_id,removed_at),
  CONSTRAINT fk_repair_order_technician_order FOREIGN KEY (repair_order_id) REFERENCES repair_orders(id) ON DELETE RESTRICT,
  CONSTRAINT fk_repair_order_technician_employee FOREIGN KEY (employee_profile_id) REFERENCES employee_profiles(id) ON DELETE RESTRICT,
  CONSTRAINT fk_repair_order_technician_assigned_by FOREIGN KEY (assigned_by) REFERENCES users(id) ON DELETE RESTRICT,
  CONSTRAINT fk_repair_order_technician_removed_by FOREIGN KEY (removed_by) REFERENCES users(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

INSERT INTO permissions(module,action,code,name,group_name,description,is_active) VALUES
('service','approve','service.diagnostic.decide','Décider un devis SAV','SAV / Atelier','Enregistrer exclusivement depuis Devis SAV l’acceptation ou le refus du devis',TRUE)
ON DUPLICATE KEY UPDATE name=VALUES(name),group_name=VALUES(group_name),description=VALUES(description),is_active=TRUE;

-- Toute habilitation historique d’acceptation reçoit la décision avec le même scope autorisé.
INSERT INTO role_permissions(role_id,permission_id,scope)
SELECT existing.role_id,decision.id,existing.scope
FROM role_permissions existing
JOIN permissions accepted ON accepted.id=existing.permission_id AND accepted.code='service.diagnostic.accept'
JOIN permissions decision ON decision.code='service.diagnostic.decide'
WHERE existing.scope IN('OWN','AGENCY')
ON DUPLICATE KEY UPDATE scope=VALUES(scope);
