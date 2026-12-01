# CORRECTIF-QUALIFICATION-LCA-GLOBAL-04

## 1. Bilan des corrections

| Référence | Vérification technique |
| --- | --- |
| COR-01 | Remises en pourcentage ou montant fixe, en ligne et globales. Rapprochement devis, facturation SAV et Magasin, TVA et déduction distincte du diagnostic. |
| COR-02 | Codes des catégories GED francisés sur MySQL 8.4. Identifiants et relations historiques stables. |
| COR-03 | Codes des types de documents GED francisés. Le lecteur du justificatif de règlement et l’amorçage utilisent les valeurs attendues. |
| COR-04 | Codes des catégories de checklist francisés. Les checklists instanciées sont conservées. |
| COR-05 | Codes des types de checklist francisés. Les éléments historiques restent liés aux mêmes identifiants. |
| COR-06 | Champ Contact redondant retiré du formulaire fournisseurs. POST et PATCH ont confirmé la conservation des anciennes valeurs et la compatibilité de l’API. |
| COR-07 | Les trois indications de saisie Parc, Showroom et Garage suivent le type en cours de création. Vérification Chromium. |
| COR-08 | La création et le filtrage des emplacements ont des sélecteurs indépendants. Vérification Chromium. |
| COR-09 | Le code du type de contrat est généré à partir de l’intitulé. Génération et immutabilité contrôlées en HTTP/MySQL. |
| COR-10 | Tableau des types de contrats et pagination vérifiés dans Chromium et via l’API MySQL. |
| COR-11 | Le dialogue de statut du véhicule affiche « Motif ». Vérification Chromium. |
| COR-12 | Activation selon la validité du prospect, protection contre le double clic et conservation de la saisie après échec réseau. Vérification Chromium/MySQL. |
| COR-13 | Activation selon la validité du brouillon pro forma. Après un refus temporaire, saisie conservée et création unique à la reprise. |
| COR-14 | Blocage 404 corrigé. Création avec un véhicule existant, relecture du brouillon et téléchargement PDF contrôlés. |
| COR-15 | Fiche A4 avec caractéristiques techniques, photographies WebP, JPEG, PNG et illustration héritée. Fichiers HTTP générés et relus. |
| COR-16 | Inventaire des véhicules illustré, filtré et paginé. PDF relu et accès inter-agences et OWN contrôlé. |
| COR-17 | Détection CRM et Showroom des essais en cours, véhicule indisponible pour un second essai et propagation intersession WSS vérifiées. |
| COR-18 | Clôture immédiate autorisée, horodatage MySQL et synchronisation CRM et Showroom vérifiés. |
| COR-19 | « Budget du client » dans le CRM et sur la fiche PDF. |
| COR-20 | Budget en FCFA. Le zéro reste distinct d’une valeur absente. |
| COR-21 | Notes courantes et historiques restituées. Modification et effacement cohérents entre CRM, opportunité et PDF. |
| COR-22 | Probabilité en pourcentage. Le zéro reste distinct d’une valeur absente. |
| COR-23 | Fiche PDF comparée au CRM sur le même dossier. Source et statut restitués, besoin, coordonnées, commercial et notes confirmés. Trois PDF relus, dont un sur trois pages avec 95 observations. Accès OWN vérifié. |
| COR-24 | Passage direct du CRM vers la pro forma puis la vente sans devis. Rejeu idempotent et chaîne vente, facture, paiement et remise avec procès-verbal archivé. |

Les modalités de chaque contrôle et le lien vers les preuves figurent dans la [matrice corrective](27-matrice-exigences-correctives.md) et la [matrice de tests](28-matrice-tests-global-04.md).

## 2. Corrections supplémentaires

Les contrôles connexes ont couvert la reprise de saisie pro forma, la récupération des notes CRM historiques, la synchronisation des habilitations et des essais en cours, ainsi que la remise du véhicule provenant d’une vente directe. Le retour d’essai tient compte de l’horloge de la base pour rendre la clôture immédiate cohérente sur les deux écrans. [CRM vers Ventes](19-rapport-workflow-crm-ventes.md) · [Essais](17-rapport-essais-routiers.md)

## 3. Anomalies techniques traitées

Deux suites PDF partageaient des noms de fichiers temporaires. Chaque suite crée son propre répertoire, ce qui a résolu les échecs de lecture de PDF vides lors du rejeu. Sur COR-23, une source CRM valide était présentée comme inconnue. Les libellés autorisés ont été ajoutés et le statut enregistré est désormais visible. Une réponse statique HTTPS 403 est apparue après la copie du build dans le montage de recette. Le droit de traversée du répertoire a été rétabli et l’index servi correspond au build. [Rejeu PDF ciblé](preuves/pdf-marques-rejeu-isole-sockets.tap) · [Deux intégrations PDF/GED réussies](preuves/cor23-integrations-mysql.tap) · [Contrôle COR-23](preuves/cor23-comparaison-recette-elargie.log) · [Accès HTTPS](preuves/recette-utilisateur-acces.log)

## 4. Fichiers modifiés

- Backend métier. Configuration optionnelle de l’adresse d’écoute dans `env.ts` et `server.ts`. Routes CRM, SAV, atelier, Showroom, véhicules, ventes, livraisons, pro forma, facturation, pièces et contrats RH. Calcul des taxes dans `backend-node/src/shared/tax-calculation.ts`.
- Backend documentaire. `official-document.routes.ts`, `official-record-document.ts`, `commercial-document.ts`, `vehicle-document-image.ts`, `vehicle-inventory-document.ts` et `business-labels.ts`.
- Frontend. Écrans et formulaires des modules CRM, Showroom, pro forma, pièces, SAV, vente, véhicules, contrats et paramètres. Le composant `CommercialDiscountField.tsx` porte la saisie partagée des remises. Le bootstrap, le client API et le store d’authentification portent les contrôles de session et de révocation.
- Tests. Suites métier et intégrations associées. Les fichiers `document-marks-b33-pdf.test.ts` et `document-marks-b331-pdf.test.ts` isolent leurs sorties temporaires.
- Données et documentation. Migration 143, amorçage administratif dans `admin-provisioning.ts`, guide utilisateur et preuves ciblées. [Détails techniques](38-rapport-modifications-techniques.md)

<details>
<summary>Inventaire des fichiers applicatifs et des tests présents dans le diff de livraison</summary>

- `backend-node/database/migrations/143_francisation_referentiels_ged_checklist.sql`
- `backend-node/package-lock.json`
- `backend-node/package.json`
- `backend-node/src/config/env.ts`
- `backend-node/src/modules/billing/billing.routes.ts`
- `backend-node/src/modules/crm/crm.routes.ts`
- `backend-node/src/modules/deliveries/delivery.routes.ts`
- `backend-node/src/modules/documents/commercial-document.ts`
- `backend-node/src/modules/documents/official-document.routes.ts`
- `backend-node/src/modules/documents/official-record-document.ts`
- `backend-node/src/modules/documents/vehicle-document-image.ts`
- `backend-node/src/modules/documents/vehicle-inventory-document.ts`
- `backend-node/src/modules/hr/hr-contract.routes.ts`
- `backend-node/src/modules/parts/part-sales.routes.ts`
- `backend-node/src/modules/parts/part.routes.ts`
- `backend-node/src/modules/proformas/proforma.routes.ts`
- `backend-node/src/modules/sales/sale.routes.ts`
- `backend-node/src/modules/sales/sale.service.ts`
- `backend-node/src/modules/showroom/showroom.routes.ts`
- `backend-node/src/modules/vehicles/vehicle-technical-profile.ts`
- `backend-node/src/modules/vehicles/vehicle.routes.ts`
- `backend-node/src/modules/workshop/workshop.routes.ts`
- `backend-node/src/scripts/admin-provisioning.ts`
- `backend-node/src/server.ts`
- `backend-node/src/shared/business-labels.ts`
- `backend-node/src/shared/tax-calculation.ts`
- `backend-node/test/commercial-tax.test.ts`
- `backend-node/test/document-marks-b33-pdf.test.ts`
- `backend-node/test/document-marks-b331-pdf.test.ts`
- `backend-node/test/evolution-lca-sav-02-mysql.integration.test.ts`
- `backend-node/test/evolution-lca-sav-magasin-03-mysql.integration.test.ts`
- `backend-node/test/ged-contract-types-improvements.test.ts`
- `backend-node/test/sav-or04-09-mysql.integration.test.ts`
- `backend-node/test/sav-warranty-v1.test.ts`
- `backend-node/test/test-drive-return-gate.test.ts`
- `frontend/src/App.tsx`
- `frontend/src/api/erpHooks.ts`
- `frontend/src/api/hrHooks.ts`
- `frontend/src/components/AppBootstrap.tsx`
- `frontend/src/components/common/CommercialDiscountField.tsx`
- `frontend/src/modules/crm/CrmPage.tsx`
- `frontend/src/modules/crm/CrmTestDriveModal.tsx`
- `frontend/src/modules/crm/NewLeadModal.tsx`
- `frontend/src/modules/hr/ContractTypesManager.tsx`
- `frontend/src/modules/parts/PartQuotationsPanel.tsx`
- `frontend/src/modules/parts/PartSalesPanel.tsx`
- `frontend/src/modules/parts/SparePartsPage.tsx`
- `frontend/src/modules/proformas/ProformasPage.tsx`
- `frontend/src/modules/sales/SaleWizardModal.tsx`
- `frontend/src/modules/service/DiagnosticsPanel.tsx`
- `frontend/src/modules/service/RepairOrderDetailPage.tsx`
- `frontend/src/modules/settings/OperationalResourcesSettings.tsx`
- `frontend/src/modules/settings/SettingsPage.tsx`
- `frontend/src/modules/settings/VehicleLocationsSettings.tsx`
- `frontend/src/modules/showroom/ShowroomPage.tsx`
- `frontend/src/modules/vehicles/VehicleDetailPage.tsx`
- `frontend/src/services/apiClient.ts`
- `frontend/src/stores/authStore.ts`
- `frontend/src/types/index.ts`
- `frontend/test/app-bootstrap-refresh-race.behavior.test.ts`
- `frontend/test/commercial-workflow.test.ts`
- `frontend/test/crm-negotiation-ui.behavior.test.ts`
- `frontend/test/crm-stabilization.test.ts`
- `frontend/test/test-drive-return-gate.test.ts`

</details>

## 5. Migrations

La migration 143 a été appliquée au niveau 142, sur une copie historique représentative et sur un schéma neuf. Le rejeu est sans effet, et la reprise contrôlée vérifie l’état du runner et les données après interruption. Sur la seconde copie, 52 documents GED, 29 catégories de checklist instanciées et 14 éléments instanciés gardent les mêmes empreintes. La recette utilisateur a démarré au niveau 143 avec zéro avertissement historique. [Qualification MySQL](23-rapport-mysql-migrations.md) · [Démarrage recette](preuves/recette-utilisateur-bootstrap.log)

## 6. Suites automatisées

- Frontend Node.js 22. TypeScript, lint et build réussis. Suite standard à 1 113 réussites et zéro échec ou test ignoré. [TAP](preuves/frontend-standard-reprise-finale-sockets.tap) · [TypeScript et lint](preuves/frontend-lint-reprise-verifiee.log) · [Build](preuves/frontend-build-reprise-verifiee.log)
- Backend Node.js 22. TypeScript, lint et build réussis. Le passage standard après la correction PDF a 2 310 réussites et zéro échec. Les 110 cas conditionnels ignorés dans ce passage correspondent chacun à une preuve dédiée réussie, par intitulé et multiplicité. Les deux intégrations PDF/GED ciblées ont aussi été rejouées sur un schéma MySQL distinct, avec deux réussites et zéro test ignoré. [Suite backend](preuves/backend-standard-apres-cor23.tap) · [110 résultats dédiés](preuves/integrations-node22-final-1796100416/rapprochement-provisoire.tsv) · [Rapprochement final](preuves/cor23-rapprochement-final.json) · [Intégrations PDF/GED](preuves/cor23-integrations-mysql.tap)

## 7. Tests ciblés

Les contrôles techniques ont réutilisé les 20 parcours Chromium SAV/Magasin et 18 parcours GLOBAL-04 quand leur provenance restait applicable. Le rejeu final en HTTPS a comparé le CRM et trois PDF générés sur le schéma de recette, puis vérifié la fiche véhicule et l’inventaire. Les contrôles de concurrence et d’idempotence couvrent la consommation atelier et la vente directe. [Chromium](29-rapport-recette-chromium.md) · [CRM et PDF](preuves/cor23-comparaison-recette-elargie.log) · [Consommation concurrente](preuves/stock-sav-consommation-concurrente.tap)

## 8. Sécurité

Les preuves couvrent OWN et AGENCY, le cloisonnement inter-agences, la révocation de session, la confidentialité salariale, les permissions documentaires et la propagation sécurisée WSS/TLS. Le contrôle en recette a terminé l’enrôlement TOTP et une connexion complète sur un compte de contrôle distinct. Une connexion WSS authentifiée a confirmé l’agence active avec le certificat TLS de recette vérifié. Le compte du responsable est prêt pour son propre premier enrôlement. [RBAC](21-rapport-rbac-multi-agences.md) · [WSS et TLS](22-rapport-temps-reel-wss-tls.md) · [Connexion TOTP](preuves/cor23-comparaison-recette-elargie.log)

## 9. État de la recette

Le proxy Nginx et MySQL de qualification sont actifs. Le frontend HTTPS correspond au build contrôlé, le backend répond sur `/api/health` et le schéma dédié est au niveau 143. Les listes prospects, véhicules, clients, pièces, fournisseurs, factures, Showroom, pro formas, ventes et diagnostics répondent avec les permissions du compte de contrôle. Le jeu de départ contient trois prospects, un client, un véhicule commercial, un véhicule SAV rattaché au client, un fournisseur, un magasin et une pièce en stock. [Santé](preuves/recette-utilisateur-health.json) · [Contrôles et références fictives](preuves/cor23-comparaison-recette-elargie.log)

## 10. Limitations techniques

L’adresse de recette est locale à l’hôte. Le compte utilisateur de recette requiert l’enrôlement TOTP lors de sa première connexion. Le certificat HTTPS est propre à l’environnement isolé. Le backend de recette fonctionne comme un processus local Node.js. Nginx, l’API et le port MySQL de qualification écoutent sur la boucle locale. [Ports vérifiés](preuves/recette-utilisateur-ecoute.log) · [Conteneurs](preuves/recette-utilisateur-conteneurs.log)

## 11. Qualifications métier différées

Les campagnes métier exhaustives GLOBAL-04, SAV/Magasin, SAV historique et Stock/SAV historique, la réconciliation exhaustive de leurs matrices, les parcours Chromium supplémentaires et la consolidation documentaire par quotas sont différés pour la recette personnelle du responsable. Les éléments déjà réalisés restent consultables. [Matrices et réserves](39-rapport-levee-reserves-globales.md)

## 12. Accès et données de départ

Depuis le poste de recette, ouvrir [l’ERP LCA](https://localhost:34453) et utiliser `recette-global04@test.invalid`. Le mot de passe initial se trouve dans le fichier local privé `/tmp/lca-global04-recette.jYDyQHhh/acces-recette.txt`. L’écran de connexion guide le premier enrôlement de l’application d’authentification.

Le prospect Nadia Ékoué contient budget, probabilité et notes. Le client Camille Recette et le SUV Recette G04 sont disponibles pour les parcours commerciaux, la fiche A4 et l’inventaire. La Berline SAV Recette G04 est rattachée à Camille Recette pour les diagnostics SAV. Le magasin fictif G04 contient 12 unités de la référence G04-PIECE-01. [Guide de recette](37-guide-recette-utilisateur.md)

## 13. Verdict technique

**CORRECTIONS TERMINÉES — VALIDATION TECHNIQUE RÉUSSIE — ERP LCA PRÊT POUR RECETTE UTILISATEUR**

La validation fonctionnelle finale et la décision de mise en production relèvent du responsable du projet.
