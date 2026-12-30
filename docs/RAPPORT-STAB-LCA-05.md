# Rapport STAB-LCA-05 — Stabilisation SAV, Magasin et documents officiels

**État :** stabilisation techniquement qualifiée avec la réserve historique ANO-PR-01 ci-dessous ; recette utilisateur consolidée à réaliser par le responsable du projet.  
**Périmètre :** les dix interventions de la mission STAB-LCA-05. Aucun commit, push, déploiement, accès au Docker principal ni recette manuelle au navigateur.

## Interventions

| Référence | Statut | Résultat technique |
| --- | --- | --- |
| EVO-PR-07 | Conforme | La création de référence propose « Annuler », « Enregistrer » et « Enregistrer et terminer ». Après succès seulement, le formulaire est remis à zéro, le curseur revient à « Référence interne », le catalogue et les indicateurs sont actualisés. Le formulaire reste intact en cas d’échec et une garde empêche la double soumission. |
| EVO-PR-08 | Conforme | L’inventaire conserve cinq filtres : dates, type, catégorie et référence. Le stock actuel précède l’historique. La requête part du catalogue et conserve les références sans mouvement ou sans ligne de stock ; chaque emplacement porte ses quantités propres. Catégorie et référence agissent sur les deux sections ; dates et type uniquement sur l’historique. Les indicateurs de stock sont calculés sans dépendre des dates ou du type des mouvements. |
| EVO-PR-09 | Conforme | Le choix stock, historique ou inventaire complet est appliqué aux exports CSV, Excel et PDF. Le complet présente le stock avant l’historique ; Excel utilise deux feuilles françaises et conserve les valeurs numériques. Les exports portent sur tous les résultats filtrés, indépendamment de la page affichée. |
| EVO-SAV-03 | Conforme | « Nouveau diagnostic » remplace « Nouvel OR » dans le parcours des clients extérieurs. Le client contextuel ouvre la modale en mode extérieur ; ses véhicules connus sont proposés et le seul véhicule est présélectionné. L’action « Ajouter un nouveau véhicule » conserve les précédents. La liste combine diagnostics extérieurs et anciens OR fondés sur leur origine historisée. Aucune migration ni création directe d’OR. |
| ANO-PR-04 | Conforme | Cause frontend identifiée : `window.open` était appelé après l’attente de l’API, pouvant être bloqué par le navigateur. L’onglet est désormais ouvert au clic, puis reçoit le PDF ; un téléchargement prend le relais si la fenêtre est bloquée. La route conserve la priorité à l’archive existante, les contrôles RBAC et la politique de marques. |
| ANO-DOC-03 | Conforme | Le PDF d’historique présente le stock avant et après dans deux colonnes. Les identifiants de corrélation et codes de source internes ont été retirés de l’affichage ; les types de mouvement sont francisés. Le stock initial est distingué de l’inventaire. Les horodatages UTC de MySQL sont convertis en heure métier de Brazzaville, comme dans l’ERP. |
| ANO-PR-01 | Réserve documentée | La régularisation des coûts d’ouverture et le recalcul des mouvements **postérieurs** à la politique de valorisation fonctionnent sur données fictives. Les mouvements antérieurs à cette politique ne sont pas inclus dans le moteur actuel ; aucune correction de données ni écriture comptable n’a été effectuée. Voir réserve ci-dessous. |
| EVO-DEV-02 | Conforme | La mention exacte « NB: Ce devis ne tient pas compte des pièces défectueuses lors du démontage. » figure uniquement sur les devis SAV de réparation, en rouge, sous les marques et avant le pied de page. Le devis Magasin et les autres documents restent exclus. |
| EVO-DOC-03 | Conforme | La mention et la bande « Validation officielle » ont été retirées des générateurs actifs commun et commercial. Les signatures, cachets, identités et fonctions restent visibles. Les PDF archivés ne sont pas réécrits. |
| ANO-DOC-04 | Conforme | La fiche OR affiche la marque et le modèle depuis l’identité du véhicule, les quantités entières, la facturation et un contrôle qualité en grille. Les signatures client et responsable SAV suivent le total, sans bande « Acceptation du devis », sur la même page lorsque la place le permet. L’en-tête et le pied de page LCA sont conservés sur chaque page. Le rapport de diagnostic affiche « Confirmée » sans code parasite. |

## Causes, fichiers et permissions

- **Création des références :** la modale se fermait après l’unique enregistrement. Correction dans `frontend/src/modules/parts/SparePartsPage.tsx`, sans modifier l’API de création ni le stock initial.
- **Inventaire :** la requête de stock partait de `part_stocks`, excluant les références sans ligne de stock ; les exports ne lisaient que les mouvements. Correction dans `backend-node/src/modules/parts/part.routes.ts` et `frontend/src/modules/parts/PartsInventoryPanel.tsx`. Les permissions existantes `parts.inventory.view`, `parts.stock.view`, `parts.stock.adjust` et les scopes `OWN`/`AGENCY` restent appliqués par les routes et actions concernées.
- **Clients extérieurs :** la liste était fondée sur les seuls OR, alors que le parcours ouvre d’abord un diagnostic. La modale ne recevait que l’identifiant client sans mode extérieur ni choix de ses véhicules. Correction dans `backend-node/src/modules/workshop/workshop.routes.ts`, `frontend/src/modules/service/ExternalCustomersPanel.tsx`, `ServiceDashboardPage.tsx` et `NewRepairOrderModal.tsx`. Les tables `vehicles`, `customer_vehicles`, `service_diagnostics` et `repair_orders` suffisent ; **aucune migration** ni permission nouvelle. Les permissions existantes SAV, clients et véhicules extérieurs sont conservées.
- **PDF individuel :** l’ouverture différée de l’onglet après la réponse HTTP était susceptible d’être bloquée. Correction dans `frontend/src/services/businessPdf.ts` ; la route `backend-node/src/modules/documents/official-document.routes.ts` conserve la lecture prioritaire de l’archive, la consultation par agence et la résolution obligatoire des marques pour une génération nouvelle.
- **Documents :** les générateurs `backend-node/src/modules/documents/official-record-document.ts` et `commercial-document.ts`, ainsi que `business-document.service.ts` et `official-document.routes.ts`, portent les corrections de présentation, de note SAV, d’horodatage et de libellés. Les PDF historiques archivés, la politique de marques et le pied de page commun restent intacts.
- **Tests :** les tests modifiés ou ajoutés sous `backend-node/test/` et `frontend/test/` couvrent les contrats PDF actualisés, les exports, les diagnostics externes et l’ouverture du PDF individuel. Les autres fichiers modifiés sont listés par `git status --short` ; aucun fichier de migration n’a été modifié.

## Fichiers modifiés ou ajoutés

- `backend-node/src/modules/documents/business-document.service.ts`
- `backend-node/src/modules/documents/commercial-document.ts`
- `backend-node/src/modules/documents/official-document.routes.ts`
- `backend-node/src/modules/documents/official-record-document.ts`
- `backend-node/src/modules/parts/part.routes.ts`
- `backend-node/src/modules/workshop/workshop.routes.ts`
- `backend-node/test/document-marks-b331-pdf.test.ts`
- `backend-node/test/documentary-sav-magasin-estimate-pdf.test.ts`
- `backend-node/test/evo-pr-01-quotation-mysql.integration.test.ts`
- `backend-node/test/evolution-lca-sav-02-mysql.integration.test.ts`
- `backend-node/test/internal-lca-workshop-mysql.integration.test.ts`
- `backend-node/test/lot14c4-external-customers.test.ts`
- `backend-node/test/sav-internal-stock-return-mysql.integration.test.ts`
- `backend-node/test/sav-magasin-03-grouped-quote.integration.test.ts`
- `backend-node/test/signatures-cachets-correctif-mysql.integration.test.ts`
- `backend-node/test/stab-lca-03-official-pdf-layout.test.ts`
- `backend-node/test/stab-lca-04-valuation-mysql.integration.test.ts`
- `frontend/src/modules/parts/PartsInventoryPanel.tsx`
- `frontend/src/modules/parts/SparePartsPage.tsx`
- `frontend/src/modules/service/ExternalCustomersPanel.tsx`
- `frontend/src/modules/service/NewRepairOrderModal.tsx`
- `frontend/src/modules/service/ServiceDashboardPage.tsx`
- `frontend/src/services/businessPdf.ts`
- `frontend/test/external-workshop-customers.behavior.test.ts`
- `backend-node/test/stab-lca-05-external-customer-mysql.integration.test.ts`
- `backend-node/test/stab-lca-05-inventory-mysql.integration.test.ts`
- `frontend/test/stab-lca-05-official-pdf.behavior.test.ts`
- `frontend/test/stab-lca-05-part-creation.behavior.test.ts`
- `docs/RAPPORT-STAB-LCA-05.md`

## Qualification effectuée

- Laboratoire isolé Docker Rootless `unix:///run/user/1001/docker.sock` : conteneurs neufs `lca-lab-stab-lca-05-node` et `lca-lab-stab-lca-05-mysql`, réseau de qualification, sans port publié. Les conteneurs antérieurs arrêtés n’ont pas été redémarrés.
- Versions vérifiées : Node.js **22.24.0** et MySQL **8.4.13**. Bootstrap officiel appliqué sur la base fictive `lca_stab05` jusqu’à la migration **212**, sans migration nouvelle ni modification du runner.
- Tests MySQL 8.4 ciblés réussis : inventaire et trois exports avec relecture CSV/Excel/PDF, stock nul, multi-emplacements, cinq filtres, absence de mouvement créé, cloisonnement ; Toyota, Hyundai, retour Toyota avec un client, deux véhicules et trois diagnostics sans OR ; valorisation fictive des 100 filtres et 25 huiles ; devis SAV et Magasin et leurs archives officielles.
- Tests Node 22 ciblés réussis : **64 tests backend** (PDF, marques, fiche OR, clients extérieurs, RBAC Pièces) et **30 tests frontend** (PDF individuel, parcours extérieur, Pièces et permissions), dont un test comportemental de la création PR : erreur, double soumission, remise à zéro, focus, rafraîchissement et fermeture explicite.
- Contrôle de PDF réels avec Poppler et rendu image : devis SAV sur une page avec note sous les marques ; devis issu d’OR sur une page avec signatures après le récapitulatif et pied de page conservé ; inventaire PDF relu. Aucun navigateur utilisé.
- Après les dernières retouches du code applicatif, nouvelle exécution réussie des **2 scénarios MySQL 8.4**, des **64 tests backend** et des **29 tests frontend** ciblés, puis des tests MySQL de devis SAV global et de signatures/cachets (1 réussite chacun), des builds et des contrôles TypeScript sous Node 22. Le test comportemental PR ajouté ensuite a réussi séparément sous Node 22, ainsi que le contrôle TypeScript frontend répété. Le PDF de stock seul a été relu : les dates et types de mouvements n’y figurent pas. `git diff --check` ne signale pas d’erreur.

## Réserve explicite — ANO-PR-01

Le service `partValuationReport` démarre les calculs aux mouvements d’identifiant supérieur à `part_valuation_policies.start_movement_id`. Le responsable peut documenter le coût des ouvertures avec un justificatif via la fiche de la pièce, puis relancer la valorisation pour les mouvements postérieurs et consulter les snapshots. **MVT-PR-4 et MVT-PR-5**, s’ils précèdent la création de la politique sur le VPS, restent hors de ce mécanisme : leur coût historique ne doit pas être déduit automatiquement de la valeur actuelle du stock. La valeur théorique de 30 000 FCFA par mouvement ne peut être retenue qu’après vérification de la pièce justificative et de la chronologie réelles par le responsable. Aucune base du VPS, archive ni écriture comptable n’a été modifiée.

## Recette utilisateur consolidée

Le responsable du projet vérifiera dans son navigateur et sur son environnement les deux modes d’enregistrement d’une référence, la lecture du PDF individuel, la sélection et la réutilisation des véhicules extérieurs, les filtres et les trois modes d’export, ainsi que la présentation des PDF SAV et OR. Ces vérifications ne sont pas assimilées aux tests automatisés. La chronologie et les justificatifs réels des mouvements MVT-PR-4 et MVT-PR-5 restent à examiner avant toute décision de régularisation historique.

STABILISATION TECHNIQUEMENT CONFORME — EN ATTENTE DE RECETTE UTILISATEUR CONSOLIDÉE.
