-- Les coûts calculés prospectivement sont conservés sans modifier les mouvements historiques.
CREATE TABLE part_movement_valuation_snapshots (
 movement_id BIGINT UNSIGNED PRIMARY KEY,
 policy_id BIGINT UNSIGNED NOT NULL,
 method ENUM('CUMP','FIFO') NOT NULL,
 cost_status ENUM('KNOWN','UNKNOWN') NOT NULL,
 quantity DECIMAL(12,2) NOT NULL,
 unit_cost DECIMAL(18,6) NULL,
 total_cost DECIMAL(18,2) NULL,
 unknown_quantity DECIMAL(12,2) NOT NULL DEFAULT 0,
 allocations JSON NULL,
 captured_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT chk_part_valuation_snapshot_cost CHECK ((cost_status='UNKNOWN' AND total_cost IS NULL) OR (cost_status='KNOWN' AND unit_cost IS NOT NULL AND total_cost IS NOT NULL)),
 CONSTRAINT fk_part_valuation_snapshot_movement FOREIGN KEY(movement_id) REFERENCES part_movements(id),
 CONSTRAINT fk_part_valuation_snapshot_policy FOREIGN KEY(policy_id) REFERENCES part_valuation_policies(id)
) ENGINE=InnoDB;
