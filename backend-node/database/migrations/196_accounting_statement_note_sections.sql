-- Configurable note sections complement existing account mappings without backfilling old runs.
CREATE TABLE accounting_statement_note_sections(
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 template_id BIGINT UNSIGNED NOT NULL,
 code VARCHAR(60) NOT NULL,
 label VARCHAR(255) NOT NULL,
 source_kind ENUM('ACCOUNT_BALANCE','MANUAL') NOT NULL,
 is_required BOOLEAN NOT NULL DEFAULT TRUE,
 reference_source VARCHAR(500) NULL,
 display_order INT UNSIGNED NOT NULL,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 UNIQUE KEY uq_accounting_note_section_code(template_id,code),
 KEY idx_accounting_note_section_order(template_id,display_order,id),
 CONSTRAINT fk_accounting_note_section_template FOREIGN KEY(template_id) REFERENCES accounting_statement_templates(id) ON DELETE RESTRICT
);
