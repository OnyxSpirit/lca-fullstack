-- Les services historiques conservent tax_mode NULL : leur prix demeure TTC
-- jusqu'à une modification explicite du catalogue. Aucune facture n'est touchée.
ALTER TABLE delivery_service_catalog
  ADD COLUMN tax_mode ENUM('TAXABLE','TAX_EXEMPT') NULL,
  ADD COLUMN tax_rate_snapshot DECIMAL(8,4) NULL,
  ADD CONSTRAINT chk_delivery_service_catalog_tax_choice CHECK (
    (tax_mode IS NULL AND tax_rate_snapshot IS NULL)
    OR (tax_mode='TAX_EXEMPT' AND tax_rate_snapshot=0)
    OR (tax_mode='TAXABLE' AND tax_rate_snapshot BETWEEN 0 AND 100)
  );
