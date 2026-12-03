-- Dossier technique SAV : ajout sans reprise ni modification des diagnostics historiques.
ALTER TABLE service_diagnostics
  ADD COLUMN cause_status ENUM('CONFIRMED','SUSPECTED','UNDETERMINED') NULL AFTER diagnostic_results,
  ADD COLUMN cause_details TEXT NULL AFTER cause_status,
  ADD COLUMN technical_observations TEXT NULL AFTER recommendations;

ALTER TABLE service_diagnostic_items
  ADD COLUMN labor_rate_id BIGINT UNSIGNED NULL AFTER part_id,
  ADD COLUMN rate_code_snapshot VARCHAR(50) NULL AFTER labor_rate_id,
  ADD COLUMN rate_label_snapshot VARCHAR(150) NULL AFTER rate_code_snapshot,
  ADD CONSTRAINT fk_service_diagnostic_item_labor_rate FOREIGN KEY (labor_rate_id) REFERENCES workshop_labor_rates(id) ON DELETE RESTRICT;
