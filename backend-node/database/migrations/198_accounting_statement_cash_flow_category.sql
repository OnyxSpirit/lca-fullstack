-- Optional classification of cash-flow mappings. Historical mappings remain unclassified.
ALTER TABLE accounting_statement_mappings
 ADD COLUMN cash_flow_category ENUM('OPERATING','INVESTING','FINANCING') NULL AFTER note_reference;
