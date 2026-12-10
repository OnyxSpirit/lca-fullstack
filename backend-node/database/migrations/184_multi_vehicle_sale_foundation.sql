-- Un contrat de garantie demeure individuel au VIN, y compris lorsque plusieurs
-- véhicules appartiennent à la même vente. Les contrats historiques sont intacts.
ALTER TABLE vehicle_warranty_contracts
  DROP INDEX uk_vwc_sale,
  ADD UNIQUE KEY uq_vwc_sale_vehicle (sale_id, vehicle_id);

-- Une pro forma émise peut être reprise par une vente, sans modifier son contenu.
ALTER TABLE sales
  ADD COLUMN source_proforma_id BIGINT UNSIGNED NULL AFTER quotation_id,
  ADD UNIQUE KEY uq_sales_source_proforma (source_proforma_id),
  ADD CONSTRAINT fk_sales_source_proforma FOREIGN KEY (source_proforma_id)
    REFERENCES proformas(id) ON DELETE RESTRICT;

ALTER TABLE proformas
  ADD COLUMN source_sale_id BIGINT UNSIGNED NULL AFTER source_quotation_id,
  ADD UNIQUE KEY uq_proformas_source_sale (source_sale_id),
  ADD CONSTRAINT fk_proformas_source_sale FOREIGN KEY (source_sale_id)
    REFERENCES sales(id) ON DELETE RESTRICT;

-- La relation commerciale reste portée par sale_items. Chaque affectation
-- physique est une ligne de quantité 1, identifiée par son VIN propre.
ALTER TABLE sale_items
  ADD COLUMN commercial_model_id BIGINT UNSIGNED NULL AFTER vehicle_id,
  ADD COLUMN source_proforma_item_id BIGINT UNSIGNED NULL AFTER commercial_model_id,
  ADD KEY idx_sale_items_sale_model (sale_id, commercial_model_id),
  ADD CONSTRAINT fk_sale_item_commercial_model FOREIGN KEY (commercial_model_id)
    REFERENCES commercial_models(id) ON DELETE SET NULL,
  ADD CONSTRAINT fk_sale_item_source_proforma FOREIGN KEY (source_proforma_item_id)
    REFERENCES proforma_items(id) ON DELETE RESTRICT;
