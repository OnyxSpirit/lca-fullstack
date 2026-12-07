-- Qualification comptable explicite des acquisitions RH : aucune reprise ni
-- écriture comptable créée pendant la migration.
CREATE TABLE accounting_acquisition_decisions (
 movement_id BIGINT UNSIGNED PRIMARY KEY,
 agency_id BIGINT UNSIGNED NOT NULL,
 treatment ENUM('EXPENSE','STOCK','FIXED_ASSET') NOT NULL,
 accounting_entry_id BIGINT UNSIGNED NULL,
 classified_by BIGINT UNSIGNED NOT NULL,
 classified_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 linked_by BIGINT UNSIGNED NULL,
 linked_at DATETIME NULL,
 updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 KEY idx_accounting_acquisition_agency(agency_id,treatment),
 KEY idx_accounting_acquisition_entry(accounting_entry_id),
 CONSTRAINT fk_accounting_acquisition_movement FOREIGN KEY(movement_id) REFERENCES internal_stock_movements(id) ON DELETE RESTRICT,
 CONSTRAINT fk_accounting_acquisition_agency FOREIGN KEY(agency_id) REFERENCES agencies(id) ON DELETE RESTRICT,
 CONSTRAINT fk_accounting_acquisition_entry FOREIGN KEY(accounting_entry_id) REFERENCES accounting_entries(id) ON DELETE RESTRICT,
 CONSTRAINT fk_accounting_acquisition_classifier FOREIGN KEY(classified_by) REFERENCES users(id) ON DELETE RESTRICT,
 CONSTRAINT fk_accounting_acquisition_linker FOREIGN KEY(linked_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- Une acquisition peut être ventilée entre plusieurs biens, sans que sa
-- valorisation RH soit modifiée. Les politiques d'amortissement restent à définir.
CREATE TABLE accounting_fixed_assets (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 acquisition_movement_id BIGINT UNSIGNED NOT NULL,
 agency_id BIGINT UNSIGNED NOT NULL,
 asset_code VARCHAR(80) NOT NULL,
 description VARCHAR(255) NOT NULL,
 quantity DECIMAL(12,3) NOT NULL,
 acquisition_value DECIMAL(18,2) NOT NULL,
 depreciable_base DECIMAL(18,2) NOT NULL,
 residual_value DECIMAL(18,2) NOT NULL DEFAULT 0,
 in_service_date DATE NULL,
 asset_account_id BIGINT UNSIGNED NULL,
 depreciation_account_id BIGINT UNSIGNED NULL,
 expense_account_id BIGINT UNSIGNED NULL,
 useful_life_months SMALLINT UNSIGNED NULL,
 depreciation_method VARCHAR(40) NULL,
 depreciation_frequency VARCHAR(40) NULL,
 created_by BIGINT UNSIGNED NOT NULL,
 updated_by BIGINT UNSIGNED NULL,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 UNIQUE KEY uq_accounting_fixed_asset_code(asset_code),
 KEY idx_accounting_fixed_asset_acquisition(acquisition_movement_id),
 KEY idx_accounting_fixed_asset_agency(agency_id),
 CONSTRAINT chk_accounting_fixed_asset_values CHECK(quantity>0 AND acquisition_value>0 AND depreciable_base>=0 AND residual_value>=0 AND depreciable_base+residual_value<=acquisition_value),
 CONSTRAINT fk_accounting_fixed_asset_acquisition FOREIGN KEY(acquisition_movement_id) REFERENCES internal_stock_movements(id) ON DELETE RESTRICT,
 CONSTRAINT fk_accounting_fixed_asset_agency FOREIGN KEY(agency_id) REFERENCES agencies(id) ON DELETE RESTRICT,
 CONSTRAINT fk_accounting_fixed_asset_asset_account FOREIGN KEY(asset_account_id) REFERENCES accounting_accounts(id) ON DELETE RESTRICT,
 CONSTRAINT fk_accounting_fixed_asset_depreciation_account FOREIGN KEY(depreciation_account_id) REFERENCES accounting_accounts(id) ON DELETE RESTRICT,
 CONSTRAINT fk_accounting_fixed_asset_expense_account FOREIGN KEY(expense_account_id) REFERENCES accounting_accounts(id) ON DELETE RESTRICT,
 CONSTRAINT fk_accounting_fixed_asset_creator FOREIGN KEY(created_by) REFERENCES users(id) ON DELETE RESTRICT,
 CONSTRAINT fk_accounting_fixed_asset_updater FOREIGN KEY(updated_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;
