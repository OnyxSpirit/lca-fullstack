-- Lettrage et affectation analytique explicites, sans reprise implicite des historiques.
ALTER TABLE accounting_entry_lines
 ADD COLUMN due_date DATE NULL AFTER currency_code,
 ADD KEY idx_accounting_line_due(due_date,account_id);

CREATE TABLE accounting_match_batches (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 agency_id BIGINT UNSIGNED NOT NULL,
 account_id BIGINT UNSIGNED NOT NULL,
 third_party_type ENUM('CUSTOMER','SUPPLIER') NOT NULL,
 third_party_id VARCHAR(100) NOT NULL,
 debit_line_id BIGINT UNSIGNED NOT NULL,
 credit_line_id BIGINT UNSIGNED NOT NULL,
 amount DECIMAL(19,2) NOT NULL,
 reason VARCHAR(500) NOT NULL,
 created_by BIGINT UNSIGNED NOT NULL,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 undone_by BIGINT UNSIGNED NULL,
 undone_at DATETIME NULL,
 undo_reason VARCHAR(500) NULL,
 KEY idx_accounting_match_debit(debit_line_id,undone_at),
 KEY idx_accounting_match_credit(credit_line_id,undone_at),
 KEY idx_accounting_match_scope(agency_id,third_party_type,third_party_id),
 CONSTRAINT chk_accounting_match_amount CHECK(amount>0),
 CONSTRAINT fk_accounting_match_agency FOREIGN KEY(agency_id) REFERENCES agencies(id),
 CONSTRAINT fk_accounting_match_account FOREIGN KEY(account_id) REFERENCES accounting_accounts(id),
 CONSTRAINT fk_accounting_match_debit FOREIGN KEY(debit_line_id) REFERENCES accounting_entry_lines(id),
 CONSTRAINT fk_accounting_match_credit FOREIGN KEY(credit_line_id) REFERENCES accounting_entry_lines(id),
 CONSTRAINT fk_accounting_match_creator FOREIGN KEY(created_by) REFERENCES users(id),
 CONSTRAINT fk_accounting_match_undoer FOREIGN KEY(undone_by) REFERENCES users(id)
) ENGINE=InnoDB;

CREATE TABLE accounting_analytic_axes (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 agency_id BIGINT UNSIGNED NOT NULL,
 code VARCHAR(40) NOT NULL,
 label VARCHAR(160) NOT NULL,
 is_active BOOLEAN NOT NULL DEFAULT TRUE,
 created_by BIGINT UNSIGNED NOT NULL,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE KEY uq_accounting_analytic_axis(agency_id,code),
 CONSTRAINT fk_accounting_analytic_axis_agency FOREIGN KEY(agency_id) REFERENCES agencies(id),
 CONSTRAINT fk_accounting_analytic_axis_creator FOREIGN KEY(created_by) REFERENCES users(id)
) ENGINE=InnoDB;

CREATE TABLE accounting_analytic_values (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 axis_id BIGINT UNSIGNED NOT NULL,
 code VARCHAR(40) NOT NULL,
 label VARCHAR(160) NOT NULL,
 is_active BOOLEAN NOT NULL DEFAULT TRUE,
 UNIQUE KEY uq_accounting_analytic_value(axis_id,code),
 CONSTRAINT fk_accounting_analytic_value_axis FOREIGN KEY(axis_id) REFERENCES accounting_analytic_axes(id)
) ENGINE=InnoDB;

CREATE TABLE accounting_analytic_allocations (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 line_id BIGINT UNSIGNED NOT NULL,
 value_id BIGINT UNSIGNED NOT NULL,
 amount DECIMAL(19,2) NOT NULL,
 created_by BIGINT UNSIGNED NOT NULL,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE KEY uq_accounting_analytic_line_value(line_id,value_id),
 CONSTRAINT chk_accounting_analytic_amount CHECK(amount>0),
 CONSTRAINT fk_accounting_analytic_line FOREIGN KEY(line_id) REFERENCES accounting_entry_lines(id),
 CONSTRAINT fk_accounting_analytic_value FOREIGN KEY(value_id) REFERENCES accounting_analytic_values(id),
 CONSTRAINT fk_accounting_analytic_creator FOREIGN KEY(created_by) REFERENCES users(id)
) ENGINE=InnoDB;
