-- Le devis d'une réception groupée possède une seule référence et un seul état.
-- Les diagnostics individuels conservent leurs lignes et leur historique.
ALTER TABLE service_reception_groups
  ADD COLUMN quotation_number VARCHAR(100) NULL,
  ADD COLUMN quotation_status ENUM('DRAFT','QUOTED','ACCEPTED','REFUSED') NOT NULL DEFAULT 'DRAFT',
  ADD COLUMN tax_mode ENUM('TAXABLE','TAX_EXEMPT') NULL,
  ADD COLUMN tax_justification VARCHAR(1000) NULL,
  ADD COLUMN subtotal DECIMAL(18,2) NULL,
  ADD COLUMN tax_total DECIMAL(18,2) NULL,
  ADD COLUMN total DECIMAL(18,2) NULL,
  ADD COLUMN quoted_at DATETIME NULL,
  ADD COLUMN accepted_at DATETIME NULL,
  ADD COLUMN accepted_by BIGINT UNSIGNED NULL,
  ADD UNIQUE KEY uq_service_reception_quotation (quotation_number),
  ADD CONSTRAINT fk_service_reception_accepted_by FOREIGN KEY (accepted_by) REFERENCES users(id) ON DELETE RESTRICT,
  ADD CONSTRAINT chk_service_reception_quotation_state CHECK (
    (quotation_status='DRAFT' AND quotation_number IS NULL AND quoted_at IS NULL AND accepted_at IS NULL)
    OR (quotation_status IN ('QUOTED','REFUSED') AND quotation_number IS NOT NULL AND quoted_at IS NOT NULL AND accepted_at IS NULL)
    OR (quotation_status='ACCEPTED' AND quotation_number IS NOT NULL AND quoted_at IS NOT NULL AND accepted_at IS NOT NULL AND accepted_by IS NOT NULL)
  );
