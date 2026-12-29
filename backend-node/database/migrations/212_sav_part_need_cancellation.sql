-- Un besoin accepté reste historisé ; seule sa quantité non livrée peut être annulée.
ALTER TABLE sav_part_request_items
  ADD COLUMN quantity_cancelled DECIMAL(12,2) NOT NULL DEFAULT 0 AFTER quantity_returned,
  ADD CONSTRAINT chk_spri_cancelled CHECK (quantity_cancelled >= 0 AND quantity_cancelled + quantity_delivered <= quantity_requested);

CREATE TABLE sav_part_need_cancellations (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  request_item_id BIGINT UNSIGNED NOT NULL,
  quantity DECIMAL(12,2) NOT NULL,
  reason VARCHAR(500) NOT NULL,
  request_key VARCHAR(64) NOT NULL,
  cancelled_by BIGINT UNSIGNED NOT NULL,
  cancelled_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_sav_part_need_cancellation_key (request_item_id,request_key),
  CONSTRAINT chk_sav_part_need_cancellation_quantity CHECK (quantity > 0),
  CONSTRAINT fk_sav_part_need_cancellation_item FOREIGN KEY (request_item_id) REFERENCES sav_part_request_items(id) ON DELETE RESTRICT,
  CONSTRAINT fk_sav_part_need_cancellation_user FOREIGN KEY (cancelled_by) REFERENCES users(id) ON DELETE RESTRICT
) ENGINE=InnoDB;
