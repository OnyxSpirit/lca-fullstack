# Guide VPS — signatures et cachets LCA

11 décembre 2026. À exécuter par le responsable du projet, depuis le répertoire du `docker-compose.yml`. Codex n'a effectué aucun déploiement. **Aucune migration nouvelle** : la base doit déjà être au niveau 185. Le backend et le frontend sont à reconstruire ; MySQL, les volumes, Nginx et WSS restent en place.

## 1. Sauvegarde et livraison

1. Noter le commit et les identifiants des images actuelles ; inspecter le diff livré.
2. Sauvegarder la base MySQL et les volumes `lca_mysql_data`, `lca_ged_data`, `lca_uploads_data` selon la procédure VPS habituelle. Vérifier la lisibilité des sauvegardes et conserver les images précédentes. Ne pas réinitialiser de base.
3. Depuis le code livré, exécuter :

```bash
docker compose config --quiet
docker compose ps
docker compose images
docker compose build backend frontend
docker compose up -d --no-deps backend frontend
docker compose ps
docker compose logs --tail=120 backend frontend
```

Vérifier avant `up` que les services sont bien `backend` et `frontend`, et après que `mysql` n'a pas été recréé. Le backend lance le bootstrap existant au démarrage ; il doit indiquer le niveau **185**, sans avertissement de checksum ni `FAILED_PARTIAL`.

## 2. Santé et essai documentaire

```bash
docker compose exec -T backend node --version
docker compose exec -T mysql mysql --version
curl --fail --silent --show-error https://erp.berox.tech/api/health
curl -I --fail --silent --show-error https://erp.berox.tech/
```

1. Se connecter comme Hermes Trismegis, agence principale. Conserver sa signature V1, le cachet LCA et les règles existantes.
2. Vérifier dans « Signatures & Cachets » la catégorie active, la version active et le nombre de rôles explicitement autorisés. **Zéro attribution** signifie désormais qu'aucune restriction supplémentaire par rôle n'est configurée ; `stamp.use` et les autres contrôles restent obligatoires. Si une attribution existe, vérifier le rôle effectif de Hermes dans « Rôles et permissions ». L'API interdit le retrait de la dernière attribution pour éviter une ouverture silencieuse ; désactiver le cachet si son usage doit cesser.
3. Reprendre une pro forma précédemment bloquée et l'émettre. Ouvrir le PDF officiel, vérifier visuellement signature et cachet, puis l'archive persistée.
4. Reprendre la réception fournisseur et le devis global SAV précédemment bloqués ; contrôler leurs PDF et archives sans modifier les montants ni le stock hors des actions métier prévues.
5. Pour les deux factures déjà émises, relever d'abord leur `archive_status`, la clé `invoice:<id>:issued:v2`, l'émetteur historique connu, l'état des marques et les soldes/comptages comptables. Si et seulement si l'état est `MISSING_RECORD`, que l'émetteur est établi et que le compte effectuant la reprise correspond à cet émetteur autorisé, utiliser **Finaliser l'archivage** (`POST /api/invoices/<id>/archive`). Un second appel doit répondre `created:false`. Vérifier numéro, date, client, VIN, montants, PDF, signature/cachet et absence de nouveau paiement, mouvement ou écriture. Une archive valide ne doit pas être remplacée. En cas de `FILE_MISSING` ou `INTEGRITY_ERROR` (ancien écran : `MISSING_FILE` / `HASH_MISMATCH`), ne pas régénérer : diagnostiquer le fichier et sa sauvegarde. Si l'émetteur original n'est pas démontrable, suspendre cette seule reprise ; le mécanisme existant signerait avec l'acteur courant.

## 3. Diagnostic consolidé en lecture seule si le blocage persiste

Remplacer les trois valeurs numériques ci-dessous par les identifiants constatés dans l'ERP. Les requêtes affichent des indicateurs, pas les images, chemins, empreintes ni secrets. Le contrôle RBAC doit se faire dans **l'agence de la pièce**, qui peut différer de l'agence affichée dans la session.

```bash
docker compose exec -T mysql sh -lc 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql -uroot "$MYSQL_DATABASE"' <<'SQL'
SET @actor_id=123; SET @agency_id=1; SET @type='PROFORMA';
SELECT u.id,u.is_active,a.is_active agency_active,a.concession_id FROM users u JOIN agencies a ON a.id=@agency_id WHERE u.id=@actor_id;
SELECT p.id,p.agency_id,p.is_active,p.signature_required,p.stamp_required,p.missing_mark_behavior,p.default_stamp_id FROM document_mark_policies p JOIN agencies a ON a.concession_id=p.concession_id AND a.id=@agency_id WHERE p.document_type=@type AND (p.agency_id=@agency_id OR p.agency_id IS NULL) ORDER BY p.agency_id IS NULL LIMIT 1;
SET @stamp_id=(SELECT p.default_stamp_id FROM document_mark_policies p JOIN agencies a ON a.concession_id=p.concession_id AND a.id=@agency_id WHERE p.document_type=@type AND p.is_active=1 AND (p.agency_id=@agency_id OR p.agency_id IS NULL) ORDER BY p.agency_id IS NULL LIMIT 1);
SELECT st.id,st.is_active,st.revoked_at IS NOT NULL revoked,st.agency_id owner_agency,st.department_id,st.concession_id,c.is_active category_active,EXISTS(SELECT 1 FROM service_stamp_versions v WHERE v.stamp_id=st.id AND v.is_active=1 AND v.revoked_at IS NULL) version_available,EXISTS(SELECT 1 FROM service_stamp_agencies sa WHERE sa.stamp_id=st.id AND sa.agency_id=@agency_id) agency_allowed,EXISTS(SELECT 1 FROM service_stamp_document_types dt WHERE dt.stamp_id=st.id AND dt.document_type=@type) document_allowed,(SELECT COUNT(*) FROM service_stamp_role_authorizations ra WHERE ra.stamp_id=st.id) role_restriction_count FROM service_stamps st LEFT JOIN service_stamp_categories c ON c.id=st.category_id WHERE st.id=@stamp_id;
SET @system=(SELECT EXISTS(SELECT 1 FROM user_roles ur JOIN roles r ON r.id=ur.role_id WHERE ur.user_id=@actor_id AND r.code='SUPER_ADMIN' AND r.is_system=1 AND r.is_active=1));
SELECT r.id role_id,r.code,p.code permission_code,rp.scope FROM roles r JOIN role_permissions rp ON rp.role_id=r.id JOIN permissions p ON p.id=rp.permission_id AND p.is_active=1 WHERE p.code IN('stamp.use','document.signature.apply') AND r.is_active=1 AND ((@system=1 AND r.code='SUPER_ADMIN' AND r.is_system=1 AND EXISTS(SELECT 1 FROM user_roles ur WHERE ur.user_id=@actor_id AND ur.role_id=r.id)) OR (@system=0 AND r.is_system=0 AND EXISTS(SELECT 1 FROM user_agencies ua JOIN user_agency_roles uar ON uar.user_agency_id=ua.id WHERE ua.user_id=@actor_id AND ua.agency_id=@agency_id AND ua.status='ACTIVE' AND uar.role_id=r.id)));
SELECT ra.role_id FROM service_stamp_role_authorizations ra WHERE ra.stamp_id=@stamp_id ORDER BY ra.role_id;
SELECT version,is_active,revoked_at IS NOT NULL revoked FROM service_stamp_versions WHERE stamp_id=@stamp_id ORDER BY version DESC;
SELECT version,is_active,revoked_at IS NOT NULL revoked FROM user_signature_versions WHERE user_id=@actor_id ORDER BY version DESC;
SQL
```

Puis vérifier la lisibilité réelle et l'empreinte dans **le conteneur backend**, en remplaçant les identifiants. La sortie ne contient que des états :

```bash
docker compose exec -T -e STAMP_ID=123 -e ACTOR_ID=456 backend node --input-type=module - <<'NODE'
import mysql from 'mysql2/promise';
import {inspectDocumentFile} from './dist/modules/documents/document-storage.js';
const db=await mysql.createConnection({host:process.env.DB_HOST,port:Number(process.env.DB_PORT),user:process.env.DB_USER,password:process.env.DB_PASSWORD,database:process.env.DB_NAME});
try {
  const [stamps]=await db.execute('SELECT file_url,file_hash FROM service_stamp_versions WHERE stamp_id=? AND is_active=1 LIMIT 1',[process.env.STAMP_ID]);
  const [signatures]=await db.execute('SELECT file_url,file_hash FROM user_signature_versions WHERE user_id=? AND is_active=1 LIMIT 1',[process.env.ACTOR_ID]);
  console.log({cachet:stamps[0]?await inspectDocumentFile(stamps[0].file_url,stamps[0].file_hash,true):'VERSION_ABSENTE',signature:signatures[0]?await inspectDocumentFile(signatures[0].file_url,signatures[0].file_hash,true):'VERSION_ABSENTE'});
} finally { await db.end(); }
NODE
```

Conserver le code HTTP et le message français de l'émission. Ne transmettre ni jeton, mot de passe, image, chemin GED, empreinte, ni données client. Le résultat local ne prouve pas la valeur des associations cachet–rôle ou l'état du volume sur le VPS.
