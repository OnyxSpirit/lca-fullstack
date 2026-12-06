-- Suppression logique : les instantanés, pièces et historiques demeurent intacts.
ALTER TABLE bank_statements
 ADD COLUMN deleted_at DATETIME NULL AFTER cancelled_at,
 ADD COLUMN deleted_by BIGINT UNSIGNED NULL AFTER deleted_at,
 ADD CONSTRAINT fk_bank_statement_deleter FOREIGN KEY(deleted_by) REFERENCES users(id) ON DELETE RESTRICT;

ALTER TABLE hr_remunerations
 ADD COLUMN deleted_at DATETIME NULL AFTER cancelled_at,
 ADD COLUMN deleted_by BIGINT UNSIGNED NULL AFTER deleted_at,
 ADD CONSTRAINT fk_hr_remuneration_deleter FOREIGN KEY(deleted_by) REFERENCES users(id) ON DELETE RESTRICT;
