-- Optional presentation metadata for detailed balance-sheet mappings.
-- Existing templates keep their current preparatory behavior until explicitly configured.
ALTER TABLE accounting_statement_mappings
 ADD COLUMN presentation_side ENUM('ASSET','LIABILITY') NULL,
 ADD COLUMN asset_component ENUM('GROSS','AMORTIZATION','IMPAIRMENT') NULL;
