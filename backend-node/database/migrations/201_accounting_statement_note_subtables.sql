-- Additional named grids for one note section. Existing single-grid layouts and
-- historical statement runs remain unchanged.
CREATE TABLE accounting_statement_note_subtables (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 section_id BIGINT UNSIGNED NOT NULL,
 code VARCHAR(40) NOT NULL,
 label VARCHAR(160) NOT NULL,
 display_order INT UNSIGNED NOT NULL,
 columns JSON NOT NULL,
 UNIQUE KEY uq_accounting_statement_note_subtable_code(section_id,code),
 UNIQUE KEY uq_accounting_statement_note_subtable_order(section_id,display_order),
 CONSTRAINT fk_accounting_statement_note_subtable_section FOREIGN KEY(section_id) REFERENCES accounting_statement_note_sections(id) ON DELETE RESTRICT
);
