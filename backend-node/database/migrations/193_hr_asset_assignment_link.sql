-- Historical assignments remain unclassified until an authorized reconciliation.
ALTER TABLE internal_stock_assignments
 ADD COLUMN fixed_asset_id BIGINT UNSIGNED NULL AFTER item_id,
 ADD KEY idx_stock_assignment_fixed_asset(fixed_asset_id,status),
 ADD CONSTRAINT fk_stock_assignment_fixed_asset FOREIGN KEY(fixed_asset_id) REFERENCES accounting_fixed_assets(id) ON DELETE RESTRICT;
