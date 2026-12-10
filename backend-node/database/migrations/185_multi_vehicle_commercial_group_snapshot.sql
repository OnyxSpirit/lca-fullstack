-- Une ligne émise de devis ou de pro forma conserve son prix commercial
-- unitaire, même lorsque ses centimes sont répartis entre plusieurs VIN.
-- Les lignes financières physiques et historiques restent inchangées.
ALTER TABLE sale_items
  ADD COLUMN commercial_group_ref VARCHAR(80) NULL AFTER source_proforma_item_id,
  ADD COLUMN commercial_unit_price DECIMAL(18,2) NULL AFTER commercial_group_ref,
  ADD KEY idx_sale_items_commercial_group (sale_id, commercial_group_ref);

-- La pro forma créée depuis une vente garde son snapshot commercial propre.
ALTER TABLE proforma_items
  ADD COLUMN commercial_group_ref VARCHAR(80) NULL AFTER commercial_model_id,
  ADD COLUMN commercial_unit_price DECIMAL(18,2) NULL AFTER commercial_group_ref;

-- Besoins exprimés en prospection, avant tout devis ou affectation de VIN.
ALTER TABLE leads
  ADD COLUMN vehicle_needs JSON NULL AFTER notes;
