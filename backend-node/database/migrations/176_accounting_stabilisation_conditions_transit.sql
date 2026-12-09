-- Les schémas publiés restent actifs ; seuls les nouveaux schémas naissent en brouillon.
ALTER TABLE accounting_schemes
  MODIFY COLUMN status ENUM('DRAFT','ACTIVE','INACTIVE') NOT NULL DEFAULT 'DRAFT',
  ADD COLUMN condition_domain VARCHAR(20) NULL AFTER domain_code,
  ADD COLUMN condition_direction VARCHAR(10) NULL AFTER condition_domain,
  ADD COLUMN activation_date DATE NULL AFTER effective_to;

-- Une ligne peut résoudre le fonds en transit selon l'agence, le service et la date.
ALTER TABLE accounting_scheme_lines
  DROP CHECK chk_accounting_scheme_line_account,
  MODIFY COLUMN account_source ENUM('FIXED','TREASURY','OPERATIONAL_TRANSIT') NOT NULL DEFAULT 'FIXED',
  ADD CONSTRAINT chk_accounting_scheme_line_account CHECK((account_source='FIXED' AND account_id IS NOT NULL) OR (account_source IN('TREASURY','OPERATIONAL_TRANSIT') AND account_id IS NULL));

CREATE TABLE accounting_operational_transit_mappings(
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  agency_id BIGINT UNSIGNED NOT NULL,
  domain ENUM('SAV','PARTS') NOT NULL,
  accounting_account_id BIGINT UNSIGNED NOT NULL,
  effective_from DATE NOT NULL,
  effective_to DATE NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by BIGINT UNSIGNED NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_accounting_operational_transit_start(agency_id,domain,effective_from),
  KEY idx_accounting_operational_transit_resolution(agency_id,domain,is_active,effective_from,effective_to),
  CONSTRAINT chk_accounting_operational_transit_dates CHECK(effective_to IS NULL OR effective_to>=effective_from),
  CONSTRAINT fk_accounting_operational_transit_agency FOREIGN KEY(agency_id) REFERENCES agencies(id),
  CONSTRAINT fk_accounting_operational_transit_account FOREIGN KEY(accounting_account_id) REFERENCES accounting_accounts(id),
  CONSTRAINT fk_accounting_operational_transit_creator FOREIGN KEY(created_by) REFERENCES users(id)
);
