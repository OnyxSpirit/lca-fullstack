-- La date de valeur peut être la seule date portée par un relevé.
-- Les dates d'opération historiques restent intactes ; une date absente demeure NULL.
ALTER TABLE bank_statement_lines
  MODIFY COLUMN operation_date DATE NULL,
  ADD CONSTRAINT chk_bank_line_at_least_one_date CHECK (operation_date IS NOT NULL OR value_date IS NOT NULL);
