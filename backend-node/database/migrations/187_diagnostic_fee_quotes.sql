-- Devis de diagnostic autonomes. Les diagnostics historiques restent inchangés.
CREATE TABLE service_diagnostic_fee_quotes (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  diagnostic_id BIGINT UNSIGNED NOT NULL,
  agency_id BIGINT UNSIGNED NOT NULL,
  revision INT UNSIGNED NOT NULL,
  quote_number VARCHAR(100) NOT NULL,
  pricing_mode ENUM('FREE','PAID') NOT NULL,
  amount_ht DECIMAL(18,2) NOT NULL,
  tax_rate DECIMAL(8,4) NOT NULL,
  tax_amount DECIMAL(18,2) NOT NULL,
  amount_total DECIMAL(18,2) NOT NULL,
  deductible BOOLEAN NOT NULL,
  tax_mode ENUM('TAXABLE','TAX_EXEMPT') NOT NULL,
  tax_justification VARCHAR(1000) NULL,
  special_conditions VARCHAR(5000) NULL,
  status ENUM('ISSUED','ACCEPTED','REFUSED','SUPERSEDED') NOT NULL DEFAULT 'ISSUED',
  issued_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  issued_by BIGINT UNSIGNED NOT NULL,
  decided_at DATETIME NULL,
  decided_by BIGINT UNSIGNED NULL,
  decision_note VARCHAR(1000) NULL,
  UNIQUE KEY uq_diagnostic_fee_quote_revision (diagnostic_id, revision),
  UNIQUE KEY uq_diagnostic_fee_quote_number (quote_number),
  KEY idx_diagnostic_fee_quote_agency (agency_id, status),
  CONSTRAINT fk_diagnostic_fee_quote_diagnostic FOREIGN KEY (diagnostic_id) REFERENCES service_diagnostics(id) ON DELETE RESTRICT,
  CONSTRAINT fk_diagnostic_fee_quote_agency FOREIGN KEY (agency_id) REFERENCES agencies(id) ON DELETE RESTRICT,
  CONSTRAINT fk_diagnostic_fee_quote_issuer FOREIGN KEY (issued_by) REFERENCES users(id) ON DELETE RESTRICT,
  CONSTRAINT fk_diagnostic_fee_quote_decider FOREIGN KEY (decided_by) REFERENCES users(id) ON DELETE RESTRICT,
  CONSTRAINT chk_diagnostic_fee_quote_amount CHECK (
    (pricing_mode='FREE' AND amount_ht=0 AND tax_amount=0 AND amount_total=0)
    OR (pricing_mode='PAID' AND amount_ht>0 AND tax_rate>=0 AND tax_amount>=0 AND amount_total>0)
  )
) ENGINE=InnoDB;
