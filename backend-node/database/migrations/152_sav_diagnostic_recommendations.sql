-- Préconisations structurées du diagnostic : aucune reprise des textes historiques.
CREATE TABLE service_diagnostic_recommendations (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  diagnostic_id BIGINT UNSIGNED NOT NULL,
  kind ENUM('LABOR','PART','NOTE') NOT NULL,
  part_id BIGINT UNSIGNED NULL,
  labor_rate_id BIGINT UNSIGNED NULL,
  description VARCHAR(500) NOT NULL,
  quantity DECIMAL(12,2) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_sav_recommendation_diagnostic (diagnostic_id,id),
  CONSTRAINT fk_sav_recommendation_diagnostic FOREIGN KEY (diagnostic_id) REFERENCES service_diagnostics(id) ON DELETE RESTRICT,
  CONSTRAINT fk_sav_recommendation_part FOREIGN KEY (part_id) REFERENCES parts(id) ON DELETE RESTRICT,
  CONSTRAINT fk_sav_recommendation_labor_rate FOREIGN KEY (labor_rate_id) REFERENCES workshop_labor_rates(id) ON DELETE RESTRICT,
  CONSTRAINT ck_sav_recommendation_quantity CHECK (quantity IS NULL OR quantity>0)
) ENGINE=InnoDB;

ALTER TABLE service_diagnostic_items
  ADD COLUMN recommendation_id BIGINT UNSIGNED NULL AFTER labor_rate_id,
  ADD UNIQUE KEY uq_service_diagnostic_recommendation (diagnostic_id,recommendation_id),
  ADD CONSTRAINT fk_service_diagnostic_item_recommendation FOREIGN KEY (recommendation_id) REFERENCES service_diagnostic_recommendations(id) ON DELETE RESTRICT;
