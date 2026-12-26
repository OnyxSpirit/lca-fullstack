-- Optional tabular layouts for notes in validated statement templates.
-- Existing note sections and historical statement runs remain unchanged.
CREATE TABLE accounting_statement_note_tables (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 section_id BIGINT UNSIGNED NOT NULL,
 columns JSON NOT NULL,
 UNIQUE KEY uq_accounting_statement_note_table_section(section_id),
 CONSTRAINT fk_accounting_statement_note_table_section FOREIGN KEY(section_id) REFERENCES accounting_statement_note_sections(id) ON DELETE RESTRICT
);
