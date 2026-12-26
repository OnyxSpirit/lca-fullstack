-- Politiques prospectives : aucun coût historique n'est imputé à partir du prix courant.
CREATE TABLE part_valuation_policies (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 agency_id BIGINT UNSIGNED NOT NULL,
 part_id BIGINT UNSIGNED NOT NULL,
 method ENUM('CUMP','FIFO') NOT NULL,
 inventory_regime ENUM('PERIODIC','PERPETUAL') NOT NULL,
 start_movement_id BIGINT UNSIGNED NOT NULL,
 stock_account_id BIGINT UNSIGNED NULL,
 offset_account_id BIGINT UNSIGNED NULL,
 created_by BIGINT UNSIGNED NOT NULL,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE KEY uq_part_valuation_policy(agency_id,part_id),
 CONSTRAINT fk_part_valuation_policy_agency FOREIGN KEY(agency_id) REFERENCES agencies(id),
 CONSTRAINT fk_part_valuation_policy_part FOREIGN KEY(part_id) REFERENCES parts(id),
 CONSTRAINT fk_part_valuation_policy_stock_account FOREIGN KEY(stock_account_id) REFERENCES accounting_accounts(id),
 CONSTRAINT fk_part_valuation_policy_offset_account FOREIGN KEY(offset_account_id) REFERENCES accounting_accounts(id),
 CONSTRAINT fk_part_valuation_policy_creator FOREIGN KEY(created_by) REFERENCES users(id)
) ENGINE=InnoDB;

CREATE TABLE part_valuation_openings (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 policy_id BIGINT UNSIGNED NOT NULL,
 part_stock_id BIGINT UNSIGNED NOT NULL,
 quantity DECIMAL(12,2) NOT NULL,
 unit_cost DECIMAL(18,6) NULL,
 cost_document_reference VARCHAR(150) NULL,
 regularized_by BIGINT UNSIGNED NULL,
 regularized_at DATETIME NULL,
 UNIQUE KEY uq_part_valuation_opening_stock(policy_id,part_stock_id),
 CONSTRAINT chk_part_valuation_opening_quantity CHECK(quantity>=0),
 CONSTRAINT chk_part_valuation_opening_cost CHECK(unit_cost IS NULL OR unit_cost>=0),
 CONSTRAINT fk_part_valuation_opening_policy FOREIGN KEY(policy_id) REFERENCES part_valuation_policies(id),
 CONSTRAINT fk_part_valuation_opening_stock FOREIGN KEY(part_stock_id) REFERENCES part_stocks(id),
 CONSTRAINT fk_part_valuation_opening_regularizer FOREIGN KEY(regularized_by) REFERENCES users(id)
) ENGINE=InnoDB;

CREATE TABLE part_valuation_reversals (
 movement_id BIGINT UNSIGNED PRIMARY KEY,
 original_movement_id BIGINT UNSIGNED NOT NULL,
 agency_id BIGINT UNSIGNED NOT NULL,
 documented_by BIGINT UNSIGNED NOT NULL,
 documented_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT fk_part_valuation_reversal_movement FOREIGN KEY(movement_id) REFERENCES part_movements(id),
 CONSTRAINT fk_part_valuation_reversal_original FOREIGN KEY(original_movement_id) REFERENCES part_movements(id),
 CONSTRAINT fk_part_valuation_reversal_agency FOREIGN KEY(agency_id) REFERENCES agencies(id),
 CONSTRAINT fk_part_valuation_reversal_user FOREIGN KEY(documented_by) REFERENCES users(id)
) ENGINE=InnoDB;

CREATE TABLE vehicle_valuation_revisions (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 vehicle_id BIGINT UNSIGNED NOT NULL,
 agency_id BIGINT UNSIGNED NOT NULL,
 vin VARCHAR(50) NOT NULL,
 cost_amount DECIMAL(18,2) NULL,
 cost_document_reference VARCHAR(150) NULL,
 source_status ENUM('DOCUMENTED','UNKNOWN') NOT NULL,
 captured_by BIGINT UNSIGNED NULL,
 captured_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 KEY idx_vehicle_valuation_revision(vehicle_id,id),
 KEY idx_vehicle_valuation_vin(vin,id),
 CONSTRAINT chk_vehicle_valuation_cost CHECK(cost_amount IS NULL OR cost_amount>=0),
 CONSTRAINT fk_vehicle_valuation_revision_vehicle FOREIGN KEY(vehicle_id) REFERENCES vehicles(id),
 CONSTRAINT fk_vehicle_valuation_revision_agency FOREIGN KEY(agency_id) REFERENCES agencies(id),
 CONSTRAINT fk_vehicle_valuation_revision_capturer FOREIGN KEY(captured_by) REFERENCES users(id)
) ENGINE=InnoDB;
