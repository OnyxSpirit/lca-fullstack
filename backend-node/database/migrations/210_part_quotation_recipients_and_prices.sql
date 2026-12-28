-- Les devis historiques restent liés à leurs clients enregistrés.
ALTER TABLE part_quotations
  MODIFY customer_id BIGINT UNSIGNED NULL,
  ADD COLUMN recipient_type ENUM('CLIENT','THIRD_PARTY') NOT NULL DEFAULT 'CLIENT' AFTER customer_id,
  ADD COLUMN third_party_last_name VARCHAR(200) NULL AFTER recipient_type,
  ADD COLUMN third_party_first_name VARCHAR(200) NULL AFTER third_party_last_name,
  ADD CONSTRAINT chk_part_quotation_recipient CHECK (
    (recipient_type='CLIENT' AND customer_id IS NOT NULL AND third_party_last_name IS NULL AND third_party_first_name IS NULL)
    OR (recipient_type='THIRD_PARTY' AND customer_id IS NULL AND third_party_last_name IS NOT NULL AND TRIM(third_party_last_name)<>'')
  );

ALTER TABLE part_customer_orders
  MODIFY customer_id BIGINT UNSIGNED NULL;

ALTER TABLE part_quotation_items
  ADD COLUMN catalog_unit_price_snapshot DECIMAL(18,2) NULL AFTER unit_price;

CREATE TABLE part_quotation_price_history (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  quotation_id BIGINT UNSIGNED NOT NULL,
  part_id BIGINT UNSIGNED NOT NULL,
  agency_id BIGINT UNSIGNED NOT NULL,
  catalog_unit_price DECIMAL(18,2) NOT NULL,
  previous_unit_price DECIMAL(18,2) NOT NULL,
  agreed_unit_price DECIMAL(18,2) NOT NULL,
  changed_by BIGINT UNSIGNED NOT NULL,
  changed_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_part_quotation_price_history_quote (quotation_id,part_id,changed_at),
  CONSTRAINT fk_part_quotation_price_history_quote FOREIGN KEY (quotation_id) REFERENCES part_quotations(id) ON DELETE RESTRICT,
  CONSTRAINT fk_part_quotation_price_history_part FOREIGN KEY (part_id) REFERENCES parts(id) ON DELETE RESTRICT,
  CONSTRAINT fk_part_quotation_price_history_agency FOREIGN KEY (agency_id) REFERENCES agencies(id) ON DELETE RESTRICT,
  CONSTRAINT fk_part_quotation_price_history_user FOREIGN KEY (changed_by) REFERENCES users(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

INSERT INTO permissions(module,action,code,name,group_name,description,is_active) VALUES
('parts','update','parts.quotation.price_override','Modifier le prix d’un devis Magasin','Pièces & stock','Adapter le prix de vente HT d’une ligne de devis sans modifier le catalogue',TRUE)
ON DUPLICATE KEY UPDATE name=VALUES(name),group_name=VALUES(group_name),description=VALUES(description),is_active=TRUE;
