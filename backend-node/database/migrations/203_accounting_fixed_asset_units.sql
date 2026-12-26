-- Identités physiques explicites, sans attribution rétroactive aux affectations historiques.
CREATE TABLE accounting_fixed_asset_units (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 fixed_asset_id BIGINT UNSIGNED NOT NULL,
 agency_id BIGINT UNSIGNED NOT NULL,
 unit_code VARCHAR(80) NOT NULL,
 serial_number VARCHAR(120) NULL,
 registered_by BIGINT UNSIGNED NOT NULL,
 registered_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE KEY uq_fixed_asset_unit_code(unit_code),
 KEY idx_fixed_asset_units_asset(fixed_asset_id,id),
 CONSTRAINT fk_fixed_asset_unit_asset FOREIGN KEY(fixed_asset_id) REFERENCES accounting_fixed_assets(id) ON DELETE RESTRICT,
 CONSTRAINT fk_fixed_asset_unit_agency FOREIGN KEY(agency_id) REFERENCES agencies(id) ON DELETE RESTRICT,
 CONSTRAINT fk_fixed_asset_unit_creator FOREIGN KEY(registered_by) REFERENCES users(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

ALTER TABLE internal_stock_assignments
 ADD COLUMN fixed_asset_unit_id BIGINT UNSIGNED NULL AFTER fixed_asset_id,
 ADD COLUMN active_fixed_asset_unit_id BIGINT UNSIGNED NULL AFTER fixed_asset_unit_id,
 ADD UNIQUE KEY uq_stock_assignment_active_unit(active_fixed_asset_unit_id),
 ADD KEY idx_stock_assignment_unit(fixed_asset_unit_id),
 ADD CONSTRAINT fk_stock_assignment_unit FOREIGN KEY(fixed_asset_unit_id) REFERENCES accounting_fixed_asset_units(id) ON DELETE RESTRICT,
 ADD CONSTRAINT chk_stock_assignment_active_unit CHECK(active_fixed_asset_unit_id IS NULL OR active_fixed_asset_unit_id=fixed_asset_unit_id);
