-- Un destinataire saisi sur une pro forma ne devient client qu'après une
-- décision explicite lors de la vente. Les lignes historiques restent liées
-- à leur client existant et les archives émises ne sont pas retouchées.
ALTER TABLE proformas
  MODIFY COLUMN customer_id BIGINT UNSIGNED NULL,
  ADD COLUMN direct_recipient_snapshot JSON NULL AFTER customer_snapshot,
  ADD CONSTRAINT chk_proforma_recipient CHECK (
    customer_id IS NOT NULL OR direct_recipient_snapshot IS NOT NULL
  );
