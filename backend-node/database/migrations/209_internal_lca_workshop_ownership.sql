-- Le propriétaire de chaque dossier est figé : les dossiers historiques restent commerciaux.
ALTER TABLE service_diagnostics
  MODIFY customer_id BIGINT UNSIGNED NULL,
  ADD COLUMN intervention_owner ENUM('CUSTOMER','LCA') NOT NULL DEFAULT 'CUSTOMER' AFTER customer_id,
  ADD COLUMN origin_service ENUM('STOCK_VNVO','SAV_ATELIER') NULL AFTER intervention_owner,
  ADD COLUMN returned_to_stock_at DATETIME NULL AFTER origin_service,
  ADD COLUMN internal_reception_key VARCHAR(64) NULL AFTER returned_to_stock_at,
  ADD COLUMN internal_reception_position SMALLINT UNSIGNED NULL AFTER internal_reception_key,
  ADD CONSTRAINT chk_service_diagnostic_owner_customer CHECK (
    (intervention_owner='CUSTOMER' AND customer_id IS NOT NULL) OR
    (intervention_owner='LCA' AND customer_id IS NULL)
  ),
  ADD INDEX idx_service_diagnostic_internal_vehicle (vehicle_id,intervention_owner,returned_to_stock_at);

ALTER TABLE service_diagnostics
  ADD CONSTRAINT chk_service_diagnostic_internal_reception CHECK (
    (internal_reception_key IS NULL AND internal_reception_position IS NULL) OR
    (intervention_owner='LCA' AND internal_reception_key IS NOT NULL AND internal_reception_position IS NOT NULL)
  ),
  ADD UNIQUE KEY uq_service_diagnostic_internal_reception (agency_id,created_by,internal_reception_key,internal_reception_position);

ALTER TABLE repair_orders
  MODIFY customer_id BIGINT UNSIGNED NULL,
  ADD COLUMN intervention_owner ENUM('CUSTOMER','LCA') NOT NULL DEFAULT 'CUSTOMER' AFTER customer_id,
  ADD COLUMN origin_service ENUM('STOCK_VNVO','SAV_ATELIER') NULL AFTER intervention_owner,
  ADD COLUMN returned_to_stock_at DATETIME NULL AFTER origin_service,
  ADD CONSTRAINT chk_repair_order_owner_customer CHECK (
    (intervention_owner='CUSTOMER' AND customer_id IS NOT NULL) OR
    (intervention_owner='LCA' AND customer_id IS NULL)
  ),
  ADD INDEX idx_repair_order_internal_vehicle (vehicle_id,intervention_owner,returned_to_stock_at);
