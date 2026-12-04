-- Une réception regroupe plusieurs diagnostics individuels du même client.
-- Les diagnostics historiques et les réceptions monovéhicule restent sans groupe.
CREATE TABLE service_reception_groups (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  agency_id BIGINT UNSIGNED NOT NULL,
  customer_id BIGINT UNSIGNED NOT NULL,
  advisor_id BIGINT UNSIGNED NOT NULL,
  client_request_key VARCHAR(120) NOT NULL,
  created_by BIGINT UNSIGNED NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_service_reception_request (agency_id,created_by,client_request_key),
  KEY idx_service_reception_customer (agency_id,customer_id,created_at),
  CONSTRAINT fk_service_reception_agency FOREIGN KEY (agency_id) REFERENCES agencies(id) ON DELETE RESTRICT,
  CONSTRAINT fk_service_reception_customer FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE RESTRICT,
  CONSTRAINT fk_service_reception_advisor FOREIGN KEY (advisor_id) REFERENCES users(id) ON DELETE RESTRICT,
  CONSTRAINT fk_service_reception_creator FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

ALTER TABLE service_diagnostics
  ADD COLUMN reception_group_id BIGINT UNSIGNED NULL,
  ADD COLUMN reception_position SMALLINT UNSIGNED NULL,
  ADD UNIQUE KEY uq_service_reception_position (reception_group_id,reception_position),
  ADD KEY idx_service_reception_vehicle (reception_group_id,vehicle_id),
  ADD CONSTRAINT fk_service_diagnostic_reception_group FOREIGN KEY (reception_group_id) REFERENCES service_reception_groups(id) ON DELETE RESTRICT,
  ADD CONSTRAINT chk_service_reception_position CHECK ((reception_group_id IS NULL AND reception_position IS NULL) OR (reception_group_id IS NOT NULL AND reception_position IS NOT NULL AND reception_position>0));
