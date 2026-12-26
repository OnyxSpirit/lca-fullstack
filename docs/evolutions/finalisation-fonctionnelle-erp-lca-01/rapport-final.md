# FINALISATION-FONCTIONNELLE-ERP-LCA-01 — rapport technique consolidé

## 1. Synthèse et verdict

**Verdict : FINALISATION FONCTIONNELLE ERP LCA — QUALIFICATION TECHNIQUE AVEC RÉSERVES.** Les parcours principaux pro forma, diagnostic et devis SAV ont été modifiés et exercés sur Node.js 22 et MySQL 8.4 isolés. Les 70 scénarios T-FIN sont qualifiés ou justifiés non applicables. La qualification technique **sans réserve** et la déclaration « prête pour recette finale » ne sont pas acquises : la passe globale d'intégrations conditionnelles ne peut pas être assimilée à une qualification complète. La recette fonctionnelle et visuelle appartient à Work.

Aucun commit, push, déploiement, traitement VPS, réinitialisation d'une base persistante ni suppression de ressource Docker n'a été effectué. Les archives antérieures sont conservées.

## 2. Évolutions et anomalies corrigées

- **Confidentialité VIN** : les nouvelles pro forma et leurs données documentaires, ainsi que la fiche A4, ne rendent plus le VIN ; les documents opérationnels et la facture définitive le conservent. Les archives historiques n'ont pas été réécrites.
- **Pro forma directe** : destinataire particulier ou entreprise enregistré sur la pro forma, sans création automatique de prospect/client ; transformation en vente par rattachement explicite, avec liens individuels des véhicules et prévention des doublons.
- **SAV** : devis de diagnostic gratuit ou payant, décision indépendante de la signature officielle, refus et révision ; rapport officiel ; sélection de pièces sans divulgation du prix au SAV ; demande de chiffrage Magasin, retour, invalidation d'un prix obsolète et émission du devis de réparation avant la décision client. La facture manuelle d'OR applique désormais la déduction du diagnostic, comme la facturation automatique.
- **Révision des réparations** : versionnement individuel et global, archive précédente et empreinte conservées, nouveau chiffrage et nouvelle décision. Les devis globaux refusés peuvent être révisés sans créer d'OR ; l'acceptation ultérieure conserve un OR unique par véhicule.
- **Documents** : types distincts « Devis de diagnostic » et « Rapport de diagnostic » dans le référentiel GED et les politiques de signatures/cachets. Les documents SAV officiels sont regroupés dans le dossier pour consultation et téléchargement ; le devis de réparation émis dispose aussi d'une action d'impression authentifiée.
- **Corrections Work** : modèle CRM sélectionnable indépendamment de la disponibilité commerciale ; désignation commerciale de véhicule sans version ; présentation du VIN absent et du millésime ; historique paginé des règlements du détail de vente alimenté par l'API des paiements de facture ; désignation du véhicule dans le diagnostic. Le moteur photographique n'a pas été modifié faute d'anomalie reproduite ; une photo réelle a été retrouvée dans l’annexe PDF et son lien au véhicule est resté intact après la vente.

Les causes confirmées étaient des jointures ou présentations supposant une version de catalogue, un sélecteur CRM filtré par disponibilité, un affichage de règlements fondé sur une propriété absente de la facture, et l'absence de transitions documentaires distinctes pour certains devis SAV. Un contrôle complémentaire a révélé que le dossier individuel ouvrait encore l’archive v1 d’un devis global révisé ; la requête de détail récupère désormais la révision globale courante, et le PDF v2 a été relu depuis cette route. Les corrections réutilisent les routes, permissions, composants et archives existants.

## 3. Composants et migrations

Fichiers et composants modifiés (répertoire de travail non commité) :

```text
backend-node/database/migrations/README.md
backend-node/scripts/qualification-conditional-integrations.sh
backend-node/src/modules/crm/crm.routes.ts
backend-node/src/modules/document-marks/document-mark.routes.ts
backend-node/src/modules/documents/business-document.service.ts
backend-node/src/modules/documents/commercial-document.ts
backend-node/src/modules/documents/document-access.ts
backend-node/src/modules/documents/document.routes.ts
backend-node/src/modules/documents/vehicle-document-specs.ts
backend-node/src/modules/proformas/proforma.routes.ts
backend-node/src/modules/sales/commercial-vehicle-groups.ts
backend-node/src/modules/sales/sale-multi.service.ts
backend-node/src/modules/workshop/workshop.routes.ts
backend-node/test/document-visual-standard.test.ts
backend-node/test/evolution-lca-sav-02-mysql.integration.test.ts
backend-node/test/evolution-lca-sav-magasin-03-mysql.integration.test.ts
backend-node/test/evolution-lca-sav-magasin-03.behavior.test.ts
backend-node/test/lot14c2-mysql-api.integration.test.ts
backend-node/test/multi-vehicle-documents-mysql.integration.test.ts
backend-node/test/operational-finance-mysql.integration.test.ts
backend-node/test/proforma-agency-rbac.test.ts
backend-node/test/sav-magasin-03-grouped-quote.integration.test.ts
backend-node/test/sav-internal-stock-return-mysql.integration.test.ts
backend-node/test/sav-warranty-validation-mysql.integration.test.ts
backend-node/test/signatures-cachets-correctif-mysql.integration.test.ts
backend-node/test/urgent-notification-wss-mysql.integration.test.ts
frontend/src/api/erpHooks.ts
frontend/src/modules/crm/LeadVehicleNeedsFields.tsx
frontend/src/modules/documents/DocumentsGedPage.tsx
frontend/src/modules/documents/documentPolicy.ts
frontend/src/modules/parts/SparePartsPage.tsx
frontend/src/modules/proformas/ProformasPage.tsx
frontend/src/modules/sales/EditSaleVehiclesModal.tsx
frontend/src/modules/sales/SaleDetailPage.tsx
frontend/src/modules/sales/SaleWizardModal.tsx
frontend/src/modules/service/DiagnosticsPanel.tsx
frontend/src/modules/vehicles/VehicleDetailPage.tsx
frontend/src/types/documents.ts
frontend/test/sav-magasin-ergonomie.test.ts
frontend/test/diagnostic-detail-workflow.test.ts
frontend/test/finalisation-sale-payments.test.ts
frontend/test/finalisation-vehicle-display.test.ts
frontend/test/sale-wizard.behavior.test.ts
backend-node/database/migrations/186_proforma_direct_recipient.sql
backend-node/database/migrations/187_diagnostic_fee_quotes.sql
backend-node/database/migrations/188_sav_store_pricing_requests.sql
backend-node/database/migrations/189_repair_quote_revisions.sql
backend-node/database/migrations/190_diagnostic_document_policies.sql
backend-node/database/migrations/191_grouped_repair_quote_revisions.sql
backend-node/test/finalisation-diagnostic-quote-mysql.integration.test.ts
backend-node/test/finalisation-proforma-mysql.integration.test.ts
backend-node/test/finalisation-sale-payments-mysql.integration.test.ts
docs/evolutions/finalisation-fonctionnelle-erp-lca-01/rapport-final.md
docs/evolutions/finalisation-fonctionnelle-erp-lca-01/guide-recette-work.md
frontend/src/modules/parts/SavPricingRequestsPanel.tsx
```

Les modifications existantes du répertoire de travail ont été préservées.

| Migration additive | Objet | Qualification |
|---|---|---|
| 186 `proforma_direct_recipient` | Instantané du destinataire direct, sans client automatique | Installation et suite pro forma isolées |
| 187 `diagnostic_fee_quotes` | Devis et décisions du diagnostic | Suite diagnostic MySQL 8.4 |
| 188 `sav_store_pricing_requests` | Chiffrage SAV–Magasin | Suite diagnostic et régression SAV |
| 189 `repair_quote_revisions` | Révisions du devis individuel | Suite diagnostic avec archives v1/v2 |
| 190 `diagnostic_document_policies` | Types GED et politiques documentaires distincts | Reprise déterministe documentée dans le README, rejeu et installation fraîche isolée |
| 191 `grouped_repair_quote_revisions` | Révisions du devis global | Montée de version, rejeu, installation fraîche et scénario refus → révision → acceptation |

Les migrations 190 et 191 ont été vérifiées jusqu'au niveau 191, avec zéro avertissement historique, sur une base neuve isolée ; la version 191 s'est rejouée sans effet sur une base déjà migrée. Un ancien devis global existant est resté en révision 1 avec sa référence et son archive. Les migrations exécutées n'ont pas été réécrites.

Aucun nouveau scope RBAC n'a été ajouté. Les capacités existantes `service.diagnostic.prepare`, `service.diagnostic.decide`, `parts.sav_pricing.*`, `document.signature.apply` et `stamp.use` restent contrôlées par agence. Les politiques et compatibilités des cachets historiques ont été étendues aux deux types GED sans attribution automatique de rôle.

## 4. Qualification exécutée

- `backend-node`: build TypeScript réussi ; `frontend`: lint TypeScript et build Vite réussis ; `git diff --check` réussi.
- Node 22/MySQL 8.4 isolés : `finalisation-proforma-mysql.integration.test.ts`, `finalisation-diagnostic-quote-mysql.integration.test.ts`, `sav-magasin-03-grouped-quote.integration.test.ts`, `signatures-cachets-correctif-mysql.integration.test.ts` et `operational-finance-mysql.integration.test.ts` réussis. Les PDF réellement générés ont été relus avec Poppler dans les suites documentaires ; la pro forma a également été contrôlée avec `pdfinfo` et sur son nom de téléchargement.
- WSS/TLS : `wss-proxy-mysql.integration.test.ts` et `urgent-notification-wss-mysql.integration.test.ts` réussis à travers Nginx et une chaîne de certificat vérifiée.
- La suite comptable MySQL dédiée `recette-accounting-schemes-mysql.integration.test.ts` a réussi sous Node 22 et MySQL 8.4 isolés : événement de facture automobile, ventilation VN/VO, écritures équilibrées, et mise en régularisation d'un document historique dépourvu de nature VN/VO.
- La suite `sav-internal-stock-return-mysql.integration.test.ts` a réussi dans ses deux variantes sur MySQL 8.4 isolé, après alignement de ses prérequis de devis de diagnostic, chiffrage Magasin et politiques de cachet : demande interne, livraisons, consommations, retours, facture, paiements et restitution.
- La suite `finalisation-sale-payments-mysql.integration.test.ts` a réussi sous Node 22/MySQL 8.4 isolés : vente liée à une facture automobile soldée, montant encaissé et solde du détail de vente rapprochés du règlement renvoyé par l'API paginée.
- Trois tests backend locaux ciblés de présentation documentaire, RBAC pro forma et comportement SAV–Magasin réussis. Les suites MySQL `evolution-lca-sav-02` et `lot14c2` lancées avant la reprise se sont terminées avec succès.
- Le premier passage conditionnel étendu a réussi avec **140 réussites, zéro échec et 85 ignorés** ; ces 85 cas ne sont **pas** déclarés qualifiés. L'inventaire recense 195 cas conditionnels. Les tests multivéhicules à identifiants figés n'ont pas été qualifiés sur une base fraîche : leur jeu de données historique spécifique n'est pas disponible. Le présent verdict ne revendique donc aucune qualification globale de ces intégrations.
- La commande frontend `npm test` n'a pas démarré dans le bac à sable car le CLI `tsx` ne pouvait ouvrir son socket local. Une passe générale alternative sous Node 24 a été interrompue après des échecs sans rapport direct ; elle ne sert pas de preuve globale. Les tests frontend du périmètre ont été lancés sous Node 22 : 19 assertions ont réussi immédiatement ; les trois assertions du test de navigation ont réussi après montage du dépôt complet, et les deux assertions d’ergonomie après alignement d’un libellé attendu sur celui déjà présent dans l’interface. Cette exécution ciblée ne vaut pas qualification globale des 264 fichiers de test frontend.
- Après la reprise, les rendus automatisés du VIN et du millésime absents et d'une vente soldée avec règlement paginé ont réussi sous Node 22 ; les six assertions du contrat du détail de vente et le lint TypeScript ont également réussi localement. Une tentative de qualification Docker avait été différée par une limite d'usage du contrôle automatique d'approbation ; son exécution ultérieure sous Node 22 a réussi.
- Un lot ciblé de neuf fichiers de tests frontend couvrant les composants touchés a ensuite réussi sous Node 22 : **32 réussites, zéro échec, zéro test ignoré**. Cette preuve reste distincte de la passe globale des 264 fichiers de test.
- Après ajout de l'action **Imprimer** sur le devis de réparation émis, quatre tests ciblés du dossier diagnostic ont réussi sous Node 22, dont la vérification automatisée du chargement du PDF authentifié et de l'appel à `print()` ; lint TypeScript, build Vite et `git diff --check` ont réussi. Le PDF réel avait déjà été obtenu et relu dans la suite MySQL documentaire.

Les traces initiales conservées sont dans [`preuves/etats-conteneurs.txt`](preuves/etats-conteneurs.txt) (11 conteneurs terminés avec code 0) et les journaux voisins : [`pro forma et photographie`](preuves/lca-fin01-node22-proforma-photo-20261218.log), [`diagnostic et finance`](preuves/lca-fin01-node22-diagnostic-financial-cases-20261218.log), [`facture après déduction`](preuves/lca-fin01-node22-diagnostic-deduction-retry-20261218.log), [`logistique SAV`](preuves/lca-fin01-node22-stock-return-handover-20261218.log), [`rendu du prix SAV`](preuves/lca-fin01-node22-frontend-pricing-20261218.log), [`rendus véhicule et règlements`](preuves/lca-fin01-node22-frontend-final-renders-20261219.log), [`vente et règlements réels`](preuves/lca-fin01-node22-sale-payments-20261219.log), [`lot frontend ciblé`](preuves/lca-fin01-node22-frontend-targeted-final-20261219.log), [`impression du devis SAV`](preuves/lca-fin01-node22-sav-print-20261219.log), [`comptabilité automobile`](preuves/lca-fin01-node22-accounting-vehicle-20261219.log), [`devis global révisé`](preuves/lca-fin01-node22-grouped-document-current-retry-20261218.log), [`cachets`](preuves/lca-fin01-node22-marks190-retry-20261218.log), [`trésorerie`](preuves/lca-fin01-node22-operational-finance-20261218.log), [`WSS`](preuves/lca-fin01-node22-wss-proxy-20261218.log), [`notifications TLS`](preuves/lca-fin01-node22-wss-notifications-20261218.log), [`installation fraîche 191`](preuves/lca-fin04-node22-fresh191-20261218.log) et [`rejeu 191`](preuves/lca-fin01-node22-replay191-20261218.log). Les journaux frontend ciblés figurent dans le même dossier.

## 5. Matrice T-FIN-01 à T-FIN-70

Abréviations de preuve : **P** = suite `finalisation-proforma-mysql`; **S** = `finalisation-diagnostic-quote-mysql`; **G** = `sav-magasin-03-grouped-quote`; **F** = `operational-finance-mysql`; **D** = `signatures-cachets-correctif-mysql`; **W** = tests WSS/TLS ; **C** = compilation/lint/build et tests locaux ciblés. « Partiel » signifie qu'une preuve complémentaire adaptée manque, même lorsque le code est présent.

| ID | Scénario | État | Preuve ou réserve |
|---|---|---|---|
| T-FIN-01 | Pro forma individuelle sans VIN | IMPLÉMENTÉ ET QUALIFIÉ | P, texte PDF |
| T-FIN-02 | Pro forma multivéhicule sans VIN | IMPLÉMENTÉ ET QUALIFIÉ | P, trois véhicules |
| T-FIN-03 | Annexes techniques sans VIN | IMPLÉMENTÉ ET QUALIFIÉ | P, annexe « Fiche véhicule » présente ; texte intégral, métadonnées et nom de PDF sans VIN |
| T-FIN-04 | Fiche A4 sans VIN | IMPLÉMENTÉ ET QUALIFIÉ | P, texte PDF |
| T-FIN-05 | Facture définitive avec VIN | DÉJÀ CONFORME ET VÉRIFIÉ | P, texte PDF |
| T-FIN-06 | Liens internes véhicules/documents | IMPLÉMENTÉ ET QUALIFIÉ | P, clés des trois lignes de vente |
| T-FIN-07 | Destinataire direct particulier | IMPLÉMENTÉ ET QUALIFIÉ | P, API et base |
| T-FIN-08 | Destinataire direct entreprise | IMPLÉMENTÉ ET QUALIFIÉ | P, API et PDF |
| T-FIN-09 | Persistance après actualisation | IMPLÉMENTÉ ET QUALIFIÉ | P, lecture API après mise à jour |
| T-FIN-10 | Émission/PDF direct | IMPLÉMENTÉ ET QUALIFIÉ | P, archive GED et PDF |
| T-FIN-11 | Reprise sans doublon client | IMPLÉMENTÉ ET QUALIFIÉ | P, contrôle 409 et liens |
| T-FIN-12 | Prospect existant | IMPLÉMENTÉ ET QUALIFIÉ | P, opportunité CRM existante, émission et PDF |
| T-FIN-13 | Client existant | IMPLÉMENTÉ ET QUALIFIÉ | P, création, émission et PDF |
| T-FIN-14 | Direct multivéhicule | IMPLÉMENTÉ ET QUALIFIÉ | P, quantité 2 + véhicule identifié |
| T-FIN-15 | Devis diagnostic payant | IMPLÉMENTÉ ET QUALIFIÉ | S, émission/consultation |
| T-FIN-16 | Devis diagnostic gratuit | IMPLÉMENTÉ ET QUALIFIÉ | S, refus et nouvelle décision |
| T-FIN-17 | Signature/cachet du devis | IMPLÉMENTÉ ET QUALIFIÉ | S et D, snapshots et PDF |
| T-FIN-18 | Blocage avant acceptation | IMPLÉMENTÉ ET QUALIFIÉ | S, réponses HTTP 409 |
| T-FIN-19 | Blocage API | IMPLÉMENTÉ ET QUALIFIÉ | S, appels directs |
| T-FIN-20 | Accord et démarrage | IMPLÉMENTÉ ET QUALIFIÉ | S, D02 → D03 |
| T-FIN-21 | Refus et clôture | IMPLÉMENTÉ ET QUALIFIÉ | S, clôture sans intervention |
| T-FIN-22 | Refus sans facture | IMPLÉMENTÉ ET QUALIFIÉ | S, facturation refusée |
| T-FIN-23 | Révision/accord nouveau | IMPLÉMENTÉ ET QUALIFIÉ | S, archives et décision |
| T-FIN-24 | Rapport officiel | IMPLÉMENTÉ ET QUALIFIÉ | S, PDF relu |
| T-FIN-25 | Rapport avant Magasin | IMPLÉMENTÉ ET QUALIFIÉ | S, zéro ligne chiffrée |
| T-FIN-26 | Signature/cachet rapport | IMPLÉMENTÉ ET QUALIFIÉ | S et D, snapshots et PDF |
| T-FIN-27 | Catalogue SAV sans prix | IMPLÉMENTÉ ET QUALIFIÉ | S, acteur SAV seul |
| T-FIN-28 | API sans tarif sensible | IMPLÉMENTÉ ET QUALIFIÉ | S, réponse contrôlée |
| T-FIN-29 | Pièce disponible | IMPLÉMENTÉ ET QUALIFIÉ | S, sélection catalogue |
| T-FIN-30 | Pièce indisponible | IMPLÉMENTÉ ET QUALIFIÉ | S, sélection et note de délai |
| T-FIN-31 | Transmission Magasin | IMPLÉMENTÉ ET QUALIFIÉ | S, demande persistée |
| T-FIN-32 | Pas de doublon de demande | IMPLÉMENTÉ ET QUALIFIÉ | S, même identifiant au rejeu |
| T-FIN-33 | Chiffrage Magasin | IMPLÉMENTÉ ET QUALIFIÉ | S, prix par ligne |
| T-FIN-34 | Prix spécifique/catalogue | IMPLÉMENTÉ ET QUALIFIÉ | S, prix spécifique et tarif catalogue inchangé |
| T-FIN-35 | Retour au SAV | IMPLÉMENTÉ ET QUALIFIÉ | S, transmission effective |
| T-FIN-36 | Prix visible après retour | IMPLÉMENTÉ ET QUALIFIÉ | API et rendu automatisé Node 22 : « À chiffrer » avant retour, prix affiché après retour |
| T-FIN-37 | SAV sans modification tarifaire | IMPLÉMENTÉ ET QUALIFIÉ | S, réponses 403 |
| T-FIN-38 | Permissions cumulées | IMPLÉMENTÉ ET QUALIFIÉ | S, même acteur pour SAV/Magasin |
| T-FIN-39 | Quantité invalide le prix | IMPLÉMENTÉ ET QUALIFIÉ | S, état STALE |
| T-FIN-40 | Nouvelle demande | IMPLÉMENTÉ ET QUALIFIÉ | S, nouvelle révision ciblée |
| T-FIN-41 | Devis sans pièce | IMPLÉMENTÉ ET QUALIFIÉ | G, deux prestations seules |
| T-FIN-42 | Blocage chiffrage incomplet | IMPLÉMENTÉ ET QUALIFIÉ | S, HTTP 409 |
| T-FIN-43 | Émission avant accord | IMPLÉMENTÉ ET QUALIFIÉ | S et G, archives |
| T-FIN-44 | Consultation/téléchargement/impression | CORRIGÉ ET QUALIFIÉ | PDF HTTP réel relu ; bouton Imprimer, chargement authentifié et appel à `print()` vérifiés sous Node 22 |
| T-FIN-45 | Attente de décision | IMPLÉMENTÉ ET QUALIFIÉ | S/G, état QUOTED conservé |
| T-FIN-46 | Accord et OR unique | IMPLÉMENTÉ ET QUALIFIÉ | S/G, acceptation rejouée |
| T-FIN-47 | Refus sans OR | IMPLÉMENTÉ ET QUALIFIÉ | G, zéro OR après refus |
| T-FIN-48 | Diagnostic payant puis réparation refusée | IMPLÉMENTÉ ET QUALIFIÉ | S, facture payante conservée et aucun OR après refus |
| T-FIN-49 | Diagnostic déductible sans double facture | IMPLÉMENTÉ ET QUALIFIÉ | S, facture OR réelle : 20 000 HT, déduction 10 000 HT, TVA 1 800, total 11 800 ; ligne liée au diagnostic, facture unique |
| T-FIN-50 | Diagnostic non déductible | IMPLÉMENTÉ ET QUALIFIÉ | S, déduction zéro et facture payante maintenue |
| T-FIN-51 | Pas de sortie de stock au chiffrage | IMPLÉMENTÉ ET QUALIFIÉ | S, compteur de mouvements stable |
| T-FIN-52 | Pas d'écriture au chiffrage | IMPLÉMENTÉ ET QUALIFIÉ | S, compte d'écritures stable |
| T-FIN-53 | Demandes internes de pièces | IMPLÉMENTÉ ET QUALIFIÉ | Suite logistique SAV, deux variantes : création, consultation Magasin, livraisons et réception |
| T-FIN-54 | Consommations/retours | IMPLÉMENTÉ ET QUALIFIÉ | Suite logistique SAV, deux variantes : consommation, retours, quarantaine, restockage et quantités finales |
| T-FIN-55 | Facturation SAV | IMPLÉMENTÉ ET QUALIFIÉ | G, facture globale unique |
| T-FIN-56 | Encaissement SAV | IMPLÉMENTÉ ET QUALIFIÉ | G/F, deux paiements puis soldée |
| T-FIN-57 | Transfert de caisse | DÉJÀ CONFORME ET VÉRIFIÉ | F, transit, réception et équilibrage |
| T-FIN-58 | Notifications chiffrage | IMPLÉMENTÉ ET QUALIFIÉ | S, demande/retour persistés ; W, acheminement TLS |
| T-FIN-59 | Cloisonnement inter-agences | IMPLÉMENTÉ ET QUALIFIÉ | S, accès SAV refusé à une autre agence |
| T-FIN-60 | OWN/AGENCY | IMPLÉMENTÉ ET QUALIFIÉ | S, accès OWN et AGENCY distincts sur même dossier |
| T-FIN-61 | Dossiers historiques | NON APPLICABLE | Projet encore en développement, sans sauvegarde de base historique à migrer selon le responsable ; migrations/rejeu et conservation d'archives existantes contrôlés sur bases isolées |
| T-FIN-62 | Sélecteur CRM | CORRIGÉ ET QUALIFIÉ | P, modèle indisponible et deux besoins |
| T-FIN-63 | Désignation sans version | CORRIGÉ ET QUALIFIÉ | P, facture PDF |
| T-FIN-64 | VIN absent et millésime | CORRIGÉ ET QUALIFIÉ | Rendu automatisé ciblé et lint sous Node 22 : libellés explicites pour VIN et année absents |
| T-FIN-65 | Règlements du détail de vente | CORRIGÉ ET QUALIFIÉ | Rendu frontend Node 22 et API MySQL réelle : facture automobile soldée, 118 000 encaissés, solde zéro, règlement paginé concordant |
| T-FIN-66 | Désignation dans diagnostic | CORRIGÉ ET QUALIFIÉ | S, réponse API sur véhicule sans version |
| T-FIN-67 | Photographies préservées | DÉJÀ CONFORME ET VÉRIFIÉ | P, photo réelle dans le PDF et lien intact après vente |
| T-FIN-68 | Archivage et idempotence | IMPLÉMENTÉ ET QUALIFIÉ | S/G/D, empreintes v1/v2 et rejouabilité |
| T-FIN-69 | Événements comptables | DÉJÀ CONFORME ET VÉRIFIÉ | F et suite comptable MySQL dédiée : écritures SAV/Magasin et ventes VN/VO équilibrées ; document ancien incomplet mis en régularisation |
| T-FIN-70 | Compilation et tests UI | IMPLÉMENTÉ ET QUALIFIÉ | Lint/build frontend réussis ; lot ciblé Node 22 de neuf fichiers, 32 réussites, zéro échec/ignoré |

## 6. Non-régression financière et compatibilité

Les suites **S** et **G** ne créent pas d'OR avant accord ; **S** conserve le nombre de factures, commandes, mouvements de pièces et écritures pendant le chiffrage. La facture du diagnostic payant est émise une seule fois et demeure due après refus des réparations ; le devis déductible porte la déduction HT attendue. **G** crée une seule facture globale puis deux règlements jusqu'au solde zéro. **F** vérifie les encaissements SAV/Magasin, le débit à l'envoi, le crédit à la réception, les fonds en transit, les restitutions, la concurrence, l'idempotence des événements et des écritures équilibrées avec schémas fictifs activés uniquement dans la base isolée. Les règles de caisse et le plan comptable existants n'ont pas été modifiés.

Les devis historiques émis restent consultables par leur ancienne clé d'archive. Les nouvelles révisions utilisent une clé différente ; aucun ancien PDF signé/cacheté n'est régénéré. Les colonnes de révision ont une valeur par défaut 1. Les conditions nouvelles du diagnostic ne sont pas imposées aux dossiers historiques déjà engagés par les migrations.

## 7. Réserves et actions restantes

1. Qualifier les intégrations conditionnelles applicables dans leurs modes dédiés avant toute déclaration de qualification globale. L'inventaire de 195 cas contient des tests à prérequis anciens ; leurs 85 ignorés dans la passe globale ne sont pas des succès. La restauration d'une sauvegarde historique n'est pas requise pour ce projet encore en développement.
2. Terminer la recette fonctionnelle et visuelle par Work, notamment impression sur équipement réel, présentation responsive et parcours réels. Codex n'a pas effectué cette recette.

Le code est prêt pour la poursuite de la qualification technique ciblée. Le présent verdict n'autorise ni mise en production ni déclaration de recette finale réussie.
