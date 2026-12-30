-- Les factures Magasin peuvent porter un destinataire tiers sans fiche client.
-- Aucun client historique ni paiement existant n'est modifié.
ALTER TABLE payments
  MODIFY customer_id BIGINT UNSIGNED NULL;

ALTER TABLE credit_notes
  MODIFY customer_id BIGINT UNSIGNED NULL;

INSERT INTO permissions(module,action,code,name,group_name,description,is_active) VALUES
('parts','view','parts.journal.view','Voir le journal des opérations Magasin','Pièces & Stocks','Consulter les opérations du Magasin de l’agence active',TRUE),
('parts','export','parts.journal.export','Exporter le journal des opérations Magasin','Pièces & Stocks','Exporter les opérations du Magasin de l’agence active',TRUE)
ON DUPLICATE KEY UPDATE name=VALUES(name),group_name=VALUES(group_name),description=VALUES(description),is_active=TRUE;

INSERT IGNORE INTO role_permissions(role_id,permission_id,scope)
SELECT source.role_id,destination.id,'AGENCY'
FROM role_permissions source
JOIN permissions original ON original.id=source.permission_id AND original.code='parts.sale.view'
JOIN permissions destination ON destination.code='parts.journal.view'
WHERE source.scope='AGENCY';

INSERT IGNORE INTO role_permissions(role_id,permission_id,scope)
SELECT source.role_id,destination.id,'AGENCY'
FROM role_permissions source
JOIN permissions original ON original.id=source.permission_id AND original.code='parts.journal.view'
JOIN permissions destination ON destination.code='parts.journal.export'
WHERE source.scope='AGENCY';
