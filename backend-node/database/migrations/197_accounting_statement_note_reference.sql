-- Optional cross-reference to the related note in financial statement mappings.
-- Historical templates and generated runs keep their existing values.
ALTER TABLE accounting_statement_mappings
  ADD COLUMN note_reference VARCHAR(60) NULL AFTER asset_component;
