-- Complète 174 sans réécrire les services historiques : les deux colonnes
-- fiscales restent soit toutes deux NULL, soit toutes deux renseignées.
ALTER TABLE delivery_service_catalog
  ADD CONSTRAINT chk_delivery_service_catalog_tax_pair CHECK (
    (tax_mode IS NULL AND tax_rate_snapshot IS NULL)
    OR (tax_mode IS NOT NULL AND tax_rate_snapshot IS NOT NULL)
  );
