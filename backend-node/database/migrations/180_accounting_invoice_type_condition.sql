-- Le type de facture est conservé sur le document source et peut distinguer
-- les schémas de vente sans analyser un libellé libre.
ALTER TABLE accounting_schemes
  ADD COLUMN condition_invoice_type ENUM('vehicle','workshop','parts','accessories','other','manual') NULL AFTER condition_direction;
