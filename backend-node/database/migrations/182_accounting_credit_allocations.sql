-- Les avoirs existants restent sans ventilation ; aucune ligne n'est reconstruite.
CREATE TABLE customer_credit_allocations(
  credit_note_id BIGINT UNSIGNED NOT NULL,
  invoice_item_id BIGINT UNSIGNED NOT NULL,
  gross_ht DECIMAL(18,2) NOT NULL,
  discount_amount DECIMAL(18,2) NOT NULL,
  net_ht DECIMAL(18,2) NOT NULL,
  tax_amount DECIMAL(18,2) NOT NULL,
  total_amount DECIMAL(18,2) NOT NULL,
  economic_nature ENUM('VEHICLE_NEW','VEHICLE_USED','PART','ACCESSORY','LABOR','DIAGNOSTIC','DELIVERY','OTHER','UNKNOWN') NOT NULL,
  PRIMARY KEY(credit_note_id,invoice_item_id),
  KEY idx_customer_credit_allocation_item(invoice_item_id),
  CONSTRAINT fk_customer_credit_allocation_note FOREIGN KEY(credit_note_id) REFERENCES credit_notes(id) ON DELETE RESTRICT,
  CONSTRAINT fk_customer_credit_allocation_item FOREIGN KEY(invoice_item_id) REFERENCES invoice_items(id) ON DELETE RESTRICT,
  CONSTRAINT chk_customer_credit_allocation_amounts CHECK(gross_ht>=0 AND discount_amount>=0 AND net_ht>=0 AND tax_amount>=0 AND total_amount>0 AND gross_ht-discount_amount=net_ht AND net_ht+tax_amount=total_amount)
);

CREATE TABLE supplier_credit_allocations(
  credit_note_id BIGINT UNSIGNED NOT NULL,
  supplier_invoice_line_id BIGINT UNSIGNED NOT NULL,
  net_ht DECIMAL(18,2) NOT NULL,
  tax_amount DECIMAL(18,2) NOT NULL,
  total_amount DECIMAL(18,2) NOT NULL,
  invoice_kind ENUM('GOODS','SERVICE') NOT NULL,
  PRIMARY KEY(credit_note_id,supplier_invoice_line_id),
  KEY idx_supplier_credit_allocation_line(supplier_invoice_line_id),
  CONSTRAINT fk_supplier_credit_allocation_note FOREIGN KEY(credit_note_id) REFERENCES supplier_credit_notes(id) ON DELETE RESTRICT,
  CONSTRAINT fk_supplier_credit_allocation_line FOREIGN KEY(supplier_invoice_line_id) REFERENCES supplier_invoice_lines(id) ON DELETE RESTRICT,
  CONSTRAINT chk_supplier_credit_allocation_amounts CHECK(net_ht>=0 AND tax_amount>=0 AND total_amount>0 AND net_ht+tax_amount=total_amount)
);

ALTER TABLE accounting_schemes
  ADD COLUMN condition_supplier_kind ENUM('GOODS','SERVICE') NULL AFTER condition_invoice_origin;
