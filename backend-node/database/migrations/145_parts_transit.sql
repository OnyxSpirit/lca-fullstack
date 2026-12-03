-- Transit distinct du SAV. Aucun encaissement historique n'est repris.
CREATE TABLE parts_transit_accounts (
  agency_id BIGINT UNSIGNED NOT NULL,
  treasury_account_id BIGINT UNSIGNED NOT NULL,
  configured_by BIGINT UNSIGNED NOT NULL,
  configured_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (agency_id),
  UNIQUE KEY uq_parts_transit_account (treasury_account_id),
  CONSTRAINT fk_parts_transit_account_agency FOREIGN KEY (agency_id) REFERENCES agencies(id) ON DELETE RESTRICT,
  CONSTRAINT fk_parts_transit_account_treasury FOREIGN KEY (treasury_account_id) REFERENCES treasury_accounts(id) ON DELETE RESTRICT,
  CONSTRAINT fk_parts_transit_account_actor FOREIGN KEY (configured_by) REFERENCES users(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE parts_transit_receipts (
  payment_id BIGINT UNSIGNED NOT NULL,
  agency_id BIGINT UNSIGNED NOT NULL,
  treasury_movement_id BIGINT UNSIGNED NOT NULL,
  PRIMARY KEY (payment_id),
  UNIQUE KEY uq_parts_transit_receipt_movement (treasury_movement_id),
  KEY idx_parts_transit_receipt_agency (agency_id, payment_id),
  CONSTRAINT fk_parts_transit_receipt_payment FOREIGN KEY (payment_id) REFERENCES payments(id) ON DELETE RESTRICT,
  CONSTRAINT fk_parts_transit_receipt_agency FOREIGN KEY (agency_id) REFERENCES agencies(id) ON DELETE RESTRICT,
  CONSTRAINT fk_parts_transit_receipt_movement FOREIGN KEY (treasury_movement_id) REFERENCES treasury_movements(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE parts_transit_transfers (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  agency_id BIGINT UNSIGNED NOT NULL,
  payment_method_id BIGINT UNSIGNED NOT NULL,
  destination_account_id BIGINT UNSIGNED NOT NULL,
  treasury_transfer_id BIGINT UNSIGNED NULL,
  transfer_number VARCHAR(60) NOT NULL,
  idempotency_key VARCHAR(120) NOT NULL,
  amount DECIMAL(15,2) NOT NULL,
  currency_code CHAR(3) NOT NULL,
  operation_kind ENUM('PHYSICAL_TRANSFER','ACCOUNTING_RECONCILIATION') NOT NULL,
  status ENUM('EN_ATTENTE_RECEPTION','CONFIRME','REFUSE','ANNULE') NOT NULL DEFAULT 'EN_ATTENTE_RECEPTION',
  reference VARCHAR(150) NULL,
  notes TEXT NULL,
  initiated_by BIGINT UNSIGNED NOT NULL,
  initiated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  decided_by BIGINT UNSIGNED NULL,
  decided_at DATETIME NULL,
  decision_reason VARCHAR(500) NULL,
  UNIQUE KEY uq_parts_transit_transfer_number (transfer_number),
  UNIQUE KEY uq_parts_transit_transfer_request (agency_id, idempotency_key),
  UNIQUE KEY uq_parts_transit_transfer_posting (treasury_transfer_id),
  KEY idx_parts_transit_transfer_balance (agency_id, payment_method_id, status),
  CONSTRAINT chk_parts_transit_amount CHECK (amount > 0),
  CONSTRAINT chk_parts_transit_transfer_posting CHECK ((status = 'CONFIRME') = (treasury_transfer_id IS NOT NULL)),
  CONSTRAINT fk_parts_transit_transfer_agency FOREIGN KEY (agency_id) REFERENCES agencies(id) ON DELETE RESTRICT,
  CONSTRAINT fk_parts_transit_transfer_method FOREIGN KEY (payment_method_id) REFERENCES payment_methods(id) ON DELETE RESTRICT,
  CONSTRAINT fk_parts_transit_transfer_destination FOREIGN KEY (destination_account_id) REFERENCES treasury_accounts(id) ON DELETE RESTRICT,
  CONSTRAINT fk_parts_transit_transfer_posting FOREIGN KEY (treasury_transfer_id) REFERENCES treasury_transfers(id) ON DELETE RESTRICT,
  CONSTRAINT fk_parts_transit_transfer_initiator FOREIGN KEY (initiated_by) REFERENCES users(id) ON DELETE RESTRICT,
  CONSTRAINT fk_parts_transit_transfer_decider FOREIGN KEY (decided_by) REFERENCES users(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE parts_transit_allocations (
  transfer_id BIGINT UNSIGNED NOT NULL,
  payment_id BIGINT UNSIGNED NOT NULL,
  amount DECIMAL(15,2) NOT NULL,
  PRIMARY KEY (transfer_id, payment_id),
  KEY idx_parts_transit_allocation_payment (payment_id, transfer_id),
  CONSTRAINT chk_parts_transit_allocation_amount CHECK (amount > 0),
  CONSTRAINT fk_parts_transit_allocation_transfer FOREIGN KEY (transfer_id) REFERENCES parts_transit_transfers(id) ON DELETE RESTRICT,
  CONSTRAINT fk_parts_transit_allocation_receipt FOREIGN KEY (payment_id) REFERENCES parts_transit_receipts(payment_id) ON DELETE RESTRICT
) ENGINE=InnoDB;

INSERT INTO permissions(module,action,code,name,group_name,description,is_active) VALUES
('parts','view','parts.transit.view','Voir la caisse de transit Magasin','Pièces & Stocks','Consulter les encaissements, les soldes et les transferts Magasin de l’agence active',TRUE),
('parts','create','parts.transit.initiate','Demander un transfert Magasin','Pièces & Stocks','Réserver des fonds pour un transfert du Magasin vers la trésorerie',TRUE),
('parts','approve','parts.transit.confirm','Confirmer un transfert Magasin','Pièces & Stocks','Confirmer le transfert des fonds vers le compte de destination',TRUE),
('parts','approve','parts.transit.resolve','Refuser ou annuler un transfert Magasin','Pièces & Stocks','Libérer les fonds d’un transfert en attente avec un motif',TRUE),
('parts','update','parts.transit.configure','Configurer la caisse de transit Magasin','Pièces & Stocks','Rattacher un compte de transit à l’agence active',TRUE)
ON DUPLICATE KEY UPDATE name=VALUES(name),group_name=VALUES(group_name),description=VALUES(description),is_active=VALUES(is_active);
