-- Une seule facture client couvre les OR issus d'une réception groupée.
ALTER TABLE invoices
  ADD COLUMN service_reception_group_id BIGINT UNSIGNED NULL,
  ADD UNIQUE KEY uq_invoice_service_reception_group (service_reception_group_id),
  ADD CONSTRAINT fk_invoice_service_reception_group FOREIGN KEY (service_reception_group_id) REFERENCES service_reception_groups(id) ON DELETE RESTRICT;
