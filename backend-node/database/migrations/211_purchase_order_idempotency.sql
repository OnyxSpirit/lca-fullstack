-- Les commandes historiques restent inchangées : leur clé est inconnue.
ALTER TABLE purchase_orders
  ADD COLUMN idempotency_key VARCHAR(64) NULL AFTER created_by,
  ADD UNIQUE KEY uq_purchase_order_request (created_by,idempotency_key);
