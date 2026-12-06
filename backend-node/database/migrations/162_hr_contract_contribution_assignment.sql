-- Référentiel contractuel commun : les modèles antérieurs ont été créés pour les salariés.
ALTER TABLE employee_contract_types
 ADD COLUMN applicability ENUM('EMPLOYEE','PROVIDER','BOTH') NOT NULL DEFAULT 'EMPLOYEE' AFTER description;

-- Les contrats prestataires historiques n'ont pas de modèle connu : les snapshots restent NULL.
ALTER TABLE provider_contracts
 ADD COLUMN contract_type_id BIGINT UNSIGNED NULL AFTER concession_id,
 ADD COLUMN type_name_snapshot VARCHAR(120) NULL AFTER contract_type_id,
 ADD COLUMN type_description_snapshot VARCHAR(500) NULL AFTER type_name_snapshot,
 ADD COLUMN duration_kind_snapshot ENUM('FIXED_TERM','INDEFINITE') NULL AFTER type_description_snapshot,
 ADD COLUMN duration_months_snapshot SMALLINT UNSIGNED NULL AFTER duration_kind_snapshot,
 ADD KEY idx_provider_contract_type (contract_type_id),
 ADD CONSTRAINT fk_provider_contract_type FOREIGN KEY (contract_type_id) REFERENCES employee_contract_types(id) ON DELETE RESTRICT;

-- NULL préserve les anciennes affectations : leur partie reste définie par contribution_side.
ALTER TABLE employee_contribution_assignments
 ADD COLUMN allocation_mode ENUM('EMPLOYEE','EMPLOYER','SHARED') NULL AFTER contribution_type_id,
 ADD COLUMN employee_share_percent DECIMAL(5,2) NULL AFTER allocation_mode;

-- Les paies antérieures conservent leurs snapshots historiques sans reclassification.
ALTER TABLE hr_remuneration_contributions
 ADD COLUMN allocation_mode_snapshot ENUM('EMPLOYEE','EMPLOYER','SHARED') NULL AFTER side_snapshot,
 ADD COLUMN employee_share_percent_snapshot DECIMAL(5,2) NULL AFTER allocation_mode_snapshot,
 ADD COLUMN employee_amount_snapshot DECIMAL(18,2) NULL AFTER amount_snapshot,
 ADD COLUMN employer_amount_snapshot DECIMAL(18,2) NULL AFTER employee_amount_snapshot;
