-- Le référentiel contractuel commun porte désormais les paramètres des modèles prestataires.
-- Les modèles historiques restent sans valeurs par défaut inventées.
ALTER TABLE employee_contract_types
 ADD COLUMN provider_service_subject VARCHAR(190) NULL,
 ADD COLUMN provider_duration_value SMALLINT UNSIGNED NULL,
 ADD COLUMN provider_duration_unit ENUM('DAY','MONTH','YEAR') NULL,
 ADD COLUMN provider_compensation_mode ENUM('PERIODIC','FIXED','INSTALLMENTS') NULL,
 ADD COLUMN provider_periodicity ENUM('MONTHLY','QUARTERLY','YEARLY') NULL,
 ADD COLUMN provider_contractual_amount DECIMAL(15,2) NULL,
 ADD COLUMN provider_payment_terms TEXT NULL,
 ADD COLUMN provider_special_conditions TEXT NULL,
 ADD COLUMN provider_installments_template JSON NULL,
 DROP CHECK chk_contract_type_duration,
 ADD CONSTRAINT chk_contract_type_duration CHECK (
  (duration_kind='INDEFINITE' AND standard_duration_months IS NULL AND provider_duration_value IS NULL AND provider_duration_unit IS NULL)
  OR (duration_kind='FIXED_TERM' AND (
   (standard_duration_months IS NOT NULL AND standard_duration_months BETWEEN 1 AND 600 AND provider_duration_value IS NULL AND provider_duration_unit IS NULL)
   OR (standard_duration_months IS NULL AND provider_duration_value IS NOT NULL AND provider_duration_value BETWEEN 1 AND 600 AND provider_duration_unit IS NOT NULL)
  ))
 ),
 ADD CONSTRAINT chk_provider_model_compensation CHECK (
  (provider_compensation_mode IS NULL AND provider_periodicity IS NULL AND provider_contractual_amount IS NULL)
  OR (provider_compensation_mode='PERIODIC' AND provider_periodicity IS NOT NULL AND provider_contractual_amount IS NOT NULL AND provider_contractual_amount>0)
  OR (provider_compensation_mode IN('FIXED','INSTALLMENTS') AND provider_periodicity IS NULL AND provider_contractual_amount IS NOT NULL AND provider_contractual_amount>0)
 );

CREATE TABLE provider_contract_type_document_requirements (
 contract_type_id BIGINT UNSIGNED NOT NULL,
 document_type_id BIGINT UNSIGNED NOT NULL,
 required_stage ENUM('ACTIVATION','PAYMENT') NOT NULL,
 is_required BOOLEAN NOT NULL DEFAULT TRUE,
 PRIMARY KEY(contract_type_id,document_type_id,required_stage),
 CONSTRAINT fk_provider_model_requirement_type FOREIGN KEY(contract_type_id) REFERENCES employee_contract_types(id) ON DELETE RESTRICT,
 CONSTRAINT fk_provider_model_requirement_document FOREIGN KEY(document_type_id) REFERENCES document_types(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

-- Les nouvelles attributions figent le nom documentaire ; les anciennes lignes restent inchangées.
ALTER TABLE provider_contract_document_requirements
 ADD COLUMN document_type_name_snapshot VARCHAR(120) NULL AFTER document_type_id;

ALTER TABLE provider_contracts
 ADD COLUMN duration_value_snapshot SMALLINT UNSIGNED NULL AFTER duration_months_snapshot,
 ADD COLUMN duration_unit_snapshot ENUM('DAY','MONTH','YEAR') NULL AFTER duration_value_snapshot;
