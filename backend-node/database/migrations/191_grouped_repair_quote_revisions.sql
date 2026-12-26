-- Les devis globaux historiques restent en révision 1 ; leurs archives demeurent intactes.
ALTER TABLE service_reception_groups
  ADD COLUMN quotation_revision INT UNSIGNED NOT NULL DEFAULT 1 AFTER quotation_number;
