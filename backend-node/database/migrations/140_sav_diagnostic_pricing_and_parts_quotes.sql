-- EVOLUTION-LCA-SAV-MAGASIN-03 : tarification du diagnostic et devis Magasin.
-- Aucun diagnostic historique n'est requalifie : pricing_mode reste UNKNOWN.

ALTER TABLE service_diagnostics
  ADD COLUMN pricing_mode ENUM('UNKNOWN','FREE','PAID') NOT NULL DEFAULT 'UNKNOWN' AFTER recommendations,
  ADD COLUMN diagnostic_fee_ht DECIMAL(18,2) NULL AFTER pricing_mode,
  ADD COLUMN diagnostic_fee_tax_rate DECIMAL(8,4) NULL AFTER diagnostic_fee_ht,
  ADD COLUMN diagnostic_fee_tax DECIMAL(18,2) NULL AFTER diagnostic_fee_tax_rate,
  ADD COLUMN diagnostic_fee_total DECIMAL(18,2) NULL AFTER diagnostic_fee_tax,
  ADD COLUMN diagnostic_fee_deductible BOOLEAN NULL AFTER diagnostic_fee_total,
  ADD COLUMN pricing_accepted_at DATETIME NULL AFTER diagnostic_fee_deductible,
  ADD COLUMN pricing_accepted_by BIGINT UNSIGNED NULL AFTER pricing_accepted_at,
  ADD COLUMN diagnostic_completed_at DATETIME NULL AFTER pricing_accepted_by,
  ADD COLUMN no_repair_closed_at DATETIME NULL AFTER diagnostic_completed_at,
  ADD COLUMN no_repair_reason VARCHAR(1000) NULL AFTER no_repair_closed_at,
  ADD CONSTRAINT chk_service_diagnostic_pricing CHECK (
    (pricing_mode='UNKNOWN' AND diagnostic_fee_ht IS NULL AND diagnostic_fee_tax_rate IS NULL AND diagnostic_fee_tax IS NULL AND diagnostic_fee_total IS NULL)
    OR (pricing_mode='FREE' AND diagnostic_fee_ht=0 AND diagnostic_fee_tax=0 AND diagnostic_fee_total=0)
    OR (pricing_mode='PAID' AND diagnostic_fee_ht>0 AND diagnostic_fee_tax_rate>=0 AND diagnostic_fee_tax>=0 AND diagnostic_fee_total>0)
  ),
  ADD CONSTRAINT fk_service_diagnostic_pricing_actor FOREIGN KEY (pricing_accepted_by) REFERENCES users(id) ON DELETE RESTRICT;

ALTER TABLE invoices
  ADD COLUMN service_diagnostic_id BIGINT UNSIGNED NULL AFTER repair_order_id,
  ADD UNIQUE KEY uq_invoice_service_diagnostic (service_diagnostic_id),
  ADD CONSTRAINT fk_invoice_service_diagnostic FOREIGN KEY (service_diagnostic_id) REFERENCES service_diagnostics(id) ON DELETE RESTRICT;

ALTER TABLE repair_orders
  ADD COLUMN diagnostic_deduction_ht DECIMAL(18,2) NOT NULL DEFAULT 0 AFTER estimated_total,
  ADD COLUMN diagnostic_deduction_source_id BIGINT UNSIGNED NULL AFTER diagnostic_deduction_ht,
  ADD UNIQUE KEY uq_repair_order_diagnostic_deduction (diagnostic_deduction_source_id),
  ADD CONSTRAINT fk_repair_order_diagnostic_deduction FOREIGN KEY (diagnostic_deduction_source_id) REFERENCES service_diagnostics(id) ON DELETE RESTRICT;

CREATE TABLE part_quotations (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  quotation_number VARCHAR(80) NOT NULL,
  customer_id BIGINT UNSIGNED NOT NULL,
  agency_id BIGINT UNSIGNED NOT NULL,
  status ENUM('DRAFT','ISSUED','ACCEPTED','REFUSED','CANCELLED') NOT NULL DEFAULT 'DRAFT',
  tax_mode ENUM('TAXABLE','TAX_EXEMPT') NOT NULL DEFAULT 'TAXABLE',
  tax_rate_snapshot DECIMAL(8,4) NOT NULL,
  subtotal DECIMAL(18,2) NOT NULL DEFAULT 0,
  discount_total DECIMAL(18,2) NOT NULL DEFAULT 0,
  tax_total DECIMAL(18,2) NOT NULL DEFAULT 0,
  total DECIMAL(18,2) NOT NULL DEFAULT 0,
  currency_code CHAR(3) NOT NULL,
  notes TEXT NULL,
  idempotency_key VARCHAR(64) NOT NULL,
  created_by BIGINT UNSIGNED NOT NULL,
  issued_at DATETIME NULL,
  accepted_at DATETIME NULL,
  accepted_by BIGINT UNSIGNED NULL,
  refused_at DATETIME NULL,
  refusal_reason VARCHAR(1000) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_part_quotation_number (quotation_number),
  UNIQUE KEY uq_part_quotation_request (created_by,idempotency_key),
  KEY idx_part_quotation_scope (agency_id,status,created_at),
  CONSTRAINT fk_part_quotation_customer FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE RESTRICT,
  CONSTRAINT fk_part_quotation_agency FOREIGN KEY (agency_id) REFERENCES agencies(id) ON DELETE RESTRICT,
  CONSTRAINT fk_part_quotation_creator FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE RESTRICT,
  CONSTRAINT fk_part_quotation_acceptor FOREIGN KEY (accepted_by) REFERENCES users(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE part_quotation_items (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  quotation_id BIGINT UNSIGNED NOT NULL,
  part_id BIGINT UNSIGNED NOT NULL,
  description VARCHAR(255) NOT NULL,
  quantity DECIMAL(12,2) NOT NULL,
  unit_price DECIMAL(18,2) NOT NULL,
  discount DECIMAL(18,2) NOT NULL DEFAULT 0,
  tax_rate DECIMAL(8,4) NOT NULL,
  line_total DECIMAL(18,2) NOT NULL,
  UNIQUE KEY uq_part_quotation_part (quotation_id,part_id),
  CONSTRAINT chk_part_quotation_item CHECK (quantity>0 AND unit_price>=0 AND discount>=0 AND line_total>=0),
  CONSTRAINT fk_part_quotation_item_quote FOREIGN KEY (quotation_id) REFERENCES part_quotations(id) ON DELETE CASCADE,
  CONSTRAINT fk_part_quotation_item_part FOREIGN KEY (part_id) REFERENCES parts(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE part_customer_orders (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  order_number VARCHAR(80) NOT NULL,
  quotation_id BIGINT UNSIGNED NOT NULL,
  customer_id BIGINT UNSIGNED NOT NULL,
  agency_id BIGINT UNSIGNED NOT NULL,
  status ENUM('OPEN','PARTIALLY_SUPPLIED','READY','PARTIALLY_DELIVERED','DELIVERED','CANCELLED') NOT NULL DEFAULT 'OPEN',
  created_by BIGINT UNSIGNED NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_part_customer_order_number (order_number),
  UNIQUE KEY uq_part_customer_order_quote (quotation_id),
  KEY idx_part_customer_order_scope (agency_id,status,created_at),
  CONSTRAINT fk_part_customer_order_quote FOREIGN KEY (quotation_id) REFERENCES part_quotations(id) ON DELETE RESTRICT,
  CONSTRAINT fk_part_customer_order_customer FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE RESTRICT,
  CONSTRAINT fk_part_customer_order_agency FOREIGN KEY (agency_id) REFERENCES agencies(id) ON DELETE RESTRICT,
  CONSTRAINT fk_part_customer_order_creator FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE part_customer_order_items (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  customer_order_id BIGINT UNSIGNED NOT NULL,
  quotation_item_id BIGINT UNSIGNED NOT NULL,
  part_id BIGINT UNSIGNED NOT NULL,
  quantity_ordered DECIMAL(12,2) NOT NULL,
  quantity_reserved DECIMAL(12,2) NOT NULL DEFAULT 0,
  quantity_received DECIMAL(12,2) NOT NULL DEFAULT 0,
  quantity_delivered DECIMAL(12,2) NOT NULL DEFAULT 0,
  UNIQUE KEY uq_part_customer_order_quote_item (quotation_item_id),
  CONSTRAINT chk_part_customer_order_quantities CHECK (quantity_ordered>0 AND quantity_reserved>=0 AND quantity_received>=0 AND quantity_delivered>=0 AND quantity_delivered<=quantity_ordered),
  CONSTRAINT fk_part_customer_order_item_order FOREIGN KEY (customer_order_id) REFERENCES part_customer_orders(id) ON DELETE CASCADE,
  CONSTRAINT fk_part_customer_order_item_quote FOREIGN KEY (quotation_item_id) REFERENCES part_quotation_items(id) ON DELETE RESTRICT,
  CONSTRAINT fk_part_customer_order_item_part FOREIGN KEY (part_id) REFERENCES parts(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

INSERT INTO permissions(module,action,code,name,group_name,description,is_active) VALUES
('parts','view','parts.quotation.view','Voir les devis Magasin','Pièces & stock','Consulter les devis de pièces de son agence',TRUE),
('parts','create','parts.quotation.create','Créer un devis Magasin','Pièces & stock','Chiffrer des pièces indépendamment de leur disponibilité physique',TRUE),
('parts','approve','parts.quotation.decide','Décider un devis Magasin','Pièces & stock','Émettre, accepter ou refuser un devis de pièces',TRUE),
('billing','create','billing.diagnostic.invoice','Facturer un diagnostic','Facturation','Émettre une facture autonome pour un diagnostic payant réalisé',TRUE)
ON DUPLICATE KEY UPDATE name=VALUES(name),group_name=VALUES(group_name),description=VALUES(description),is_active=TRUE;

INSERT INTO role_permissions(role_id,permission_id,scope)
SELECT existing.role_id,target.id,existing.scope
FROM role_permissions existing
JOIN permissions source ON source.id=existing.permission_id
JOIN permissions target ON target.code=CASE
  WHEN source.code='parts.sale.view' THEN 'parts.quotation.view'
  WHEN source.code='parts.sale.create' THEN 'parts.quotation.create'
  WHEN source.code='parts.sale.release' THEN 'parts.quotation.decide'
  WHEN source.code='billing.invoice.create' THEN 'billing.diagnostic.invoice'
END
WHERE existing.scope IN('OWN','AGENCY') AND source.code IN('parts.sale.view','parts.sale.create','parts.sale.release','billing.invoice.create')
ON DUPLICATE KEY UPDATE scope=VALUES(scope);
