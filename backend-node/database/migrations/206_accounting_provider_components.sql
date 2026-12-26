-- Composante de retenue des prestataires ; le choix des comptes reste dans les schémas configurés.
ALTER TABLE accounting_scheme_lines
 MODIFY COLUMN amount_component ENUM('TOTAL','SUBTOTAL','TAX','AMOUNT','VEHICLE_HT','PART_HT','ACCESSORY_HT','LABOR_HT','DIAGNOSTIC_HT','DELIVERY_HT','OTHER_HT','VEHICLE_NEW_HT','VEHICLE_USED_HT','GROSS','EMPLOYER_CONTRIBUTION','NET_PAYABLE','SOCIAL_PAYABLE','LEAVE_DEDUCTION','WITHHOLDING') NOT NULL;
