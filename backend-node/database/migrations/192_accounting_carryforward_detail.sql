-- Keep the third-party dimension on each opening line; an entry can include several parties.
ALTER TABLE accounting_entry_lines
 ADD COLUMN third_party_type ENUM('CUSTOMER','SUPPLIER','EMPLOYEE','OTHER') NULL,
 ADD COLUMN third_party_id VARCHAR(100) NULL,
 ADD COLUMN third_party_name VARCHAR(255) NULL,
 ADD KEY idx_accounting_line_third_party(account_id,third_party_type,third_party_id);

-- One balanced opening entry per agency and currency, linked to the existing run.
CREATE TABLE accounting_carryforward_entries(
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 run_id BIGINT UNSIGNED NOT NULL,
 agency_id BIGINT UNSIGNED NOT NULL,
 currency_code CHAR(3) NOT NULL,
 accounting_entry_id BIGINT UNSIGNED NOT NULL,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE KEY uq_accounting_carryforward_scope(run_id,agency_id,currency_code),
 UNIQUE KEY uq_accounting_carryforward_entry(accounting_entry_id),
 CONSTRAINT fk_accounting_carryforward_detail_run FOREIGN KEY(run_id) REFERENCES accounting_carryforward_runs(id) ON DELETE RESTRICT,
 CONSTRAINT fk_accounting_carryforward_detail_agency FOREIGN KEY(agency_id) REFERENCES agencies(id) ON DELETE RESTRICT,
 CONSTRAINT fk_accounting_carryforward_detail_entry FOREIGN KEY(accounting_entry_id) REFERENCES accounting_entries(id) ON DELETE RESTRICT
);
