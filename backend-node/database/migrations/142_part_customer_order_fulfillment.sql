-- EVOLUTION-LCA-SAV-MAGASIN-03 : exécution logistique additive des commandes client Magasin.
-- Les devis et commandes existants restent inchangés ; aucun stock n'est réservé rétroactivement.

CREATE TABLE part_customer_order_reservations (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  customer_order_item_id BIGINT UNSIGNED NOT NULL,
  part_stock_id BIGINT UNSIGNED NOT NULL,
  quantity DECIMAL(12,2) NOT NULL,
  quantity_delivered DECIMAL(12,2) NOT NULL DEFAULT 0,
  status ENUM('RESERVED','PARTIALLY_DELIVERED','DELIVERED','RELEASED') NOT NULL DEFAULT 'RESERVED',
  idempotency_key VARCHAR(64) NOT NULL,
  created_by BIGINT UNSIGNED NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_part_customer_reservation_request(customer_order_item_id,idempotency_key),
  KEY idx_part_customer_reservation_stock(part_stock_id,status),
  CONSTRAINT chk_part_customer_reservation_quantities CHECK(quantity>0 AND quantity_delivered>=0 AND quantity_delivered<=quantity),
  CONSTRAINT fk_part_customer_reservation_item FOREIGN KEY(customer_order_item_id) REFERENCES part_customer_order_items(id) ON DELETE RESTRICT,
  CONSTRAINT fk_part_customer_reservation_stock FOREIGN KEY(part_stock_id) REFERENCES part_stocks(id) ON DELETE RESTRICT,
  CONSTRAINT fk_part_customer_reservation_creator FOREIGN KEY(created_by) REFERENCES users(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE part_customer_order_deliveries (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  delivery_number VARCHAR(80) NOT NULL,
  customer_order_id BIGINT UNSIGNED NOT NULL,
  idempotency_key VARCHAR(64) NOT NULL,
  delivered_by BIGINT UNSIGNED NOT NULL,
  notes TEXT NULL,
  delivered_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_part_customer_delivery_number(delivery_number),
  UNIQUE KEY uq_part_customer_delivery_request(customer_order_id,idempotency_key),
  CONSTRAINT fk_part_customer_delivery_order FOREIGN KEY(customer_order_id) REFERENCES part_customer_orders(id) ON DELETE RESTRICT,
  CONSTRAINT fk_part_customer_delivery_actor FOREIGN KEY(delivered_by) REFERENCES users(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE part_customer_order_delivery_items (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  delivery_id BIGINT UNSIGNED NOT NULL,
  reservation_id BIGINT UNSIGNED NOT NULL,
  quantity DECIMAL(12,2) NOT NULL,
  UNIQUE KEY uq_part_customer_delivery_reservation(delivery_id,reservation_id),
  CONSTRAINT chk_part_customer_delivery_quantity CHECK(quantity>0),
  CONSTRAINT fk_part_customer_delivery_item_header FOREIGN KEY(delivery_id) REFERENCES part_customer_order_deliveries(id) ON DELETE RESTRICT,
  CONSTRAINT fk_part_customer_delivery_item_reservation FOREIGN KEY(reservation_id) REFERENCES part_customer_order_reservations(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE part_customer_order_supply_links (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  customer_order_item_id BIGINT UNSIGNED NOT NULL,
  purchase_order_item_id BIGINT UNSIGNED NOT NULL,
  quantity_committed DECIMAL(12,2) NOT NULL,
  quantity_received_assigned DECIMAL(12,2) NOT NULL DEFAULT 0,
  created_by BIGINT UNSIGNED NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_part_customer_supply_pair(customer_order_item_id,purchase_order_item_id),
  CONSTRAINT chk_part_customer_supply_quantities CHECK(quantity_committed>0 AND quantity_received_assigned>=0 AND quantity_received_assigned<=quantity_committed),
  CONSTRAINT fk_part_customer_supply_order_item FOREIGN KEY(customer_order_item_id) REFERENCES part_customer_order_items(id) ON DELETE RESTRICT,
  CONSTRAINT fk_part_customer_supply_purchase_item FOREIGN KEY(purchase_order_item_id) REFERENCES purchase_order_items(id) ON DELETE RESTRICT,
  CONSTRAINT fk_part_customer_supply_creator FOREIGN KEY(created_by) REFERENCES users(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

INSERT INTO permissions(module,action,code,name,group_name,description,is_active) VALUES
('parts','approve','parts.customer_order.fulfill','Préparer et livrer les commandes client Pièces','Pièces & stock','Réserver le stock disponible et enregistrer les livraisons partielles des commandes client',TRUE)
ON DUPLICATE KEY UPDATE name=VALUES(name),group_name=VALUES(group_name),description=VALUES(description),is_active=TRUE;

INSERT INTO role_permissions(role_id,permission_id,scope)
SELECT existing.role_id,target.id,existing.scope
FROM role_permissions existing
JOIN permissions source ON source.id=existing.permission_id AND source.code='parts.sale.release'
JOIN permissions target ON target.code='parts.customer_order.fulfill'
WHERE existing.scope IN('OWN','AGENCY')
ON DUPLICATE KEY UPDATE scope=VALUES(scope);
