-- Nouveaux comptes et routes uniquement ; aucune reprise des paiements ou transferts historiques.
CREATE TABLE sav_transit_accounts (
  agency_id BIGINT UNSIGNED NOT NULL,
  treasury_account_id BIGINT UNSIGNED NOT NULL,
  configured_by BIGINT UNSIGNED NOT NULL,
  configured_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (agency_id),
  UNIQUE KEY uq_sav_transit_account (treasury_account_id),
  CONSTRAINT fk_sav_transit_account_agency FOREIGN KEY (agency_id) REFERENCES agencies(id) ON DELETE RESTRICT,
  CONSTRAINT fk_sav_transit_account_treasury FOREIGN KEY (treasury_account_id) REFERENCES treasury_accounts(id) ON DELETE RESTRICT,
  CONSTRAINT fk_sav_transit_account_actor FOREIGN KEY (configured_by) REFERENCES users(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE sav_transit_receipts (
  payment_id BIGINT UNSIGNED NOT NULL,
  agency_id BIGINT UNSIGNED NOT NULL,
  treasury_movement_id BIGINT UNSIGNED NOT NULL,
  PRIMARY KEY (payment_id),
  UNIQUE KEY uq_sav_transit_receipt_movement (treasury_movement_id),
  KEY idx_sav_transit_receipt_agency (agency_id,payment_id),
  CONSTRAINT fk_sav_transit_receipt_payment FOREIGN KEY (payment_id) REFERENCES payments(id) ON DELETE RESTRICT,
  CONSTRAINT fk_sav_transit_receipt_agency FOREIGN KEY (agency_id) REFERENCES agencies(id) ON DELETE RESTRICT,
  CONSTRAINT fk_sav_transit_receipt_movement FOREIGN KEY (treasury_movement_id) REFERENCES treasury_movements(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE sav_transit_allocations (
  transfer_id BIGINT UNSIGNED NOT NULL,
  payment_id BIGINT UNSIGNED NOT NULL,
  amount DECIMAL(15,2) NOT NULL,
  PRIMARY KEY (transfer_id,payment_id),
  KEY idx_sav_transit_allocation_payment (payment_id,transfer_id),
  CONSTRAINT chk_sav_transit_allocation_amount CHECK (amount > 0),
  CONSTRAINT fk_sav_transit_allocation_transfer FOREIGN KEY (transfer_id) REFERENCES sav_transit_transfers(id) ON DELETE RESTRICT,
  CONSTRAINT fk_sav_transit_allocation_receipt FOREIGN KEY (payment_id) REFERENCES sav_transit_receipts(payment_id) ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE sav_transit_recoveries (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  transfer_id BIGINT UNSIGNED NOT NULL,
  payment_id BIGINT UNSIGNED NOT NULL,
  treasury_transfer_id BIGINT UNSIGNED NOT NULL,
  event_kind ENUM('REFUND','CANCELLATION') NOT NULL,
  event_key VARCHAR(120) NOT NULL,
  amount DECIMAL(15,2) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_sav_transit_recovery_posting (treasury_transfer_id),
  UNIQUE KEY uq_sav_transit_recovery_event (transfer_id,payment_id,event_kind,event_key),
  KEY idx_sav_transit_recovery_payment (payment_id,transfer_id),
  CONSTRAINT chk_sav_transit_recovery_amount CHECK (amount > 0),
  CONSTRAINT fk_sav_transit_recovery_allocation FOREIGN KEY (transfer_id,payment_id) REFERENCES sav_transit_allocations(transfer_id,payment_id) ON DELETE RESTRICT,
  CONSTRAINT fk_sav_transit_recovery_posting FOREIGN KEY (treasury_transfer_id) REFERENCES treasury_transfers(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

-- La destination réelle est explicite par agence, service et moyen. Aucun défaut implicite.
CREATE TABLE operational_payment_routes (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  agency_id BIGINT UNSIGNED NOT NULL,
  domain ENUM('SAV','PARTS') NOT NULL,
  payment_method_id BIGINT UNSIGNED NOT NULL,
  treasury_account_id BIGINT UNSIGNED NOT NULL,
  custody ENUM('SERVICE','CENTRAL') NOT NULL,
  fund_kind ENUM('CASH','CHEQUE','ELECTRONIC','BANK','OTHER') NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  configured_by BIGINT UNSIGNED NOT NULL,
  configured_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_operational_payment_route (agency_id,domain,payment_method_id),
  KEY idx_operational_payment_account (treasury_account_id,agency_id,domain),
  CONSTRAINT fk_operational_payment_route_agency FOREIGN KEY (agency_id) REFERENCES agencies(id) ON DELETE RESTRICT,
  CONSTRAINT fk_operational_payment_route_method FOREIGN KEY (payment_method_id) REFERENCES payment_methods(id) ON DELETE RESTRICT,
  CONSTRAINT fk_operational_payment_route_account FOREIGN KEY (treasury_account_id) REFERENCES treasury_accounts(id) ON DELETE RESTRICT,
  CONSTRAINT fk_operational_payment_route_actor FOREIGN KEY (configured_by) REFERENCES users(id) ON DELETE RESTRICT,
  CONSTRAINT chk_operational_cash_custody CHECK (fund_kind <> 'CASH' OR custody = 'SERVICE')
) ENGINE=InnoDB;

-- Les mouvements financiers restent dans treasury_movements. Cette table lie les deux temps
-- d'un transfert opérationnel sans fabriquer un treasury_transfer à deux jambes simultanées.
CREATE TABLE operational_transfer_postings (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  domain ENUM('SAV','PARTS') NOT NULL,
  transfer_id BIGINT UNSIGNED NOT NULL,
  agency_id BIGINT UNSIGNED NOT NULL,
  payment_method_id BIGINT UNSIGNED NOT NULL,
  source_account_id BIGINT UNSIGNED NOT NULL,
  destination_account_id BIGINT UNSIGNED NOT NULL,
  departure_movement_id BIGINT UNSIGNED NOT NULL,
  receipt_movement_id BIGINT UNSIGNED NULL,
  return_movement_id BIGINT UNSIGNED NULL,
  amount DECIMAL(15,2) NOT NULL,
  currency_code CHAR(3) NOT NULL,
  status ENUM('EN_ATTENTE_RECEPTION','CONFIRME','ANNULE') NOT NULL DEFAULT 'EN_ATTENTE_RECEPTION',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  decided_at DATETIME NULL,
  UNIQUE KEY uq_operational_transfer_source (domain,transfer_id),
  UNIQUE KEY uq_operational_transfer_departure (departure_movement_id),
  UNIQUE KEY uq_operational_transfer_receipt (receipt_movement_id),
  UNIQUE KEY uq_operational_transfer_return (return_movement_id),
  KEY idx_operational_transfer_agency (agency_id,status,created_at),
  CONSTRAINT fk_operational_transfer_agency FOREIGN KEY (agency_id) REFERENCES agencies(id) ON DELETE RESTRICT,
  CONSTRAINT fk_operational_transfer_method FOREIGN KEY (payment_method_id) REFERENCES payment_methods(id) ON DELETE RESTRICT,
  CONSTRAINT fk_operational_transfer_source_account FOREIGN KEY (source_account_id) REFERENCES treasury_accounts(id) ON DELETE RESTRICT,
  CONSTRAINT fk_operational_transfer_destination_account FOREIGN KEY (destination_account_id) REFERENCES treasury_accounts(id) ON DELETE RESTRICT,
  CONSTRAINT fk_operational_transfer_departure FOREIGN KEY (departure_movement_id) REFERENCES treasury_movements(id) ON DELETE RESTRICT,
  CONSTRAINT fk_operational_transfer_receipt FOREIGN KEY (receipt_movement_id) REFERENCES treasury_movements(id) ON DELETE RESTRICT,
  CONSTRAINT fk_operational_transfer_return FOREIGN KEY (return_movement_id) REFERENCES treasury_movements(id) ON DELETE RESTRICT,
  CONSTRAINT chk_operational_transfer_amount CHECK (amount > 0),
  CONSTRAINT chk_operational_transfer_accounts CHECK (source_account_id <> destination_account_id),
  CONSTRAINT chk_operational_transfer_status CHECK (
    (status='EN_ATTENTE_RECEPTION' AND receipt_movement_id IS NULL AND return_movement_id IS NULL) OR
    (status='CONFIRME' AND receipt_movement_id IS NOT NULL AND return_movement_id IS NULL) OR
    (status='ANNULE' AND receipt_movement_id IS NULL AND return_movement_id IS NOT NULL)
  )
) ENGINE=InnoDB;

-- Le justificatif et la nature métier sont liés à une sortie du journal Treasury.
CREATE TABLE operational_expenses (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  agency_id BIGINT UNSIGNED NOT NULL,
  domain ENUM('SAV','PARTS') NOT NULL,
  treasury_account_id BIGINT UNSIGNED NOT NULL,
  payment_method_id BIGINT UNSIGNED NOT NULL,
  amount DECIMAL(15,2) NOT NULL,
  nature VARCHAR(120) NOT NULL,
  beneficiary VARCHAR(255) NOT NULL,
  reason VARCHAR(1000) NOT NULL,
  notes TEXT NULL,
  reference VARCHAR(100) NOT NULL,
  idempotency_key VARCHAR(120) NOT NULL,
  document_id BIGINT UNSIGNED NOT NULL,
  treasury_movement_id BIGINT UNSIGNED NOT NULL,
  created_by BIGINT UNSIGNED NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_operational_expense_key (agency_id,domain,idempotency_key),
  UNIQUE KEY uq_operational_expense_reference (reference),
  UNIQUE KEY uq_operational_expense_document (document_id),
  UNIQUE KEY uq_operational_expense_movement (treasury_movement_id),
  KEY idx_operational_expense_agency (agency_id,domain,created_at),
  CONSTRAINT fk_operational_expense_agency FOREIGN KEY (agency_id) REFERENCES agencies(id) ON DELETE RESTRICT,
  CONSTRAINT fk_operational_expense_account FOREIGN KEY (treasury_account_id) REFERENCES treasury_accounts(id) ON DELETE RESTRICT,
  CONSTRAINT fk_operational_expense_method FOREIGN KEY (payment_method_id) REFERENCES payment_methods(id) ON DELETE RESTRICT,
  CONSTRAINT fk_operational_expense_document FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE RESTRICT,
  CONSTRAINT fk_operational_expense_movement FOREIGN KEY (treasury_movement_id) REFERENCES treasury_movements(id) ON DELETE RESTRICT,
  CONSTRAINT fk_operational_expense_actor FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE RESTRICT,
  CONSTRAINT chk_operational_expense_amount CHECK (amount > 0)
) ENGINE=InnoDB;

INSERT IGNORE INTO permissions(module,action,code,name,group_name,description,is_active) VALUES
('service','update','service.transit.configure','Configurer la caisse SAV','SAV & Atelier','Configurer le compte opérationnel SAV de l’agence',TRUE),
('service','create','service.transit.expense','Décaisser depuis la caisse SAV','SAV & Atelier','Effectuer une dépense justifiée depuis les fonds SAV',TRUE),
('parts','create','parts.sale.collect','Encaisser une facture Magasin','Pièces & Stocks','Enregistrer les règlements des ventes directes de pièces de l’agence',TRUE),
('parts','create','parts.transit.expense','Décaisser depuis la caisse Magasin','Pièces & Stocks','Effectuer une dépense justifiée depuis les fonds Magasin',TRUE);

-- Le lien financier des nouveaux transferts est dans operational_transfer_postings ;
-- les transferts Magasin historiques confirment déjà un treasury_transfer_id.
ALTER TABLE parts_transit_transfers
  DROP CHECK chk_parts_transit_transfer_posting,
  ADD CONSTRAINT chk_parts_transit_transfer_pending CHECK (status <> 'EN_ATTENTE_RECEPTION' OR treasury_transfer_id IS NULL);
