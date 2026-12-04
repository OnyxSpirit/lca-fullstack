-- Une caisse de service est le compte Treasury réel ; aucun solde n'est recopié.
CREATE TABLE operational_cash_boxes (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  agency_id BIGINT UNSIGNED NOT NULL,
  domain ENUM('SAV','PARTS') NOT NULL,
  treasury_account_id BIGINT UNSIGNED NOT NULL,
  is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
  created_by BIGINT UNSIGNED NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  deleted_by BIGINT UNSIGNED NULL,
  deleted_at DATETIME NULL,
  UNIQUE KEY uq_operational_cash_account (treasury_account_id),
  KEY idx_operational_cash_scope (agency_id,domain,is_deleted),
  CONSTRAINT fk_operational_cash_agency FOREIGN KEY (agency_id) REFERENCES agencies(id) ON DELETE RESTRICT,
  CONSTRAINT fk_operational_cash_treasury FOREIGN KEY (treasury_account_id) REFERENCES treasury_accounts(id) ON DELETE RESTRICT,
  CONSTRAINT fk_operational_cash_creator FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE RESTRICT,
  CONSTRAINT fk_operational_cash_deleter FOREIGN KEY (deleted_by) REFERENCES users(id) ON DELETE RESTRICT,
  CONSTRAINT chk_operational_cash_deletion CHECK ((is_deleted=FALSE AND deleted_by IS NULL AND deleted_at IS NULL) OR (is_deleted=TRUE AND deleted_by IS NOT NULL AND deleted_at IS NOT NULL))
) ENGINE=InnoDB;

CREATE TABLE operational_cash_box_methods (
  cash_box_id BIGINT UNSIGNED NOT NULL,
  payment_method_id BIGINT UNSIGNED NOT NULL,
  PRIMARY KEY (cash_box_id,payment_method_id),
  KEY idx_operational_cash_method (payment_method_id,cash_box_id),
  CONSTRAINT fk_operational_cash_method_box FOREIGN KEY (cash_box_id) REFERENCES operational_cash_boxes(id) ON DELETE RESTRICT,
  CONSTRAINT fk_operational_cash_method_reference FOREIGN KEY (payment_method_id) REFERENCES payment_methods(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

-- Les comptes historiques restent les mêmes entités et leurs mouvements restent intacts.
INSERT INTO operational_cash_boxes(agency_id,domain,treasury_account_id,created_by)
  SELECT agency_id,'SAV',treasury_account_id,configured_by FROM sav_transit_accounts;
INSERT INTO operational_cash_boxes(agency_id,domain,treasury_account_id,created_by)
  SELECT agency_id,'PARTS',treasury_account_id,configured_by FROM parts_transit_accounts;

INSERT INTO operational_cash_box_methods(cash_box_id,payment_method_id)
  SELECT cb.id,r.payment_method_id FROM operational_cash_boxes cb
  JOIN operational_payment_routes r ON r.agency_id=cb.agency_id
    AND CAST(r.domain AS CHAR CHARACTER SET utf8mb4) COLLATE utf8mb4_0900_ai_ci =
        CAST(cb.domain AS CHAR CHARACTER SET utf8mb4) COLLATE utf8mb4_0900_ai_ci
    AND r.treasury_account_id=cb.treasury_account_id AND r.custody='SERVICE';

INSERT INTO permissions(module,action,code,name,group_name,description,is_active) VALUES
  ('service','delete','service.transit.cash.retire','Désactiver ou retirer une caisse SAV','SAV & Atelier','Désactiver et retirer logiquement une caisse SAV vide et sans transfert ouvert',TRUE),
  ('parts','delete','parts.transit.cash.retire','Désactiver ou retirer une caisse Magasin','Pièces & Stocks','Désactiver et retirer logiquement une caisse Magasin vide et sans transfert ouvert',TRUE);
