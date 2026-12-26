-- Une nouvelle émission conserve l'archive et la référence du devis SAV précédent.
-- Les diagnostics historiques émis correspondent à la révision 1.
ALTER TABLE service_diagnostics
  ADD COLUMN quotation_revision INT UNSIGNED NOT NULL DEFAULT 1 AFTER quotation_number;
