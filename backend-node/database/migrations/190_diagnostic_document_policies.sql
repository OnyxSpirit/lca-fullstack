-- Les deux documents officiels du diagnostic disposent de règles distinctes.
-- Les paramètres antérieurs sont copiés sans modifier les politiques déjà en place.
INSERT INTO document_types(category_id,code,name,display_order)
SELECT id,'WORKSHOP_DIAGNOSTIC_QUOTE','Devis de diagnostic',25
FROM document_categories WHERE code='WORKSHOP'
ON DUPLICATE KEY UPDATE document_types.id=document_types.id;

INSERT INTO document_types(category_id,code,name,display_order)
SELECT id,'WORKSHOP_DIAGNOSTIC_REPORT','Rapport de diagnostic',27
FROM document_categories WHERE code='WORKSHOP'
ON DUPLICATE KEY UPDATE document_types.id=document_types.id;

INSERT INTO service_stamp_document_types(stamp_id,document_type,created_by)
SELECT stamp_id,'WORKSHOP_DIAGNOSTIC_QUOTE',created_by
FROM service_stamp_document_types WHERE document_type='WORKSHOP_ESTIMATE'
ON DUPLICATE KEY UPDATE stamp_id=VALUES(stamp_id);

INSERT INTO service_stamp_document_types(stamp_id,document_type,created_by)
SELECT stamp_id,'WORKSHOP_DIAGNOSTIC_REPORT',created_by
FROM service_stamp_document_types WHERE document_type='WORKSHOP_DIAGNOSTIC_RECORD'
ON DUPLICATE KEY UPDATE stamp_id=VALUES(stamp_id);

INSERT INTO document_mark_policies(concession_id,agency_id,document_type,trigger_status,signature_required,stamp_required,missing_mark_behavior,default_stamp_id,is_active,created_by,updated_by)
SELECT concession_id,agency_id,'WORKSHOP_DIAGNOSTIC_QUOTE','issued',signature_required,stamp_required,missing_mark_behavior,default_stamp_id,is_active,created_by,updated_by
FROM document_mark_policies WHERE document_type='WORKSHOP_ESTIMATE'
ON DUPLICATE KEY UPDATE document_type=VALUES(document_type);

INSERT INTO document_mark_policies(concession_id,agency_id,document_type,trigger_status,signature_required,stamp_required,missing_mark_behavior,default_stamp_id,is_active,created_by,updated_by)
SELECT concession_id,agency_id,'WORKSHOP_DIAGNOSTIC_REPORT','issued',signature_required,stamp_required,missing_mark_behavior,default_stamp_id,is_active,created_by,updated_by
FROM document_mark_policies WHERE document_type='WORKSHOP_DIAGNOSTIC_RECORD'
ON DUPLICATE KEY UPDATE document_type=VALUES(document_type);

-- Le référentiel GED courant a francisé le code de catégorie en SAV_ATELIER.
INSERT INTO document_types(category_id,code,name,display_order)
SELECT id,'WORKSHOP_DIAGNOSTIC_QUOTE','Devis de diagnostic',25
FROM document_categories WHERE code='SAV_ATELIER'
ON DUPLICATE KEY UPDATE code=VALUES(code);

INSERT INTO document_types(category_id,code,name,display_order)
SELECT id,'WORKSHOP_DIAGNOSTIC_REPORT','Rapport de diagnostic',27
FROM document_categories WHERE code='SAV_ATELIER'
ON DUPLICATE KEY UPDATE code=VALUES(code);
