-- Les composantes sont calculées exclusivement à partir des lignes de facture
-- et rapprochées des montants conservés sur le document source.
ALTER TABLE accounting_scheme_lines
  MODIFY COLUMN amount_component ENUM('TOTAL','SUBTOTAL','TAX','AMOUNT','VEHICLE_HT','PART_HT','ACCESSORY_HT','LABOR_HT','DIAGNOSTIC_HT','DELIVERY_HT','OTHER_HT') NOT NULL;
