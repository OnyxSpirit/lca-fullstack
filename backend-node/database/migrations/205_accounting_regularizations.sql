-- Métadonnées de régularisation ; les écritures et contrepassations restent gérées par le moteur existant.
CREATE TABLE accounting_regularizations (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 agency_id BIGINT UNSIGNED NOT NULL,
 entry_id BIGINT UNSIGNED NOT NULL,
 kind ENUM('PREPAID_EXPENSE','DEFERRED_REVENUE','ACCRUED_EXPENSE','ACCRUED_REVENUE') NOT NULL,
 service_start DATE NOT NULL,
 service_end DATE NOT NULL,
 planned_reversal_date DATE NOT NULL,
 explanation VARCHAR(500) NOT NULL,
 created_by BIGINT UNSIGNED NOT NULL,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE KEY uq_accounting_regularization_entry(entry_id),
 KEY idx_accounting_regularization_scope(agency_id,planned_reversal_date),
 CONSTRAINT chk_accounting_regularization_dates CHECK(service_start<=service_end AND planned_reversal_date>=service_start),
 CONSTRAINT fk_accounting_regularization_agency FOREIGN KEY(agency_id) REFERENCES agencies(id),
 CONSTRAINT fk_accounting_regularization_entry FOREIGN KEY(entry_id) REFERENCES accounting_entries(id),
 CONSTRAINT fk_accounting_regularization_creator FOREIGN KEY(created_by) REFERENCES users(id)
) ENGINE=InnoDB;
