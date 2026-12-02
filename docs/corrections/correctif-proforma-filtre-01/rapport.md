# CORRECTIF-PROFORMA-FILTRE-01

## Cause confirmée sur le service utilisé

Le navigateur de recette de l’utilisateur accède à `http://127.0.0.1/proformas`. Sur ce port, Nginx relaie `/api/` vers le backend Docker du projet local `lca`. Le bundle servi est `index-CzaBO7RK.js`. Le backend Node.js 22.23.2 sert la version REC02 de la route, dont l’empreinte SHA-256 correspond au build de cette mission précédente. Le schéma effectif est `concession_erp`, sous MySQL 8.4.11 et migration 144. Le compte indiqué a une session active dans l’agence LCA-BZV et la permission `proformas.view` au scope `AGENCY`.

| Requête observée dans Nginx | Résultat |
| --- | --- |
| `GET /api/proformas?sortOrder=desc&page=1&pageSize=10` | HTTP 500, `{"statusCode":500,"message":"Erreur interne du serveur"}` |
| Même requête générale après réessai | HTTP 500 avec la même erreur backend |
| `GET /api/proformas?status=draft&sortOrder=desc&page=1&pageSize=10` | HTTP 200 |
| `GET /api/proformas?status=issued&sortOrder=desc&page=1&pageSize=10` | HTTP 200, 1 657 549 octets dans le journal Nginx |

Le journal backend associe la requête générale à `ER_OUT_OF_SORTMEMORY` (MySQL 1038, SQLSTATE `HY001`). Aucun identifiant de corrélation n’apparaît dans les entrées consultées.

La liste utilisait `SELECT p.*`, qui incluait les snapshots JSON destinés aux documents officiels. Certains snapshots d’identité pèsent **275 054 octets**, au-delà du tampon de tri de **262 144 octets**. Sans statut, l’index `idx_proforma_agency_status` ne peut pas fournir l’ordre par date à travers les différents statuts. `EXPLAIN` indique `Using filesort` et le SQL précédent reproduit l’erreur 1038 sur la base locale dans une transaction en lecture seule. Avec un statut individuel, l’index permet `Backward index scan` pour le tri par défaut. Les brouillons du test précédent et les pro formas émises de REC02 ne reproduisaient pas la largeur du snapshot historique. Le nombre de documents seul ne suffit donc pas à reproduire l’incident.

## Correctif

- `backend-node/src/modules/proformas/proforma.routes.ts` sélectionne explicitement les champs bornés du résumé attendu par la liste. Le tri, son départage par identifiant, le comptage, la recherche, l’expiration et les prédicats `OWN` et `AGENCY` sont conservés. Le détail, le PDF et les archives conservent l’accès aux snapshots.
- `backend-node/test/recette-utilisateur-02-mysql.integration.test.ts` reproduit l’ancienne erreur avec un snapshot synthétique de 275 000 octets et le même tampon de tri, puis interroge la route corrigée. Le paramètre MySQL est limité à la connexion de test. Le tri de la base locale et la configuration serveur restent inchangés.
- Le client normal représente « Tous les statuts » par l’absence du paramètre `status`. Le serveur accepte aussi la chaîne vide, `all` et `ALL`. Le texte `null` dans l’URL reste invalide. Le message d’erreur et l’action « Réessayer » restent disponibles. Le sélecteur secondaire reste supprimé.

## Contrôles avant et après

- **Données du service concerné, lecture seule.** L’ancienne projection renvoie MySQL 1038. La projection corrigée, appliquée avec la même agence, le même ordre et la même page, renvoie les neuf documents autorisés, six émis et trois annulés.
- **Chromium isolé, même jeu lourd avant et après.** Avant correction, « Tous les statuts » et « Réessayer » déclenchent un HTTP 500, alors que « Brouillon » et « Émise » renvoient 200. Après correction, la requête générale renvoie 200 et le tableau affiche les statuts mélangés. Les filtres successifs, l’actualisation avec reconnexion du navigateur et la mise à jour après annulation dans une deuxième session ont été vérifiés. [Avant](preuves/chromium-avant.png) · [Après](preuves/chromium-apres.png) · [Journal Chromium](preuves/chromium.log)
- **Intégration MySQL et WSS.** Zéro document, document unique, statuts homogènes et mélangés, 13 documents, tailles de page 10/20/50/100, recherche, passage d’agence dans une même session et séparation `OWN`/`AGENCY`. Le test vérifie que le snapshot complet est toujours disponible depuis le détail et que le PDF émis archivé reste identique après modification du véhicule. [Journal d’intégration](preuves/integration-mysql-wss.tap)
- **Node.js 22.** Contrôles TypeScript, lints, builds, tests ciblés et `git diff --check`. [Journal technique](preuves/validation-technique.log)

## Mise à disposition

Le correctif est dans le code source. Le service actuellement servi à `http://127.0.0.1` exécute toujours l’ancien backend. Pour y contre-vérifier le correctif, le responsable doit faire servir le backend reconstruit, puis actualiser « Factures pro forma ». Le frontend et le schéma restent compatibles. Les essais Chromium avant et après ont utilisé une recette séparée. Le backend corrigé n’a pas été installé sur le service de l’utilisateur et la comparaison y repose sur la requête SQL exécutée en lecture seule et les journaux réels.

Aucune modification des données de l’utilisateur. Aucun changement de migration, aucun commit, aucun push et aucun déploiement.

**CORRECTIF-PROFORMA-FILTRE-01 — CAUSE PROFONDE IDENTIFIÉE — FILTRE « TOUS LES STATUTS » CORRIGÉ — VALIDATION TECHNIQUE RÉUSSIE — PRÊT POUR CONTRE-VÉRIFICATION UTILISATEUR.**
