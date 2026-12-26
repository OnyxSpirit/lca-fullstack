-- Optional source rules for SYSCOHADA normal cash-flow leaf lines.
-- Existing templates and runs remain unchanged.
CREATE TABLE accounting_statement_formula_lines (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 template_id BIGINT UNSIGNED NOT NULL,
 line_code VARCHAR(60) NOT NULL,
 note_reference VARCHAR(60) NULL,
 terms JSON NOT NULL,
 UNIQUE KEY uq_accounting_statement_formula_line(template_id,line_code),
 CONSTRAINT fk_accounting_statement_formula_template FOREIGN KEY(template_id) REFERENCES accounting_statement_templates(id) ON DELETE RESTRICT
);
