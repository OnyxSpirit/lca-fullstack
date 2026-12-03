-- Retours de fonds traçables pour les régularisations d'encaissements transférés.
-- Le transfert confirmé et ses écritures originelles restent immuables.
CREATE TABLE parts_transit_recoveries (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  transfer_id BIGINT UNSIGNED NOT NULL,
  payment_id BIGINT UNSIGNED NOT NULL,
  treasury_transfer_id BIGINT UNSIGNED NOT NULL,
  event_kind ENUM('REFUND','CANCELLATION') NOT NULL,
  event_key VARCHAR(120) NOT NULL,
  amount DECIMAL(15,2) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_parts_transit_recovery_posting (treasury_transfer_id),
  UNIQUE KEY uq_parts_transit_recovery_event (transfer_id,payment_id,event_kind,event_key),
  KEY idx_parts_transit_recovery_payment (payment_id, transfer_id),
  CONSTRAINT chk_parts_transit_recovery_amount CHECK (amount > 0),
  CONSTRAINT fk_parts_transit_recovery_allocation FOREIGN KEY (transfer_id,payment_id)
    REFERENCES parts_transit_allocations(transfer_id,payment_id) ON DELETE RESTRICT,
  CONSTRAINT fk_parts_transit_recovery_posting FOREIGN KEY (treasury_transfer_id)
    REFERENCES treasury_transfers(id) ON DELETE RESTRICT
) ENGINE=InnoDB;
