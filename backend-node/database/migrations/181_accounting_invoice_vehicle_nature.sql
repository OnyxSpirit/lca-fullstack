-- La nature commerciale est figée par ligne à l'émission des nouvelles factures.
-- Les factures antérieures restent NULL : aucune nature n'est devinée après coup.
ALTER TABLE invoice_items
  ADD COLUMN vehicle_nature_snapshot ENUM('NEW','USED') NULL AFTER vehicle_id;

-- Les conditions restent facultatives pour conserver les schémas publiés.
ALTER TABLE accounting_schemes
  ADD COLUMN condition_vehicle_nature ENUM('NEW','USED','MIXED') NULL AFTER condition_invoice_type,
  ADD COLUMN condition_invoice_origin ENUM('STANDARD','DELIVERY_COMPLEMENT') NULL AFTER condition_vehicle_nature;

-- Les factures mixtes peuvent ventiler les deux natures vers des comptes distincts.
ALTER TABLE accounting_scheme_lines
  MODIFY COLUMN amount_component ENUM('TOTAL','SUBTOTAL','TAX','AMOUNT','VEHICLE_HT','PART_HT','ACCESSORY_HT','LABOR_HT','DIAGNOSTIC_HT','DELIVERY_HT','OTHER_HT','VEHICLE_NEW_HT','VEHICLE_USED_HT') NOT NULL;
