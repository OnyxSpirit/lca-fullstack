-- Constats physiques rattachés au registre comptable existant.
-- Aucune affectation historique n'est déduite ni réécrite.
CREATE TABLE accounting_fixed_asset_inventories (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 fixed_asset_id BIGINT UNSIGNED NOT NULL,
 agency_id BIGINT UNSIGNED NOT NULL,
 inventory_date DATE NOT NULL,
 reference VARCHAR(120) NOT NULL,
 expected_quantity DECIMAL(12,3) NOT NULL,
 assigned_quantity DECIMAL(12,3) NOT NULL,
 counted_quantity DECIMAL(12,3) NOT NULL,
 location VARCHAR(255) NOT NULL,
 condition_code ENUM('GOOD','DAMAGED','MISSING') NOT NULL,
 notes VARCHAR(1000) NULL,
 recorded_by BIGINT UNSIGNED NOT NULL,
 recorded_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE KEY uq_asset_inventory_reference(fixed_asset_id,reference),
 KEY idx_asset_inventory_agency(agency_id,inventory_date),
 CONSTRAINT chk_asset_inventory_quantity CHECK(counted_quantity>=0 AND expected_quantity>=0 AND assigned_quantity>=0),
 CONSTRAINT fk_asset_inventory_asset FOREIGN KEY(fixed_asset_id) REFERENCES accounting_fixed_assets(id) ON DELETE RESTRICT,
 CONSTRAINT fk_asset_inventory_agency FOREIGN KEY(agency_id) REFERENCES agencies(id) ON DELETE RESTRICT,
 CONSTRAINT fk_asset_inventory_recorder FOREIGN KEY(recorded_by) REFERENCES users(id) ON DELETE RESTRICT
) ENGINE=InnoDB;
