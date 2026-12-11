# Guide de déploiement et de vérification VPS — correctif urgent ERP LCA

Date : 10 décembre 2026. Destinataire : responsable du projet. Les commandes VPS ci-dessous sont à exécuter **par le responsable**, dans le répertoire contenant `docker-compose.yml`. Codex n'a ni accès SSH au VPS ni autorisation de déployer. Le déploiement effectif et la recette Work restent à réaliser.

## 1. Avant le déploiement

1. Réserver une fenêtre avec retour arrière applicatif possible. Noter le commit livré et conserver les images actuelles de `backend` et `frontend` ; ne pas changer `mysql` ni les volumes.
2. Sauvegarder la base MySQL 8.4 et prendre un instantané des volumes `lca_mysql_data`, `lca_ged_data`, `lca_uploads_data` par la procédure habituelle du VPS. Vérifier que les sauvegardes sont lisibles et que l'espace disponible est suffisant. Ne pas utiliser `docker compose down -v`, `docker volume prune` ou une réinitialisation SQL.
3. Vérifier les variables du `.env` sans afficher leurs valeurs : `MYSQL_*`, `FRONTEND_URL=https://erp.berox.tech`, secrets JWT/2FA, `HTTP_BIND_ADDRESS`, `HTTP_PORT`. Le build frontend doit recevoir `VITE_API_URL=/api`. La configuration Compose fixe `GED_STORAGE_DIR=/app/ged-storage` et `UPLOAD_DIR=/app/uploads` sur des volumes persistants ; le backend est exécuté en utilisateur `node`.
4. Conserver les certificats TLS du reverse proxy hôte et vérifier que `/socket.io/` transmet `Upgrade`, `Connection`, `Host` et `X-Forwarded-Proto`. Les fichiers de référence sont `frontend/nginx/default.conf` et `deploy/nginx-host.conf.example`. Aucune migration nouvelle n'est introduite par ce correctif ; l'environnement cible doit déjà appliquer les migrations jusqu'à **185**. Le bootstrap existant reste le seul mécanisme de migration.

### Inventaire et sauvegarde non destructive sur le VPS

```bash
pwd
git rev-parse HEAD
docker compose config --services
docker compose ps
docker compose images
docker volume inspect lca_mysql_data lca_ged_data lca_uploads_data --format '{{.Name}} {{.Mountpoint}}'
mkdir -p "$HOME/lca-sauvegardes-2026-12-10"
docker compose exec -T mysql sh -lc 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysqldump -uroot --single-transaction --routines --triggers --events "$MYSQL_DATABASE"' > "$HOME/lca-sauvegardes-2026-12-10/base-avant-correctif.sql"
test -s "$HOME/lca-sauvegardes-2026-12-10/base-avant-correctif.sql"
```

Compléter cette sauvegarde logique par l'instantané des **trois volumes** dans la sauvegarde VPS habituelle. Le dump SQL peut contenir des données personnelles : ne pas le transmettre en clair.

## 2. Déploiement contrôlé

Sur le poste local du responsable, livrer le code validé selon la procédure de transfert habituelle. **Aucun** `git push`, commit ou transfert n'a été fait par Codex.

Sur le VPS, après sauvegarde et inspection du diff livré :

```bash
docker compose config --quiet
docker compose build backend frontend
docker compose up -d --no-deps backend frontend
docker compose ps
docker compose logs --tail=120 backend frontend
```

`up` ne cible que les deux services applicatifs ; il ne doit pas recréer `mysql` ni ses volumes. Vérifier ce point avec `docker compose ps` avant et après. Si la configuration réelle du VPS diffère du Compose du dépôt, adapter les noms de services et ports après inventaire, sans improviser une remise à zéro.

## 3. Contrôles techniques après déploiement

### Version, santé, migrations et TLS

```bash
git rev-parse HEAD
docker compose ps
docker compose images
docker compose exec -T backend node --version
docker compose exec -T mysql mysql --version
docker compose exec -T backend node -e "fetch('http://127.0.0.1:3001/api/health').then(async r=>{console.log(r.status,await r.text());if(!r.ok)process.exit(1)}).catch(e=>{console.error(e.message);process.exit(1)})"
curl --fail --silent --show-error https://erp.berox.tech/healthz
curl --fail --silent --show-error https://erp.berox.tech/api/health
curl -I --fail --silent --show-error https://erp.berox.tech/
docker compose logs --tail=200 backend frontend
```

Le backend doit indiquer Node 22, MySQL 8.4 et `/api/health` doit répondre sainement. Dans les journaux de démarrage, vérifier le niveau de migration **185**, sans `FAILED_PARTIAL` ni checksum contourné. Comparer les identifiants d'image/commit réellement déployés avec ceux attendus ; un build frontend ancien conserve ses anciennes URLs et ses anciens libellés même si le backend est à jour.

Vérifier l'upgrade Socket.IO via HTTPS. Une réponse `101 Switching Protocols` prouve le passage du reverse proxy ; une connexion ensuite rejetée faute de jeton est normale pour cette commande de diagnostic. Le code de sortie `curl` peut être 28 après l'upgrade en raison du délai volontaire.

```bash
curl -i --http1.1 --max-time 5 \
  -H 'Connection: Upgrade' -H 'Upgrade: websocket' \
  -H 'Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==' \
  -H 'Sec-WebSocket-Version: 13' \
  'https://erp.berox.tech/socket.io/?EIO=4&transport=websocket'
```

Un `404`, `400` avant l'upgrade, `502` ou une erreur TLS exige de comparer le proxy hôte, `frontend/nginx/default.conf`, les certificats et l'état du backend. Une réponse `101` ne prouve pas encore la livraison d'une notification à un destinataire ; la vérification Work de la section 5 reste nécessaire.

### Stockage, signatures et cachets existants

```bash
docker compose exec -T backend sh -lc 'id; for p in /app/ged-storage /app/uploads /app/database; do stat -c "%n %U:%G %a" "$p"; test -r "$p" && echo "lecture OK: $p"; done; test -w /app/ged-storage && echo "GED écriture OK"'
docker compose exec -T backend sh -lc 'find /app/ged-storage -maxdepth 2 -type f -print | head -20'
docker compose logs --tail=300 backend | grep -E 'Émission bloquée|STAMP|SIGNATURE|GED|archive|proforma|invoice' || true
```

Contrôler les **métadonnées existantes** en lecture seule, avec les identifiants d'agence, d'émetteur et de document constatés dans l'ERP :

```bash
docker compose exec -T mysql sh -lc 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql -uroot "$MYSQL_DATABASE" -e "SELECT id,agency_id,document_type,is_active,signature_required,stamp_required,default_stamp_id FROM document_mark_policies ORDER BY id; SELECT id,agency_id,is_active,revoked_at FROM service_stamps ORDER BY id; SELECT user_id,version,is_active,file_url,file_hash FROM user_signature_versions ORDER BY user_id,version DESC; SELECT stamp_id,version,is_active,file_url,file_hash FROM service_stamp_versions ORDER BY stamp_id,version DESC;"'
```

Ne transmettre que les lignes utiles après masquage des noms, chemins sensibles et identifiants personnels. Pour le cachet par défaut du type concerné, vérifier **ensemble** : activation de la politique, activation du cachet et de sa version, concession/agence, `service_stamp_agencies`, `service_stamp_document_types`, `service_stamp_role_authorizations`, rôle effectif de l'émetteur, permission `stamp.use` de scope `AGENCY`, signature active et `document.signature.apply`. Le message « cachet par défaut inactif, non applicable ou non autorisé » est émis **avant** la lecture des images : il oriente d'abord vers ces métadonnées et habilitations. Une erreur ultérieure de fichier/hash oriente vers le volume et les droits. Ne recréer ni contourner les marques existantes sans diagnostic.

Pour un fichier `ged:<clé>` retourné par la base, vérifier avec le backend **le chemin résolu par le service de stockage** et sa lisibilité, sans modifier le fichier. Comparer le hash à celui enregistré et vérifier que `ged_data` est monté sur `/app/ged-storage`. Éviter d'afficher les signatures/cachets eux-mêmes dans les journaux transmis.

### Factures et règlements historiques à reprendre

Rechercher `FAC-LCABZV-2026-000001` (17 835 000 FCFA) et `FAC-LCABZV-2026-000002` (49 343 500 FCFA) dans l'interface ou en SQL **lecture seule**. Comparer état métier, `archive_status`, clé canonique `invoice:<id>:issued:v2` et document GED réel. Si l'état est `MISSING_RECORD`, utiliser l'action applicative **Finaliser l'archivage** ou `POST /api/invoices/<id>/archive` avec un compte ayant `billing.invoice.issue`, après correction des marques/volumes. Rejouer la même action doit retourner `created:false`. Si l'état est `MISSING_FILE`, `HASH_MISMATCH` ou si la facture n'a pas été émise, **ne pas** régénérer silencieusement : conserver l'état et analyser le fichier/la politique. Ne jamais relancer l'émission, recréer la facture, réécrire les montants ou les écritures.

Vérifier en lecture seule, avant et après reprise, le nombre de factures, le solde, les règlements, mouvements de trésorerie et écritures comptables associés. Seule l'archive documentaire manquante doit apparaître.

### Encaissements et notifications

Pour chaque moyen de paiement, vérifier le moyen actif, la configuration de flux automatique activée, la correspondance `treasury_account_mappings` active et le compte central actif, de la même agence/concession/devise. Espèces exige un compte `CASH` ; virement exige `BANK` ou `OTHER` et une référence de paiement. Les caisses SAV/Magasin et comptes de transit sont exclus des destinations centrales. Si le sélecteur est vide, son nouveau message détaille le type de défaut. Ne réaffecter aucun compte réel sans validation métier.

Pour les notifications, comparer dans l'agence active : événement métier, destinataire, `notifications.view`, permissions de l'événement, rôles système ou d'agence, éventuelle exclusion de l'acteur, ligne MySQL persistée, `GET /api/notifications`, compteur non lu et événement `notifications:created` dans le canal `/realtime` de Socket.IO. Une panne WSS seule ne doit pas cacher une ligne persistée consultable par API. Vérifier `FRONTEND_URL`, origine TLS, chemin `/socket.io/`, proxy et reconnect. Ne pas reconstituer massivement les notifications anciennes : la correction s'applique aux nouveaux événements.

## 4. Interprétation et remontée de preuve

Consigner pour chaque contrôle : date/heure, commit et image, agence, type de document ou moyen de paiement, code HTTP, clé documentaire, `archive_status`, résultat WSS, IDs de test et extrait de log limité. Masquer jetons, cookies, secrets, mots de passe, noms de clients, signatures, cachets et documents réels avant transmission. Une configuration VPS différente peut expliquer un échec localement absent ; les tests isolés ne remplacent pas cette vérification.

## 5. Vérification prioritaire par Work ou le responsable

Réutiliser les données fictives déjà créées par Work lorsque leur état le permet, sans recommencer toute la campagne. Dans l'ordre :

1. Émettre une pro forma avec les **marques existantes**, ouvrir son PDF et vérifier identité, signature, cachet, agence et date d'émission. Sur un brouillon, vérifier « Préparation ».
2. Vérifier les deux factures `FAC-LCABZV-2026-000001/000002`, leurs archives et, si l'état est `MISSING_RECORD`, utiliser uniquement la reprise documentaire autorisée.
3. Encaisser une facture fictive en espèces puis une autre par virement avec référence ; vérifier les comptes centraux proposés, reçus, soldes et absence de doublon.
4. Contrôler la vente multivéhicule de trois VIN : 41 500 000 FCFA HT, 7 843 500 FCFA de TVA et **49 343 500 FCFA TTC** à 18,9 %, puis la facture unique.
5. Reprendre la commande fournisseur des huit filtres ; vérifier réception, stock, mouvement, éventuel reliquat et rejeu sans double réception.
6. Émettre le devis SAV global des trois véhicules externes, puis vérifier décision et OR individuels. Poursuivre les ventes déjà engagées, une livraison individuelle, puis une livraison partielle et groupée avec PV propres à chaque VIN.
7. Déclencher un événement métier admissible avec le compte Work ; sur un **autre** compte habilité de la même agence, vérifier notification persistée, arrivée en temps réel, centre, compteur et récupération après actualisation/reconnexion. Vérifier aussi qu'une autre agence ne reçoit rien.
8. Constater l'absence de création/validation/conversion de devis **automobile** ; les devis SAV et Magasin restent disponibles.
9. Contrôler les écritures comptables des dates couvertes par les schémas actifs : facture, règlement, avoir/livraison si concernés, équilibre et absence de duplication.

La validation de présentation ne peut être prononcée qu'après ces résultats effectifs sur le VPS.
