-- Circuit de chiffrage SAV–Magasin. Les lignes historiques restent chiffrées.
ALTER TABLE service_diagnostic_items
  ADD COLUMN pricing_state ENUM('PENDING','REQUESTED','PRICED','STALE') NOT NULL DEFAULT 'PRICED' AFTER line_total,
  ADD COLUMN priced_by BIGINT UNSIGNED NULL AFTER pricing_state,
  ADD COLUMN priced_at DATETIME NULL AFTER priced_by,
  ADD CONSTRAINT fk_service_diagnostic_item_pricer FOREIGN KEY (priced_by) REFERENCES users(id) ON DELETE RESTRICT;

CREATE TABLE sav_pricing_requests (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  diagnostic_id BIGINT UNSIGNED NOT NULL,
  agency_id BIGINT UNSIGNED NOT NULL,
  revision INT UNSIGNED NOT NULL,
  request_number VARCHAR(100) NOT NULL,
  status ENUM('PENDING','IN_PROGRESS','RETURNED','SUPERSEDED') NOT NULL DEFAULT 'PENDING',
  technical_note VARCHAR(5000) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by BIGINT UNSIGNED NOT NULL,
  returned_at DATETIME NULL,
  returned_by BIGINT UNSIGNED NULL,
  UNIQUE KEY uq_sav_pricing_request_revision (diagnostic_id,revision),
  UNIQUE KEY uq_sav_pricing_request_number (request_number),
  KEY idx_sav_pricing_request_agency (agency_id,status,created_at),
  CONSTRAINT fk_sav_pricing_request_diagnostic FOREIGN KEY (diagnostic_id) REFERENCES service_diagnostics(id) ON DELETE RESTRICT,
  CONSTRAINT fk_sav_pricing_request_agency FOREIGN KEY (agency_id) REFERENCES agencies(id) ON DELETE RESTRICT,
  CONSTRAINT fk_sav_pricing_request_creator FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE RESTRICT,
  CONSTRAINT fk_sav_pricing_request_returner FOREIGN KEY (returned_by) REFERENCES users(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE sav_pricing_request_items (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  request_id BIGINT UNSIGNED NOT NULL,
  diagnostic_item_id BIGINT UNSIGNED NULL,
  part_id BIGINT UNSIGNED NOT NULL,
  quantity DECIMAL(12,2) NOT NULL,
  unit_price_ht DECIMAL(18,2) NULL,
  tax_rate DECIMAL(8,4) NULL,
  availability_note VARCHAR(500) NULL,
  lead_time_note VARCHAR(500) NULL,
  observation VARCHAR(1000) NULL,
  priced_by BIGINT UNSIGNED NULL,
  priced_at DATETIME NULL,
  UNIQUE KEY uq_sav_pricing_request_item (request_id,diagnostic_item_id),
  CONSTRAINT chk_sav_pricing_request_item CHECK (quantity>0 AND (unit_price_ht IS NULL OR unit_price_ht>=0)),
  CONSTRAINT fk_sav_pricing_request_item_request FOREIGN KEY (request_id) REFERENCES sav_pricing_requests(id) ON DELETE RESTRICT,
  CONSTRAINT fk_sav_pricing_request_item_diagnostic FOREIGN KEY (diagnostic_item_id) REFERENCES service_diagnostic_items(id) ON DELETE SET NULL,
  CONSTRAINT fk_sav_pricing_request_item_part FOREIGN KEY (part_id) REFERENCES parts(id) ON DELETE RESTRICT,
  CONSTRAINT fk_sav_pricing_request_item_pricer FOREIGN KEY (priced_by) REFERENCES users(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

INSERT INTO permissions(module,action,code,name,group_name,description,is_active) VALUES
('parts','view','parts.sav_pricing.view','Voir les demandes de chiffrage SAV','Pièces & stock','Consulter les demandes de chiffrage de son agence',TRUE),
('parts','update','parts.sav_pricing.price','Chiffrer les demandes SAV','Pièces & stock','Déterminer et transmettre les prix de vente des pièces au SAV',TRUE);

INSERT IGNORE INTO role_permissions(role_id,permission_id,scope)
SELECT rp.role_id,target.id,'AGENCY' FROM role_permissions rp
JOIN permissions source ON source.id=rp.permission_id AND source.code='parts.quotation.view'
JOIN permissions target ON target.code='parts.sav_pricing.view'
WHERE rp.scope='AGENCY';

INSERT IGNORE INTO role_permissions(role_id,permission_id,scope)
SELECT rp.role_id,target.id,'AGENCY' FROM role_permissions rp
JOIN permissions source ON source.id=rp.permission_id AND source.code='parts.quotation.create'
JOIN permissions target ON target.code='parts.sav_pricing.price'
WHERE rp.scope='AGENCY';
