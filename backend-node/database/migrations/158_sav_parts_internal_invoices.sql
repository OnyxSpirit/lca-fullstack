-- Facturation interne des pièces consommées, sans vente client ni TVA.
CREATE TABLE sav_parts_internal_invoices (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  invoice_number VARCHAR(100) NOT NULL,
  repair_order_id BIGINT UNSIGNED NOT NULL,
  agency_id BIGINT UNSIGNED NOT NULL,
  status ENUM('DRAFT','PARTIALLY_PAID','PAID') NOT NULL DEFAULT 'DRAFT',
  total_ht DECIMAL(18,2) NOT NULL,
  amount_paid DECIMAL(18,2) NOT NULL DEFAULT 0,
  balance_due DECIMAL(18,2) NOT NULL,
  issued_at DATETIME NULL,
  created_by BIGINT UNSIGNED NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_sav_parts_internal_invoice_number (invoice_number),
  UNIQUE KEY uq_sav_parts_internal_invoice_order (repair_order_id),
  KEY idx_sav_parts_internal_invoice_agency (agency_id,status,created_at),
  CONSTRAINT fk_sav_parts_internal_invoice_order FOREIGN KEY (repair_order_id) REFERENCES repair_orders(id) ON DELETE RESTRICT,
  CONSTRAINT fk_sav_parts_internal_invoice_agency FOREIGN KEY (agency_id) REFERENCES agencies(id) ON DELETE RESTRICT,
  CONSTRAINT fk_sav_parts_internal_invoice_creator FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE RESTRICT,
  CONSTRAINT chk_sav_parts_internal_invoice_amounts CHECK (total_ht>0 AND amount_paid>=0 AND balance_due>=0 AND amount_paid+balance_due=total_ht)
) ENGINE=InnoDB;

CREATE TABLE sav_parts_internal_invoice_items (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  invoice_id BIGINT UNSIGNED NOT NULL,
  request_item_id BIGINT UNSIGNED NOT NULL,
  estimate_item_id BIGINT UNSIGNED NOT NULL,
  part_id BIGINT UNSIGNED NOT NULL,
  quantity DECIMAL(12,2) NOT NULL,
  unit_price_ht DECIMAL(18,2) NOT NULL,
  discount_ht DECIMAL(18,2) NOT NULL DEFAULT 0,
  line_total_ht DECIMAL(18,2) NOT NULL,
  UNIQUE KEY uq_sav_parts_internal_request_item (request_item_id),
  KEY idx_sav_parts_internal_invoice_item_invoice (invoice_id),
  CONSTRAINT fk_sav_parts_internal_item_invoice FOREIGN KEY (invoice_id) REFERENCES sav_parts_internal_invoices(id) ON DELETE RESTRICT,
  CONSTRAINT fk_sav_parts_internal_item_request FOREIGN KEY (request_item_id) REFERENCES sav_part_request_items(id) ON DELETE RESTRICT,
  CONSTRAINT fk_sav_parts_internal_item_estimate FOREIGN KEY (estimate_item_id) REFERENCES repair_order_estimate_items(id) ON DELETE RESTRICT,
  CONSTRAINT fk_sav_parts_internal_item_part FOREIGN KEY (part_id) REFERENCES parts(id) ON DELETE RESTRICT,
  CONSTRAINT chk_sav_parts_internal_item_amounts CHECK (quantity>0 AND unit_price_ht>=0 AND discount_ht>=0 AND line_total_ht>=0)
) ENGINE=InnoDB;

CREATE TABLE sav_parts_internal_invoice_deliveries (
  invoice_id BIGINT UNSIGNED NOT NULL,
  delivery_id BIGINT UNSIGNED NOT NULL,
  PRIMARY KEY(invoice_id,delivery_id),
  CONSTRAINT fk_sav_parts_internal_delivery_invoice FOREIGN KEY (invoice_id) REFERENCES sav_parts_internal_invoices(id) ON DELETE RESTRICT,
  CONSTRAINT fk_sav_parts_internal_delivery_note FOREIGN KEY (delivery_id) REFERENCES sav_part_delivery_notes(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE sav_parts_internal_invoice_payments (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  invoice_id BIGINT UNSIGNED NOT NULL,
  source_cash_box_id BIGINT UNSIGNED NOT NULL,
  destination_cash_box_id BIGINT UNSIGNED NOT NULL,
  payment_method_id BIGINT UNSIGNED NOT NULL,
  treasury_transfer_id BIGINT UNSIGNED NOT NULL,
  amount DECIMAL(18,2) NOT NULL,
  request_key VARCHAR(120) NOT NULL,
  reference VARCHAR(120) NULL,
  receipt_document_id BIGINT UNSIGNED NULL,
  paid_by BIGINT UNSIGNED NOT NULL,
  paid_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_sav_parts_internal_payment_key (invoice_id,request_key),
  UNIQUE KEY uq_sav_parts_internal_payment_transfer (treasury_transfer_id),
  KEY idx_sav_parts_internal_payment_invoice (invoice_id,paid_at),
  CONSTRAINT fk_sav_parts_internal_payment_invoice FOREIGN KEY (invoice_id) REFERENCES sav_parts_internal_invoices(id) ON DELETE RESTRICT,
  CONSTRAINT fk_sav_parts_internal_payment_source FOREIGN KEY (source_cash_box_id) REFERENCES operational_cash_boxes(id) ON DELETE RESTRICT,
  CONSTRAINT fk_sav_parts_internal_payment_destination FOREIGN KEY (destination_cash_box_id) REFERENCES operational_cash_boxes(id) ON DELETE RESTRICT,
  CONSTRAINT fk_sav_parts_internal_payment_method FOREIGN KEY (payment_method_id) REFERENCES payment_methods(id) ON DELETE RESTRICT,
  CONSTRAINT fk_sav_parts_internal_payment_transfer FOREIGN KEY (treasury_transfer_id) REFERENCES treasury_transfers(id) ON DELETE RESTRICT,
  CONSTRAINT fk_sav_parts_internal_payment_receipt FOREIGN KEY (receipt_document_id) REFERENCES documents(id) ON DELETE RESTRICT,
  CONSTRAINT fk_sav_parts_internal_payment_actor FOREIGN KEY (paid_by) REFERENCES users(id) ON DELETE RESTRICT,
  CONSTRAINT chk_sav_parts_internal_payment_amount CHECK (amount>0)
) ENGINE=InnoDB;

INSERT INTO permissions(module,action,code,name,group_name,description,is_active) VALUES
  ('service','create','service.transit.internal_pay','Régler les factures internes SAV–Magasin','SAV & Atelier','Débiter une caisse SAV et créditer une caisse Magasin pour une facture interne de pièces',TRUE);
