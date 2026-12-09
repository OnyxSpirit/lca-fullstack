# Rapport final consolidé — stabilisation comptabilité et trésorerie LCA

**Date de qualification : 9 décembre 2026.** **Verdict : STABILISATION TECHNIQUE NON VALIDÉE — CORRECTIONS RÉSIDUELLES NÉCESSAIRES.** Ce verdict porte sur les onze axes du présent lot. Les 88 références de la recette comptable antérieure sont conservées dans la matrice de la section J, sans nouvelle qualification globale ni changement de leurs arbitrages.

## A. Synthèse exécutive

| Périmètre | Corrigé et qualifié sur les contrôles disponibles | Déjà conforme, préservé | Partiel | Hors périmètre ajouté |
|---|---:|---:|---:|---:|
| 11 axes du lot | 6 | 0 | 5 | 0 |
| 88 références antérieures | 79 | 1 | 8 (6 qualifications restantes, 2 analysées selon périmètre) | 0 |

Les cinq anomalies ANO-CPT et l'activation comptable maîtrisée EVO-CPT-05 sont corrigées. Les mécanismes de transit opérationnel, de sélection des schémas et de ventilation des factures client ont été étendus dans le moteur existant. Ils ne couvrent pas encore de façon démontrée tous les circuits demandés : rapprochement complet des retours de fonds, distinction fiable VN/VO, avoirs par nature, achats fournisseurs et règlements, rémunérations et cotisations, stocks et absence de double produit SAV–Magasin. Les six qualifications transversales du précédent rapport demeurent ouvertes. Aucune recette fonctionnelle ou visuelle manuelle, aucun commit, push ou déploiement n'ont été réalisés.

## B. Matrice des onze axes

| Référence | Constat et cause confirmée | Intervention | Preuve technique | Statut |
|---|---|---|---|---|
| ANO-CPT-001 | Quatre libellés du détail de décaissement RH exposaient « Treasury ». | Libellés français ciblés. | Recherche statique ciblée ; lint et build frontend Node 22. | Corrigé |
| ANO-CPT-002 | Taille de page des budgets fixée à 4 ; résultats filtrés non paginés selon le standard. | Réemploi de `useClientPagination` avec 10/20/50/100 sur les résultats filtrés. | TypeScript et build frontend ; comportement UI non recetté manuellement. | Corrigé, qualification UI utilisateur restante |
| ANO-CPT-003 | Contrôles incohérents entre brouillon, exercice et période. | Préparation permise en exercice brouillon/période ouverte ; comptabilisation et contrepassation exigent exercice et période ouverts ; dates vérifiées. | `recette-accounting-draft-mysql` et `recette-accounting-integration-reference-mysql` réussis avant la dernière interruption. | Corrigé |
| ANO-CPT-004 | Mode PDF synthétique exposé comme énumération. | Libellé « Synthétique ». | PDF réel généré et relu par `operational-finance-mysql`. | Corrigé |
| ANO-CPT-005 | Métadonnées d'agence et dates d'exports financiers hétérogènes. | Métadonnées communes françaises ; dates Excel typées et formatées. | CSV/XLSX/PDF réels générés et relus par `operational-finance-mysql`. | Corrigé |
| EVO-CPT-01 | Comptes opérationnels et transit non configurables dans la comptabilité centrale. | Liaisons de transit SAV/Magasin par agence et période, sélection des caisses, résolution dans les lignes de schéma. | Test MySQL SAV/Magasin, retour sortant/entrant et cloisonnement réussi ; rapprochement de bout en bout avec le flux financier à qualifier. | Partiel |
| EVO-CPT-02 | Sélection sur événement/agence/date seulement. | Conditions structurées de service, sens et type de facture ; refus des recouvrements ambigus. | Test MySQL final réussi : service, facture véhicule/atelier, chevauchement, dates et agence. VN/VO reste indifférencié. | Partiel |
| EVO-CPT-03 | Montants agrégés insuffisants pour les factures mixtes. | Catégories HT à partir des lignes conservées, rapprochement en-tête, remise, taxe, diagnostic négatif, régularisation si divergence. | Test MySQL final réussi sur les cas client mixtes ; avoirs et natures fournisseur non qualifiés. | Partiel |
| EVO-CPT-04 | Couverture inégale selon les opérations métier. | Réemploi des événements existants et des circuits dédiés ; aucune imputation métier arbitraire. | Matrice D ; plusieurs producteurs ou données de nature manquent. | Partiel |
| EVO-CPT-05 | Création active et traitement historique potentiellement implicite. | Brouillon, validation à l'activation, borne prospective, prévisualisation en lecture seule ; neutralisation tracée du couple contrepassé avant écriture et contrepassation nette d'un original déjà posté. | Test MySQL final réussi : brouillon, borne, historique, idempotence, concurrence, deux états du couple original/inverse. | Corrigé |
| EVO-CPT-06 | Test financier à date figée et lacunes de qualification. | Date de test dynamique, assertions sur exports réels, tests MySQL ciblés nouveaux. | Suites ciblées listées en E, compilation et build ; matrice T-STAB encore partielle sur plusieurs circuits. | Partiel |

## C. Modifications techniques

| Fichier ou groupe | Rôle |
|---|---|
| `frontend/src/modules/hr/BudgetExpenseDisbursement.tsx`, `HrAdministrationPage.tsx` | Libellés et pagination RH. |
| `backend-node/src/modules/accounting/accounting-entry.service.ts` | Contrôles d'exercice/période, préparation, comptabilisation et contrepassation. |
| `backend-node/src/modules/reports/financial-export-metadata.ts`, `financial-dashboard.routes.ts`, `financial-report.routes.ts` | Métadonnées communes et exports financiers français. |
| `backend-node/src/modules/accounting/accounting-operational-mapping.service.ts`, `accounting.routes.ts` | Liaisons opérationnelles par agence, dates, comptes imputables et audit. |
| `backend-node/src/modules/accounting/accounting-integration.service.ts`, `accounting-integration.routes.ts` | Schémas conditionnels, ventilation, activation, prévisualisation, neutralisation et idempotence. |
| `frontend/src/modules/treasury/OperationalAccountingMappings.tsx`, `AccountingPage.tsx`, `AccountingAutomationPanels.tsx`, `frontend/src/api/accountingIntegrationHooks.ts` | Paramétrage et lecture des liaisons et schémas dans l'interface existante. |
| Tests `recette-accounting-{draft,integration-reference,schemes}-mysql`, `operational-finance-mysql`, `correctif-selecteurs-plan-comptable-lca-01-mysql` | Qualifications ciblées sur MySQL isolé. |
| `docs/qualifications/qualification-parametrage-comptable-lca-01/guide-parametrage-comptable-work.md` | Guide exact de paramétrage et de mise en service. |

Les événements comptables existants et le runner de migration sont réutilisés ; aucun nouveau déclencheur métier ni moteur parallèle n'a été créé. Les deux nouveaux services ciblés centralisent des règles auparavant absentes : liaison opérationnelle et métadonnées d'export. Les migrations additives uniques **176 à 180** ajoutent les états/conditions et la borne de schéma, les liaisons de transit, la contrainte de ligne corrigée, les composantes de facture, l'état de tentative neutralisée et la condition de type de facture. La migration 177 corrige additivement une étape de 176 reconnue à tort comme satisfaite par le runner sur une contrainte préexistante ; le journal de 176 n'a pas été falsifié. Aucune migration antérieure n'a été modifiée.

## D. Couverture comptable réelle

| Opération | Événement ou traitement | Critères et sources | Résolution | Couverture |
|---|---|---|---|---|
| Facture client véhicule, atelier, pièces, accessoires, livraison | `INVOICE_ISSUED` | Type de facture enregistré, agence/date ; total, taxe, lignes HT réconciliées | Schéma actif configuré ; créance et produits selon comptes choisis | Partielle : type VN/VO et origine de livraison non démontrés |
| Encaissement client et acompte | `PAYMENT_CONFIRMED` | Montant, compte financier, agence/date | Schéma de règlement distinct | Partielle selon origine/acompte |
| Annulation d'encaissement | `PAYMENT_CANCELLED` | Référence source | Contrepassation dédiée existante | Traitement dédié ; variantes à qualifier |
| Avoir et remboursement client | `CREDIT_NOTE_ISSUED`, `PAYMENT_REFUNDED` | Montants agrégés, compte financier du remboursement | Événements distincts | Partielle : nature/TVA d'origine non prouvées |
| Facture fournisseur et règlement | `SUPPLIER_INVOICE_VALIDATED`, mouvement de trésorerie selon cas | Agrégats et liaisons existants | Schéma de facture ; règlement à rapprocher de la dette | Partielle ; ventilation et distinction complète non démontrées |
| Dépense et décaissement budgétaires | Événements existants de décaissement | Montant, compte financier | Engagement ≠ charge ≠ paiement | Partielle pour charge ; flux financier qualifié |
| Trésorerie centrale, transfert et contrepassation | Événements existants | Sens, compte lié, montant | Schéma central ; conservation financière | Partielle en comptabilité ; financier qualifié |
| Caisse SAV et Magasin, transferts | `OPERATIONAL_TRANSFER_*` | Service, agence/date, transit, compte financier | Liaisons opérationnelles et schémas distincts | Partielle : départ/réception qualifiés ; retour à qualifier |
| Paiement électronique directement central | Règlement central | Compte financier central | Pas de transit opérationnel | Qualifié sur cas ciblé |
| Rémunérations, cotisations, prestations externes | Décaissement disponible ; constatation séparée non établie | Données de dette/charge insuffisantes | Décision comptable et producteur fiable requis | Décision nécessaire |
| Stock interne et acquisition | Traitement dédié de qualification comptable | Référence d'acquisition, écriture associée | Circuit dédié existant, sans deuxième automatisme | Traitement dédié ; valorisation à décider |
| Immobilisation et amortissement | Traitement dédié d'échéancier/dotation | Valeur, durée, méthode, statut | Unicité de l'échéance et écriture liée | Traitement dédié qualifié sur cas ciblé |

Les exemples du guide ne prescrivent aucun numéro de compte. Les opérations sans données source fiables restent en régularisation ou hors activation ; aucune écriture forfaitaire n'est inventée.

## E. Qualification technique

**Environnement.** Node.js 22.23.2 ; MySQL 8.4 en instance explicitement étiquetée `environment=isolated`, base fictive version 173 copiée avant toute migration. Installation fraîche, montée historique isolée, rejeu du runner et reprise simulée après DDL de 179 ont été vérifiés. La reprise de 179 a conservé le journal `RUNNING` et constaté les postconditions réelles avant `RECOVERED`. Après l'interruption, l'instance isolée a été redémarrée sur autorisation explicite. Le test étendu des schémas a réussi (1/1, aucun ignoré), le runner officiel a rejoué jusqu'à 180 sur copie et base fraîche avec zéro avertissement, les versions 176–180 et la colonne `condition_invoice_type` ont été vérifiées, zéro `FAILED_PARTIAL` subsiste, et l'ERP a démarré sur la base fraîche (`/api/health` : `ok`). Les autres tests MySQL cités ci-dessous ont réussi avant ce dernier ajout ; ils ne sont pas déclarés rejoués.

| Réf. | Test exécuté et preuve | Résultat et limite |
|---|---|---|
| T-STAB-01 | Recherche ciblée des libellés ; lint/build frontend. | Passé techniquement ; recette visuelle interdite. |
| T-STAB-02 | Pagination commune 10/20/50/100 vérifiée dans le code ; lint/build. | Partiel : pas de test d'interaction filtre/compteur. |
| T-STAB-03 | `recette-accounting-draft-mysql`, brouillon exercice DRAFT. | Passé. |
| T-STAB-04 | Même suite, refus de poste en DRAFT. | Passé. |
| T-STAB-05 | Même suite, poste en exercice et période OPEN. | Passé. |
| T-STAB-06 | Même suite, période CLOSED. | Passé. |
| T-STAB-07 | `recette-accounting-integration-reference-mysql`, événement conservé en régularisation puis posté après ouverture. | Passé. |
| T-STAB-08 | Brouillons et contrepassations testés ; aucune écriture historique réelle modifiée. | Partiel : copie fictive sans écritures historiques postées. |
| T-STAB-09 | `operational-finance-mysql`, PDF réel relu. | Passé : « Synthétique ». |
| T-STAB-10 | Même suite, CSV/XLSX/PDF générés puis relus. | Passé pour les exports financiers ciblés. |
| T-STAB-11 | `recette-accounting-schemes-mysql`, liaison et écriture SAV. | Passé après 180. |
| T-STAB-12 | Même suite, liaison et écriture Magasin distinctes. | Passé après 180. |
| T-STAB-13 | `operational-finance-mysql`, départ/réception, conservation financière et écritures équilibrées sur les deux événements. | Passé sur cas ciblé ; solde du transit comptable non rapproché globalement. |
| T-STAB-14 | Même suite, annulation/restitution financière et écriture équilibrée d'annulation. | Partiel : couple original/inverse déjà posté non rapproché globalement. |
| T-STAB-15 | `recette-accounting-schemes-mysql`, retour sortant centre→transit et entrant transit→caisse SAV, deux écritures équilibrées de 1 000 FCFA. | Partiel : événements comptables fictifs, flux financier source non exécuté dans la même suite. |
| T-STAB-16 | Circuits centraux existants et absence de transit dans le chemin central. | Passé sur cas ciblé. |
| T-STAB-17 | MySQL service SAV/Magasin et type véhicule/atelier. | Passé sur critères disponibles ; VN/VO non distingué. |
| T-STAB-18 | `recette-accounting-schemes-mysql`, chevauchement refusé. | Passé après 180. |
| T-STAB-19 | Date prospective, agence et bornes des schémas testées. | Partiel : matrice inter-agences exhaustive non exécutée. |
| T-STAB-20 | `recette-accounting-schemes-mysql`, facture mixte pièces/main-d'œuvre/diagnostic. | Passé après 180. |
| T-STAB-21 | Même suite, remise et TVA ; égalité débits/crédits. | Passé après 180 ; arrondis extrêmes non couverts. |
| T-STAB-22 | Même suite, TVA nulle sans ligne de taxe. | Passé après 180. |
| T-STAB-23 | Suites de référence et fournisseur, événements d'annulation et avoir. | Partiel : ventilation de l'avoir d'origine non établie. |
| T-STAB-24 | `recette-accounting-supplier-integration-mysql` existant. | Partiel : règlement/dette source distincts non prouvés intégralement. |
| T-STAB-25 | Analyse des événements disponibles. | Non exécuté : constatation RH/cotisation distincte absente. |
| T-STAB-26 | Analyse des lignes de facture et du flux SAV–Magasin. | Non démontré : absence de double produit à qualifier. |
| T-STAB-27 | Circuit d'acquisition dédié conservé ; qualification précédente reprise. | Partiel : pas de nouveau cas transversal acquisition/paiement. |
| T-STAB-28 | `recette-accounting-depreciation-mysql`, échéancier et VNC. | Passé. |
| T-STAB-29 | Même suite, deuxième dotation refusée. | Passé. |
| T-STAB-30 | `recette-accounting-schemes-mysql`, statut DRAFT à création. | Passé après 180. |
| T-STAB-31 | Même suite, date d'activation prospective ; événement antérieur en régularisation. | Passé après 180. |
| T-STAB-32 | Même suite, `historicalPreview` en lecture seule. | Passé après 180, aperçu plafonné. |
| T-STAB-33 | Même suite : original et inverse sans écriture neutralisés avec tentatives `IGNORED` ; original déjà posté conservé, inverse posté, solde net nul ; rejeu idempotent. | Passé sur deux cas fictifs. |
| T-STAB-34 | Test MySQL d'une liaison SAV invisible depuis l'autre agence ; clôture étrangère refusée. | Passé pour la nouvelle liaison de transit ; autres variantes non rejouées. |
| T-STAB-35 | Test MySQL du scope OWN refusé pour la création d'une liaison ; permission AGENCY requise. | Passé pour la liaison ; matrice complète des routes d'intégration non rejouée. |
| T-STAB-36 | Deux traitements simultanés d'un événement ; une seule écriture. | Passé après 180. |
| T-STAB-37 | Date de test remplacée par `CURRENT_DATE`/lendemain ; suite financière. | Passé. |
| T-STAB-38 | `operational-finance-mysql`, transferts et fonds conservés. | Passé sur les circuits ciblés. |
| T-STAB-39 | Même suite, budget/réservation/décaissement. | Passé sur les cas ciblés ; pas de recette UI. |
| T-STAB-40 | `recette-accounting-draft-mysql` et suites financières antérieures, écritures et balances. | Partiel : grand livre et tous exports non rejoués après 180. |

**Contrôles de compilation et tests indépendants de MySQL.** Lint TypeScript backend et frontend, build backend et build frontend avec sortie alternative `/tmp/lca-stab-frontend-build`, `git diff --check`, ainsi que `accounting-fiscal-year-status`, `accounting-integration-collation` et `financial-workbook` (3/3, aucun ignoré) : réussis sous Node 22. Le contrôle officiel d'immuabilité a vérifié 147 migrations et n'a relevé ni doublon ni modification historique. Sa première exécution était bloquée par `git EPERM` dans le bac à sable ; la relance en lecture seule autorisée a réussi. La sortie habituelle du build frontend présentait un refus de droits préexistant ; aucun droit n'a été changé. Les suites MySQL conditionnelles ont été lancées avec leur variable de mode explicite et sans assimilation des tests ignorés par la suite standard. Aucune qualification globale HTTP, WebSocket/WSS ou TLS de l'ERP n'est revendiquée.

## F. Préservation démontrée

Les tests ciblés ont conservé les transferts financiers et leur somme, les réservations/décaissements, les écritures, les schémas historiques et l'unicité d'une écriture par clé source. Les migrations 176–180 sont additives et ne modifient pas les écritures existantes ; leur application et le rejeu ont été vérifiés sur copies fictives jusqu'à 180. Les routes nouvelles utilisent l'agence active et les permissions existantes ; aucune attribution de permission ni scope nouveau. Ces preuves ne valent pas une vérification de données réelles ou une recette métier. Les exclusions explicites — import bancaire non transmis, cachet Magasin, technicien SAV, clôture anticipée, report à nouveau — n'ont pas été contournées.

## G. Réserves résiduelles

| Réf. | Criticité | Cause et conséquence | Intervention et responsable |
|---|---|---|---|
| R-STAB-02 | Élevée | Départ, réception, annulation et les deux écritures de retour sont testés séparément ; leur rapprochement avec un même flux financier réel et le solde global de transit ne sont pas démontrés. | Test intégré des étapes financières et comptables du retour, avec soldes de transit ; développement/qualification et comptabilité pour les contreparties. |
| R-STAB-03 | Élevée | VN/VO, avoirs par nature, règlement fournisseur, RH/cotisations, valorisation des stocks et double produit interne sans source ou politique suffisante ; imputation automatique non fiable. | Définir les données et règles comptables, puis compléter producteurs/schémas/test ciblés ; responsable comptable et développement. |
| R-STAB-04 | Moyenne | La liaison de transit est cloisonnée et refuse OWN ; la matrice complète de refus RBAC des autres nouvelles routes n'a pas été rejouée. | Tests API ciblés des routes restantes ; développement/qualification. |
| R-STAB-05 | Moyenne | Six références TRV transversales du bilan des 88 restent en qualification ; aucune reprise de leur audit dans ce lot. | Reprendre les qualifications ciblées du rapport antérieur ; responsable du lot transversal. |
| R-STAB-06 | Moyenne | Filtres/compteurs de pagination et rendu visuel non testés en interaction ; recette utilisateur interdite à Codex. | Recette fonctionnelle et visuelle ciblée après correction des réserves techniques ; responsable projet/Work. |

## H. Préparation de la mise en service

Après validation, livraison et déploiement par les responsables habilités : contrôler les écritures et schémas historiques ; valider les comptes, journaux et politiques comptables ; créer les liaisons centrales et transit SAV/Magasin par agence ; préparer les schémas en brouillon puis les activer avec une date prospective ; ouvrir exercice et périodes selon décision comptable ; prévisualiser les événements historiques par agence/période/type puis relancer individuellement ceux autorisés ; effectuer la recette fonctionnelle et visuelle ciblée. Le [guide de paramétrage](../../qualifications/qualification-parametrage-comptable-lca-01/guide-parametrage-comptable-work.md) détaille les chemins et préconditions. Aucune de ces opérations n'a été effectuée en production.

## I. Verdict technique final

**STABILISATION TECHNIQUE NON VALIDÉE — CORRECTIONS RÉSIDUELLES NÉCESSAIRES.** La compilation, les migrations 176–180 et les scénarios MySQL ciblés exécutés étayent les cinq corrections ANO, la sécurisation EVO-CPT-05 et plusieurs extensions. Les réserves R-STAB-02 à R-STAB-05 empêchent de déclarer les onze axes complètement qualifiés. Ce verdict ne vaut ni approbation comptable, ni validation utilisateur, ni autorisation de mise en production.

## J. Matrice conservée des 88 références antérieures

Les descriptions, restrictions, preuves, résultats et arbitrages ci-dessous sont repris intégralement du bilan antérieur, sans nouvel audit ni reclassement. Leurs résultats restent distincts des qualifications T-STAB de la section E.

Les descriptions ci-dessous sont reprises sans reformulation substantielle de l’annexe de mission.
### TRV-01 — Dates simples

**Description originale**

Uniformiser l'affichage des dates simples au format français JJ/MM/AAAA dans l'ensemble de l'ERP.

Éliminer les affichages techniques AAAA-MM-JJ et les formats américains MM/JJ/AAAA dans les interfaces utilisateur.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Dates ISO visibles dans plusieurs écrans | Formats français étendus aux vues client, facturation, RH, atelier, véhicules et tableau de bord; utilitaire commun conservé | utils.ts; CustomerDetailPage.tsx; InvoiceDetailPage.tsx; VehicleDetailPage.tsx; DashboardPage.tsx; autres vues ciblées | Recherche statique ciblée; TypeScript et build frontend Node 22 | Qualification restante | Autres rendus ERP hors échantillon non qualifiés exhaustivement |

### TRV-02 — Dates et heures

**Description originale**

Uniformiser les dates et heures au format français sur 24 heures.

Exemple : 07/12/2026 à 10:32.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Dates/heures techniques dans les historiques | Historiques et décisions ciblés en date et heure françaises 24 h | utils.ts; AccountingReferenceManagement.tsx; WarrantyCard.tsx; CrmPage.tsx | TypeScript et build frontend Node 22; historique MySQL | Qualification restante | Couverture de tous les horodatages ERP non démontrée |

### TRV-03 — Champs de saisie des dates

**Description originale**

Franciser les champs de saisie des dates, les calendriers et les sélecteurs de périodes.

Garantir la cohérence entre les dates saisies, affichées, enregistrées et transmises aux API.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Dates de formulaires sans intitulé explicite | Dates comptables libellées; valeurs ISO réservées aux champs et API; langue de page française | AccountingPage.tsx; AccountingEntriesPanel.tsx; AccountingAdvancedPanels.tsx; index.html | Test comportemental du formulaire fiscal Node 22; TypeScript | Qualification restante | Localisation des calendriers natifs dépend du navigateur; autres saisies ERP non qualifiées exhaustivement |

### TRV-04 — Dates dans les documents et exports

**Description originale**

Uniformiser les dates dans :

- Les documents PDF.
- Les impressions.
- Les exports Excel.
- Les exports CSV.

Préserver les véritables types de dates dans les fichiers Excel lorsque cela est applicable.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Formats d’export hétérogènes | Dates des exports comptables PDF, CSV, XLSX et types Excel conservés; aucun historique réécrit | financial-workbook.ts; accounting-document.ts; recette-accounting-export-artifacts.mjs | PDF, CSV et XLSX comptables générés puis relus; HTTP exports | Qualification restante | Tous les générateurs et impressions ERP ne sont pas qualifiés |

### TRV-05 — Affichage monétaire

**Description originale**

Uniformiser l'affichage des montants en FCFA dans l'ensemble de l'ERP, à la place de XAF dans les interfaces destinées aux utilisateurs.

Conserver XAF comme code monétaire technique dans la base de données et les échanges qui le nécessitent.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Code XAF exposé dans plusieurs vues | FCFA dans les montants et libellés ciblés; code XAF conservé dans les données et clés | utils.ts; TreasuryPage.tsx; AccountingPage.tsx; BonusesAdministration.tsx; NewVehicleModal.tsx | Intl fr-CG; TypeScript et build frontend Node 22; XLSX relu | Qualification restante | Inventaire de toutes les vues monétaires ERP non démontré |

### TRV-06 — Formatage des montants

**Description originale**

Respecter les séparateurs français des milliers et des décimales.

Supprimer les caractères parasites et les formats monétaires incohérents.

Ne modifier ni les montants enregistrés ni les calculs financiers.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Séparateurs et montants incohérents dans des exports | Séparateurs français et valeurs Excel numériques préservés dans les vues et exports ciblés | utils.ts; financial-workbook.ts; accounting-document.ts; BudgetExpenseDisbursement.tsx | PDF, CSV, XLSX générés et relus; TypeScript frontend | Qualification restante | Couverture de tous les documents et montants ERP non exhaustive |

### UI-01 — Libellés permanents

**Description originale**

Ajouter des libellés permanents à tous les champs qui en sont dépourvus dans les formulaires de la Comptabilité générale.

Un placeholder ne doit pas constituer le seul moyen d'identifier un champ.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Champs comptables identifiés seulement par placeholder | Libellés permanents ajoutés aux formulaires comptables, filtres et motifs de réouverture | AccountingPage.tsx; AccountingEntriesPanel.tsx; AccountingAutomationPanels.tsx; AccountingAdvancedPanels.tsx; AcquisitionAccountingActions.tsx | Inspection ciblée des champs; TypeScript et build frontend Node 22 | Corrigée et qualifiée | Recette visuelle réservée au responsable |

### UI-02 — Identification des champs numériques

**Description originale**

Identifier explicitement les champs numériques, notamment :

- Débit.
- Crédit.
- Montants.
- Unités monétaires.
- Autres valeurs numériques dont la signification n'est pas suffisamment explicite.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Débit et crédit peu explicites | Lignes d’écritures libellées Débit et Crédit en FCFA | AccountingEntriesPanel.tsx | TypeScript frontend réussi | Corrigée et qualifiée | — |

### UI-03 — Identification des dates

**Description originale**

Identifier clairement les champs correspondant aux dates de début, dates de fin, dates d'effet et dates comptables.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Dates de début, fin, effet ou comptables ambiguës | Dates de début, fin, effet, échéance et comptabilisation identifiées explicitement | AccountingPage.tsx; AccountingEntriesPanel.tsx; AccountingReferenceManagement.tsx | Test comportemental fiscal Node 22; TypeScript frontend | Corrigée et qualifiée | Calendrier natif dépend du navigateur |

### UI-04 — Retrait des lignes de formulaire

**Description originale**

Permettre de retirer individuellement les lignes ajoutées dans les formulaires dynamiques, notamment dans les schémas comptables et les écritures.

Respecter les conditions minimales nécessaires à la validité des formulaires.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Lignes dynamiques non retirable individuellement | Retrait par ligne avec minimum de deux lignes dans écritures et schémas | AccountingEntriesPanel.tsx; AccountingAutomationPanels.tsx | Contrat frontend ciblé et TypeScript réussis | Corrigée et qualifiée | — |

### UI-05 — Recalcul des totaux

**Description originale**

Recalculer immédiatement les totaux et les écarts après l'ajout, la modification ou le retrait d'une ligne.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Totaux à recalculer après retrait | Totaux d’écriture dérivés de l’état des lignes | AccountingEntriesPanel.tsx | Contrat frontend ciblé et TypeScript réussis | Corrigée et qualifiée | — |

### UI-06 — Réinitialisation après succès

**Description originale**

Réinitialiser les formulaires après un enregistrement réussi.

Les anciennes informations saisies ne doivent pas rester inutilement dans les champs de création.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Saisie conservée après succès dans des formulaires | Formulaires de création contrôlés et remis à zéro seulement après réussite; édition et amortissement traités | AccountingPage.tsx; AccountingEntriesPanel.tsx; AcquisitionAccountingActions.tsx | Test comportemental fiscal succès Node 22; TypeScript et build | Corrigée et qualifiée | Recette utilisateur réservée au responsable |

### UI-07 — Conservation après échec

**Description originale**

Conserver les informations saisies lorsqu'un enregistrement échoue afin d'éviter que l'utilisateur doive recommencer toute sa saisie.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Saisie perdue ou incertaine après échec | Saisie conservée lors d’un échec de mutation; formulaire d’écriture et créations comptables restent ouverts | AccountingPage.tsx; AccountingEntriesPanel.tsx; AccountingAutomationPanels.tsx | Test comportemental fiscal échec Node 22; tests MySQL brouillon | Corrigée et qualifiée | Recette utilisateur réservée au responsable |

### UI-08 — Notifications utilisateur

**Description originale**

Afficher des notifications explicites en français après les actions concernées :

- Création.
- Modification.
- Enregistrement.
- Activation.
- Désactivation.
- Échec d'une opération.

Ne pas afficher de notification de réussite si l'opération n'a pas réellement abouti.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Retours utilisateur hétérogènes | Notifications françaises liées au résultat réel des mutations | AccountingPage.tsx; AccountingAutomationPanels.tsx; accountingHooks.ts | Tests comportementaux fiscal et schémas Node 22, succès et échec | Corrigée et qualifiée | Recette utilisateur réservée au responsable |

### JRN-01 — Unicité des intitulés

**Description originale**

Empêcher la création de plusieurs journaux portant le même intitulé dans le périmètre comptable concerné.

Assurer la protection au niveau backend, et pas uniquement dans le frontend.

Préserver les contrôles d'unicité du code déjà fonctionnels.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Intitulé de journal duplicable | Contrôle applicatif et index unique du nom normalisé par migration additive 170 | accounting.service.ts; 170_accounting_journal_unique_name.sql | Migration 170 fraîche, montée et rejeu MySQL 8.4 réussis | Corrigée et qualifiée | Blocage attendu si doublons historiques réels |

### JRN-02 — Historique des journaux

**Description originale**

Rendre accessible l'historique des créations et modifications des journaux.

Restituer les événements réellement enregistrés, notamment leurs dates et auteurs lorsque ces informations sont disponibles.

Ne pas inventer de données historiques.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Historique de journal absent ou limité | Historique de création et modification avec dates, auteurs et valeurs restituées | accounting.service.ts; AccountingReferenceManagement.tsx | recette-accounting-reference-history-mysql.integration.test.ts réussi Node 22/MySQL 8.4 | Corrigée et qualifiée | Événements antérieurs à l’audit disponible non fabriqués |

### LIA-01 — Historique des liaisons

**Description originale**

Rendre accessible l'historique des liaisons entre les comptes de trésorerie et les comptes comptables.

L'historique doit permettre d'identifier, lorsque les informations sont disponibles :

- Les anciennes associations.
- Les nouvelles associations.
- Les dates d'effet.
- Les auteurs des modifications.

Préserver les liaisons existantes, les mouvements de trésorerie et les écritures déjà comptabilisées.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Historique de liaison peu lisible | Ancienne et nouvelle liaison restituées avec date d’effet et auteur; agence et concession contrôlées | accounting.service.ts; AccountingReferenceManagement.tsx | recette-accounting-reference-history-mysql.integration.test.ts réussi; cloisonnement vérifié | Corrigée et qualifiée | Aucun historique antérieur aux audits existants inventé |

### SCH-01 — Unicité du code

**Description originale**

Contrôler l'unicité du code des schémas comptables.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Code de schéma non garanti unique | Code explicite et unicité contrôlée, migration 171 | accounting-integration.service.ts; 171_accounting_scheme_codes.sql | Recette schémas MySQL 8.4 réussie | Corrigée et qualifiée | — |

### SCH-02 — Unicité de l'intitulé

**Description originale**

Contrôler l'unicité de l'intitulé des schémas dans le périmètre pertinent.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Intitulé de schéma duplicable | Doublon de nom rejeté dans la portée applicable | accounting-integration.service.ts | Recette schémas MySQL 8.4 réussie | Corrigée et qualifiée | — |

### SCH-03 — Chevauchements incompatibles

**Description originale**

Empêcher les chevauchements incompatibles entre plusieurs schémas actifs couvrant un même événement.

Ne pas interdire des schémas distincts répondant légitimement à des conditions métier différentes.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Périodes de schémas incompatibles superposables | Chevauchement détecté avant enregistrement | accounting-integration.service.ts | Recette schémas MySQL 8.4 réussie | Corrigée et qualifiée | — |

### SCH-04 — Notification de désactivation

**Description originale**

Afficher une notification explicite après la désactivation réussie d'un schéma comptable.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Désactivation sans retour clair | Notification de désactivation conservée et vérifiée selon réponse réelle | AccountingAutomationPanels.tsx; accountingIntegrationHooks.ts | accounting-scheme-notifications.behavior.test.tsx réussi Node 22 | Corrigée et qualifiée | — |

### SCH-05 — Notification de réactivation

**Description originale**

Afficher une notification explicite après la réactivation réussie d'un schéma comptable.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Réactivation sans retour clair | Notification de réactivation conservée et vérifiée selon réponse réelle | AccountingAutomationPanels.tsx; accountingIntegrationHooks.ts | accounting-scheme-notifications.behavior.test.tsx réussi Node 22 | Corrigée et qualifiée | — |

### SCH-06 — Consultation détaillée

**Description originale**

Permettre la consultation détaillée d'un schéma comptable.

Présenter notamment :

- Le code.
- L'intitulé.
- L'événement déclencheur.
- Le journal.
- Les dates d'effet.
- Les lignes d'imputation.
- Les sources des montants.
- Les comptes associés.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Détail de schéma insuffisant | Détail, lignes et état accessibles via service et interface | accounting-integration.service.ts; AccountingAutomationPanels.tsx | Recette schémas MySQL 8.4 réussie | Corrigée et qualifiée | — |

### SCH-07 — Historique des schémas

**Description originale**

Rendre accessible l'historique des schémas comptables.

Assurer la traçabilité des créations, modifications, activations et désactivations effectivement enregistrées.

Préserver les fonctionnalités déjà validées : création, recherche, filtrage, pagination, désactivation, réactivation et persistance après actualisation.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Historique des modifications non consultable | Audit et historique des schémas exposés | accounting-integration.service.ts; AccountingAutomationPanels.tsx | Recette schémas MySQL 8.4 réussie | Corrigée et qualifiée | — |

### INT-01 — Recherche des nouveaux événements

**Description originale**

Identifier et corriger l'erreur interne du serveur constatée lors de l'utilisation du bouton « Rechercher les nouveaux événements ».

Garantir un comportement fiable lors de recherches successives.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Nouveaux événements non recherchés à la demande | Découverte réutilise le service existant et action de recherche | accounting-integration.service.ts; AccountingAutomationPanels.tsx | LOT4 MySQL: découverte puis zéro doublon | Corrigée et qualifiée | — |

### INT-02 — Échec d'intégration d'une facture client

**Description originale**

Identifier et corriger la cause de l'échec de comptabilisation de la facture :

FAC-LCABZV-2026-000010

Ne pas présumer de la cause technique.

Vérifier notamment les schémas comptables, les sources de montants, les remises, les montants nuls, les taxes, les exercices et les périodes comptables.

Ne pas coder de traitement particulier dépendant de cette référence de facture.

Corriger la cause générique du problème.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Facture client de référence en échec | Facture fictive 30 M moins 0,5 M, règlements 9,5 M et 0,5 M, créance 19,5 M; relance idempotente | accounting-integration.service.ts; recette-accounting-integration-reference-mysql.integration.test.ts | MySQL 8.4/Node 22 : facture, événements, écritures, grand livre, balances et solde vérifiés | Corrigée et qualifiée | Aucune facture réelle ni historique de production modifié |

### INT-03 — Variantes de facturation

**Description originale**

Vérifier le traitement comptable des factures :

- Avec TVA.
- Sans TVA.
- Avec remise.
- Sans remise.

Préserver les montants réels de facturation et l'équilibre des écritures.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Variantes de facturation à intégrer | Composants remises/TVA corrigés sans changer les montants source | accounting-integration.service.ts | LOT4 MySQL: remises et TVA testées | Corrigée et qualifiée | — |

### INT-04 — Régularisation après ouverture d'un exercice

**Description originale**

Vérifier et corriger, si nécessaire, le traitement des événements initialement bloqués par l'absence d'un exercice comptable ouvert.

Permettre leur régularisation lorsque les conditions comptables deviennent conformes.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Événement avant ouverture d’exercice à régulariser | Événement initialement bloqué puis intégré après ouverture exercice et période | accounting-integration.service.ts; recette-accounting-integration-reference-mysql.integration.test.ts | MySQL 8.4/Node 22 : échec initial, ouverture, relance et absence de doublon | Corrigée et qualifiée | — |

### INT-05 — Idempotence des intégrations

**Description originale**

Garantir qu'une relance d'événement ou une recherche répétée ne génère aucune écriture comptable en double.

Préserver les événements déjà intégrés et leurs écritures.

### Cas de référence de la recette utilisateur

- Prix initial du véhicule : 30 000 000 FCFA.
- Remise commerciale : 500 000 FCFA.
- TVA : 0 FCFA.
- Montant facturé : 29 500 000 FCFA.
- Premier encaissement : 9 500 000 FCFA.
- Deuxième encaissement : 500 000 FCFA.
- Total encaissé : 10 000 000 FCFA.
- Créance restante attendue : 19 500 000 FCFA.

Les encaissements ont correctement alimenté les écritures et le grand livre.

La facture client, en revanche, n'a pas été correctement intégrée.

Le comptable doit pouvoir retrouver la créance réelle après comptabilisation correcte de la facture et de ses règlements.

Reproduire ce scénario avec des données fictives dans un environnement technique isolé.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Risque de double intégration | Clé source et rejeu idempotent conservés | accounting-integration.service.ts | LOT4 MySQL: un seul événement et une seule écriture après rejeu | Corrigée et qualifiée | — |

### ECR-01 — Modification des brouillons

**Description originale**

Permettre la modification d'une écriture manuelle au brouillon par un utilisateur habilité.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Modification des brouillons demandée dans le bilan | Édition transactionnelle du brouillon manuel avec version et validations comptables existantes | accounting-entry.service.ts; accounting-entry.routes.ts; AccountingEntriesPanel.tsx | recette-accounting-draft-mysql.integration.test.ts réussi Node 22/MySQL 8.4 | Corrigée et qualifiée | Écritures validées, comptabilisées et automatiques protégées |

### ECR-02 — Suppression ou abandon des brouillons

**Description originale**

Permettre la suppression ou l'abandon contrôlé d'un brouillon, sans affecter les écritures définitives ni compromettre la traçabilité nécessaire.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Abandon ou suppression des brouillons proposé | Abandon logique du brouillon manuel, audit, motif, version et conservation des lignes | accounting-entry.service.ts; accounting-entry.routes.ts; AccountingEntriesPanel.tsx | recette-accounting-draft-mysql.integration.test.ts réussi Node 22/MySQL 8.4 | Corrigée et qualifiée | Écritures définitives et automatiques protégées |

### ECR-03 — Numéro des écritures non numérotées

**Description originale**

Remplacer la mention « Brouillon » dans la colonne Numéro lorsqu'une écriture est validée mais ne possède pas encore de numéro comptable définitif.

Utiliser une indication appropriée, par exemple « Non numérotée ».

Ne pas confondre le statut d'une écriture et son numéro de pièce.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Numéro avant comptabilisation ambigu | Référence de brouillon et numéro définitif distingués | AccountingEntriesPanel.tsx; accounting-entry.service.ts | LOT3 MySQL: numérotation à la comptabilisation | Corrigée et qualifiée | — |

### ECR-04 — Format monétaire des pièces PDF

**Description originale**

Corriger le format monétaire des pièces comptables PDF.

Respecter les formats français et supprimer les caractères parasites.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Montants de pièce PDF peu lisibles | Pièce officielle et archive future formatées en FCFA | official-document.routes.ts; business-document.service.ts | Pièce réelle servie par HTTP et relue avec pdftotext: 1 000 FCFA | Corrigée et qualifiée | Pièces historiques archivées préservées |

### ECR-05 — Totaux des pièces PDF

**Description originale**

Afficher les totaux des débits et des crédits dans les pièces comptables PDF.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Totaux de pièce PDF à fiabiliser | Total des débits et des crédits calculé sur les lignes réelles | official-document.routes.ts; business-document.service.ts | Pièce réelle HTTP relue: 1 000 FCFA de chaque côté | Corrigée et qualifiée | — |

### ECR-06 — Écart comptable

**Description originale**

Afficher l'écart comptable dans les pièces PDF.

Les valeurs affichées doivent correspondre aux données réelles de l'écriture.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Écart comptable peu explicite | Écart calculé sur les débits et crédits de la pièce | AccountingEntriesPanel.tsx; official-document.routes.ts | Pièce réelle HTTP relue: écart 0 FCFA | Corrigée et qualifiée | — |

### ECR-07 — Informations de traçabilité

**Description originale**

Restituer correctement les informations disponibles concernant :

- La préparation de l'écriture.
- Sa validation.
- Sa comptabilisation.
- Sa génération automatique, lorsque applicable.

Ne pas inventer d'auteur ou d'événement historique.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Traçabilité de pièce incomplète | Auteurs et dates disponibles, statut et source automatique restitués sans invention | official-document.routes.ts; business-document.service.ts | Pièce réelle HTTP relue: trois auteurs, trois dates et clé source brute | Corrigée et qualifiée | Identifiants utilisateurs affichés si aucun nom n’est disponible |

### ECR-08 — Contrepassation des écritures automatiques

**Description originale**

Vérifier la cohérence de la contrepassation des écritures automatiques avec leurs opérations métier sources.

Préserver la distinction entre une correction comptable et une correction financière ou commerciale.

Ne pas générer artificiellement un encaissement, un décaissement ou une annulation métier.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Contrepassation automatique à préserver | Contrepassation existante conservée; tiers propagé dans la source | accounting-integration.service.ts | LOT3 et annulation de paiement MySQL avec tiers vérifiées | Corrigée et qualifiée | Autres sources automatiques non exercées |

### GLB-01 — Rattachement des clients

**Description originale**

Assurer le rattachement des écritures comptables automatiques aux clients concernés lorsque les opérations métier sources permettent de les identifier.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Écriture client sans tiers | Client rattaché aux lignes de classe 4 de facture | accounting-integration.service.ts | LOT4 MySQL: client et balance auxiliaire vérifiés | Corrigée et qualifiée | — |

### GLB-02 — Rattachement des fournisseurs

**Description originale**

Assurer le rattachement des écritures comptables automatiques aux fournisseurs concernés lorsque les opérations métier sources permettent de les identifier.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Écriture fournisseur sans tiers | Tiers fournisseur issu de la facture source sur les lignes concernées; dette auxiliaire conservée | accounting-integration.service.ts; recette-accounting-supplier-integration-mysql.integration.test.ts | MySQL 8.4/Node 22 : tiers, balance auxiliaire, agence et contrepassation | Corrigée et qualifiée | — |

### GLB-03 — Tiers dans les écritures manuelles

**Description originale**

Permettre la sélection d'un tiers lors de la création d'une écriture manuelle concernant un compte de tiers.

Adapter la sélection au type de compte concerné.

Réutiliser les référentiels clients et fournisseurs existants.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Écriture manuelle sans sélection de tiers | Sélection du tiers et vérification de son agence ajoutées | accounting-entry.service.ts; AccountingEntriesPanel.tsx | LOT3 MySQL: tiers manuel et reprise vérifiés | Corrigée et qualifiée | — |

### GLB-04 — Tiers et contrepassations

**Description originale**

Conserver le rattachement au tiers lors de la contrepassation d'une écriture comptable.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Tiers perdu à la contrepassation | Tiers propagé à l’écriture de contrepassation | accounting-entry.service.ts; accounting-integration.service.ts | LOT3 et annulation de paiement MySQL avec tiers vérifiées | Corrigée et qualifiée | Autres sources automatiques non exercées |

### GLB-05 — Alimentation de la balance auxiliaire

**Description originale**

Garantir l'alimentation correcte de la balance auxiliaire à partir des écritures comptables.

Permettre l'identification des créances et dettes individuelles derrière les comptes collectifs.

Les soldes auxiliaires doivent être cohérents avec les écritures correspondantes.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Balance auxiliaire incomplète | Lignes de tiers agrégées sur comptes de classe 4 | accounting-advanced.service.ts; accounting-integration.service.ts | LOT4 MySQL: solde auxiliaire 60 801 000 sur trois factures | Corrigée et qualifiée | — |

### GLB-06 — Régularisation historique

**Description originale**

Régulariser de manière sécurisée et traçable les rattachements historiques lorsque le tiers peut être identifié avec certitude.

Ne pas attribuer arbitrairement un client ou un fournisseur à une écriture.

Ne pas modifier les montants, les numéros ou les imputations historiques.

Ne pas intervenir directement sur les données réelles ou de production pendant cette mission.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Écritures historiques sans tiers | Prévisualisation des tiers certains, refus des sources ambiguës; application unitaire auditée et idempotente | accounting-third-party-backfill.service.ts; accounting-advanced.routes.ts; AccountingAnalysisPanel.tsx | MySQL 8.4/Node 22 : sources client et fournisseur, agence, audit, répétition et montants historiques | Corrigée et qualifiée | Aucune régularisation des données réelles exécutée; tiers incertains restent signalés |

### GLB-07 — Caractères parasites dans les PDF

**Description originale**

Corriger les caractères parasites constatés dans les montants des PDF comptables.

Exemple constaté :

9 /500 /000,00

Présentation attendue :

9 500 000 FCFA

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Caractères parasites dans le PDF | Rendu des montants et libellés amélioré | accounting-document.ts | PDF généré; pdftotext relu sans parasite constaté | Corrigée et qualifiée | Vérification limitée à l’artefact généré |

### GLB-08 — Libellés PDF

**Description originale**

Afficher intégralement les libellés comptables dans les PDF.

Adapter la mise en page pour éviter les troncatures injustifiées.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Libellés tronqués dans le PDF | Largeurs et retour à la ligne améliorés | accounting-document.ts | Libellé long de l’artefact PDF relu intégralement | Corrigée et qualifiée | Vérification limitée à l’artefact généré |

### GLB-09 — Typage numérique Excel

**Description originale**

Enregistrer les montants comptables dans les fichiers Excel sous forme de véritables valeurs numériques.

Ils doivent pouvoir être utilisés pour les sommes, calculs et analyses.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Montants Excel en texte | Colonnes numériques et formats FCFA appliqués | financial-workbook.ts | XLSX généré et relu: 9 500 000 et -10 000 000 numériques | Corrigée et qualifiée | — |

### GLB-10 — Montants négatifs dans les CSV

**Description originale**

Corriger les apostrophes ajoutées devant les véritables valeurs numériques négatives.

Exemple incorrect :

'-10000000.00

Exemple attendu :

-10000000.00

Conserver les protections contre les injections de formules pour les champs textuels concernés.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Négatifs CSV erronés | Signe négatif préservé et injection de formule neutralisée | report.csv.ts; recette-accounting-export-artifacts.mjs | CSV réel relu avec -10000000 | Corrigée et qualifiée | — |

### GLB-11 — Exports des auxiliaires

**Description originale**

Ajouter les possibilités d'export PDF, Excel et CSV dans la vue Auxiliaires.

Réutiliser les mécanismes d'export existants.

Respecter les filtres, la période et le périmètre sélectionnés.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Export auxiliaire manquant | CSV, XLSX et PDF accessibles via route comptable montée avec RBAC | app.ts; accounting-advanced.routes.ts | Trois réponses HTTP réussies; CSV et XLSX relus; texte PDF relu | Corrigée et qualifiée | Filtres de période et agence utilisés; combinaisons avancées non exhaustives |

### GLB-12 — Exports des journaux

**Description originale**

Ajouter les possibilités d'export PDF, Excel et CSV dans la vue Journaux de la section Grand livre & balances.

Réutiliser les mécanismes existants.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Export journal manquant | CSV, XLSX et PDF accessibles via route comptable montée avec RBAC | app.ts; accounting-advanced.routes.ts | Trois réponses HTTP réussies; CSV et XLSX relus; texte PDF relu | Corrigée et qualifiée | Filtres avancés non exhaustivement combinés |

### CCL-01 — Historique des contrôles

**Description originale**

Corriger l'absence d'historique après l'exécution des contrôles comptables.

Anomalie confirmée :

- L'utilisateur clique sur « Exécuter les contrôles ».
- Une notification « Contrôles exécutés » apparaît.
- Le tableau historique reste vide.
- Une actualisation complète de la page ne résout pas le problème.

Chaque exécution réussie doit produire un résultat persistant, y compris lorsqu'aucune anomalie n'est détectée.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Contrôles non historisés | Chaque exécution et son résultat conservés | accounting-advanced.service.ts | Recette contrôles MySQL 8.4 réussie | Corrigée et qualifiée | — |

### CCL-02 — Consultation détaillée des contrôles

**Description originale**

Permettre la consultation détaillée des résultats d'une exécution.

Présenter notamment :

- La date et l'heure.
- Le périmètre.
- Le résultat.
- Le nombre d'anomalies.
- Le détail des anomalies détectées.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Détail de contrôle inaccessible | Résultat détaillé exposé et filtré par agence | accounting-advanced.service.ts; AccountingAdvancedPanels.tsx | Recette contrôles MySQL 8.4 et cloisonnement réussis | Corrigée et qualifiée | — |

### CCL-03 — Détection des anomalies comptables

**Description originale**

Vérifier la capacité des contrôles existants à détecter les anomalies comptables pertinentes :

- Écritures déséquilibrées.
- Événements non intégrés.
- Anomalies de numérotation.
- Rattachements manquants aux tiers.
- Incohérences de périodes.
- Incohérences de contrepassations.

Corriger les mécanismes existants lorsque leur défaillance est démontrée.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Anomalies comptables insuffisamment détectées | Six familles d’anomalies couvertes par les contrôles existants | accounting-advanced.service.ts; recette-accounting-controls-families-mysql.integration.test.ts | MySQL 8.4/Node 22 : déséquilibre, événement, numéro, tiers, période, contrepassation | Corrigée et qualifiée | — |

### CCL-04 — Tableau des périodes comptables

**Description originale**

Présenter les périodes comptables sous forme de tableau structuré.

Colonnes attendues :

- Exercice.
- Période.
- Date de début.
- Date de fin.
- État.
- Actions.

Conserver les actions Préparer et Clôturer.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Périodes difficiles à consulter | Tableau des périodes et pagination standard opérationnels | AccountingAdvancedPanels.tsx; accountingFiscalSelection.ts | accounting-periods.behavior.test.tsx réussi Node 22 : 10 et 20 lignes | Corrigée et qualifiée | — |

### CCL-05 — Filtre par exercice

**Description originale**

Ajouter un filtre par exercice comptable dans la liste des périodes.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Filtre par exercice absent | Filtre par exercice comptable appliqué au tableau | AccountingAdvancedPanels.tsx; accountingFiscalSelection.ts | accounting-periods.behavior.test.tsx réussi Node 22 | Corrigée et qualifiée | — |

### CCL-06 — Filtre par état

**Description originale**

Ajouter un filtre par état de période.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Filtre par état absent | Filtre par état appliqué au tableau | AccountingAdvancedPanels.tsx | accounting-periods.behavior.test.tsx réussi Node 22 | Corrigée et qualifiée | — |

### CCL-07 — Exercice courant

**Description originale**

Présenter prioritairement l'exercice courant.

Éviter de présenter par défaut les périodes d'exercices futurs lorsque l'utilisateur travaille sur l'exercice courant.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Exercice courant peu visible | Exercice courant prioritaire, limites inclusives et absence de correspondance gérées | accountingFiscalSelection.ts; AccountingAdvancedPanels.tsx | accounting-periods.behavior.test.tsx réussi Node 22 : dates limites | Corrigée et qualifiée | — |

### CCL-08 — Protection des clôtures

**Description originale**

Vérifier les protections contre les clôtures prématurées ou non conformes.

La présence d'un bouton Clôturer sur une période future ne prouve pas à elle seule une défaillance backend.

Identifier le comportement réel avant toute correction.

Ne pas contourner les protections comptables existantes.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Clôture future possible | Garde sur période future avant clôture définitive | accounting-advanced.service.ts | Recette clôtures MySQL 8.4 réussie | Corrigée et qualifiée | — |

### CCL-09 — Cohérence du report à nouveau

**Description originale**

Vérifier la cohérence chronologique des exercices source et destination lors de la préparation du report à nouveau.

Préserver les protections relatives aux journaux d'ouverture, aux contreparties et à l'affectation du résultat.

Ne pas activer de comptabilisation définitive du report à nouveau sur la base de règles comptables non validées.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Report à nouveau à préserver | Préparation du report à nouveau contrôlée chronologiquement, sans comptabilisation automatique | accounting-advanced.service.ts; recette-accounting-controls-families-mysql.integration.test.ts | MySQL 8.4/Node 22 : exercice source/destination, protections et relance bloquée | Corrigée et qualifiée | Journal d’ouverture et affectation du résultat restent à définir par le comptable |

### ETE-01 — États financiers préparatoires

**Description originale**

Examiner de manière ciblée les mécanismes existants de configuration et de génération des états financiers préparatoires.

Identifier précisément :

- Les fonctionnalités implémentées.
- Les fonctionnalités partiellement développées.
- Les fonctionnalités absentes.
- Les paramètres et références réglementaires nécessaires.

Ne pas inventer une nomenclature SYSCOHADA ou des règles de construction des états financiers.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Besoin d’états SYSCOHADA préparatoires | Analyse du périmètre; aucun état réglementaire inventé | AccountingAdvancedPanels.tsx; annexe §19 | Analyse ciblée effectuée | Analysée selon périmètre | Décision du comptable sur normes et présentation |

### ETE-02 — Profils d'échange comptable

**Description originale**

Examiner de manière ciblée les mécanismes existants de configuration des profils d'échange et d'export comptable.

Identifier les fonctionnalités disponibles et les éléments nécessaires pour une future exploitation.

Ne pas développer un adaptateur Sage sur la base d'hypothèses concernant le produit, sa version ou son format d'importation.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Besoin de profils d’échange comptable | Analyse du périmètre; aucun adaptateur Sage supposé | accounting-advanced.routes.ts; annexe §19 | Analyse ciblée effectuée | Analysée selon périmètre | Format et système cible à arbitrer |

### ACQ-01 — Préservation de la remontée RH

**Description originale**

Conserver la remontée automatique des acquisitions administratives depuis la RH.

Ne pas recréer ce mécanisme.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Remontée RH à préserver | Acquisitions valorisées reprises par jointure sans changer le flux RH | accounting-acquisition.service.ts; InternalStockValuation.tsx | Recette acquisitions MySQL 8.4 réussie | Corrigée et qualifiée | — |

### ACQ-02 — Qualification comptable

**Description originale**

Permettre au comptable de qualifier une acquisition :

- Charge.
- Stock.
- Immobilisation.

La qualification doit résulter d'une décision comptable explicite.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Traitement comptable non qualifié | Décision charge, stock ou immobilisation persistée et auditée | 172_accounting_acquisition_qualification.sql; accounting-acquisition.service.ts | Recette acquisitions MySQL 8.4 réussie | Corrigée et qualifiée | — |

### ACQ-03 — Association à une écriture interne

**Description originale**

Permettre l'association d'une acquisition à une véritable écriture comptable existante dans l'ERP.

Présenter les informations permettant au comptable d'identifier l'écriture correspondante.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Lien à une écriture interne absent | Lien unique à une écriture manuelle d’agence et garde de doublon | accounting-acquisition.service.ts | Recette acquisitions MySQL 8.4 réussie | Corrigée et qualifiée | — |

### ACQ-04 — Référence comptable externe

**Description originale**

Conserver la possibilité d'associer une référence comptable externe.

Cette possibilité doit notamment permettre le traitement des acquisitions déjà comptabilisées dans un autre système.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Référence externe historiquement possible | Champ RH conservé; liaison interne refuse la coexistence | accounting-acquisition.service.ts | Recette acquisitions MySQL 8.4: conflit refusé | Conforme sans modification | Référence externe historique non altérée |

### ACQ-05 — Préparation des écritures

**Description originale**

Faciliter la préparation d'une écriture comptable à partir des informations d'une acquisition.

Réutiliser le moteur de création et de validation des écritures existant.

Ne pas générer automatiquement une écriture définitive.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Préparation des écritures à faciliter | Préremplissage depuis acquisition RH, comptes sélectionnables et association interne vérifiée | AcquisitionAccountingActions.tsx; AccountingEntriesPanel.tsx; accounting-acquisition.service.ts | recette-accounting-acquisitions-mysql.integration.test.ts réussi Node 22/MySQL 8.4 | Corrigée et qualifiée | Choix comptable des montants conservé |

### ACQ-06 — Traçabilité comptable

**Description originale**

Assurer la traçabilité entre :

- L'acquisition.
- Le matériel.
- Sa valorisation.
- Ses justificatifs.
- Son traitement comptable.
- Ses écritures associées.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Traçabilité de décision insuffisante | Audit création et liaison, liens source conservés | accounting-acquisition.service.ts | Recette acquisitions MySQL 8.4 réussie | Corrigée et qualifiée | — |

### ACQ-07 — Prévention des doubles comptabilisations

**Description originale**

Empêcher la double comptabilisation d'une même acquisition.

Préserver les acquisitions historiques déjà traitées.

Une association à une écriture existante ne doit pas générer une nouvelle écriture.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Risque de comptabilisation double | Liaison multiple rejetée, références externes et écritures automatiques protégées; écart affiché | accounting-acquisition.service.ts; AcquisitionAccountingActions.tsx | recette-accounting-acquisitions-mysql.integration.test.ts réussi; concurrence et liaison unique vérifiées | Corrigée et qualifiée | Écart de montant soumis à appréciation comptable sans réécriture |

### IMM-01 — Qualification en immobilisation

**Description originale**

Permettre au comptable de qualifier explicitement une acquisition en immobilisation.

Ne pas transformer automatiquement toutes les acquisitions RH en immobilisations.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Qualification en immobilisation absente | Traitement FIXED_ASSET requis avant création | accounting-acquisition.service.ts | Recette acquisitions MySQL 8.4 réussie | Corrigée et qualifiée | — |

### IMM-02 — Identification des immobilisations

**Description originale**

Permettre l'identification individuelle des immobilisations ou leur regroupement lorsque leur traitement comptable le permet.

Préserver le rattachement aux matériels et acquisitions d'origine.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Inventaire des immobilisations absent | Code unique par agence et rattachement à l’acquisition | 172_accounting_acquisition_qualification.sql; accounting-acquisition.service.ts | Recette acquisitions MySQL 8.4 réussie | Corrigée et qualifiée | — |

### IMM-03 — Valeur d'acquisition et base amortissable

**Description originale**

Conserver la valeur d'acquisition et la base amortissable de l'immobilisation.

Ne pas modifier arbitrairement la valorisation provenant de la RH.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Valeurs patrimoniales à encadrer | Quantité, valeur et base contrôlées contre acquisition RH | accounting-acquisition.service.ts | Recette acquisitions MySQL 8.4 réussie | Corrigée et qualifiée | — |

### IMM-04 — Date de mise en service

**Description originale**

Permettre au comptable de renseigner la date de mise en service.

Cette date doit être distinguée de la date d'acquisition lorsque cela est nécessaire.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Date de mise en service à enregistrer | Date civile validée et persistée | accounting-acquisition.service.ts | Recette acquisitions MySQL 8.4 réussie | Corrigée et qualifiée | — |

### IMM-05 — Comptes comptables

**Description originale**

Permettre la sélection des comptes comptables appropriés :

- Compte d'immobilisation.
- Compte d'amortissement.
- Compte de dotation aux amortissements.

Réutiliser le plan comptable existant.

Ne pas imposer de numéros de comptes codés en dur.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Comptes d’actif et d’amortissement à renseigner | Comptes actifs et imputables, classes 2/2/6 vérifiées au backend et recherche ciblée au frontend | accounting-acquisition.service.ts; accounting-depreciation.service.ts; AcquisitionAccountingActions.tsx | MySQL 8.4 acquisitions/amortissement; TypeScript frontend | Corrigée et qualifiée | Numéros de compte choisis par le comptable |

### IMM-06 — Consultation et traçabilité

**Description originale**

Assurer la consultation et la traçabilité des informations comptables de l'immobilisation.

Préserver les liens avec les acquisitions, les matériels et les écritures comptables.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Traçabilité et consultation des actifs absentes | Liste liée à acquisition, comptes et décision; audit conservé | accounting-acquisition.service.ts | Recette acquisitions MySQL 8.4 réussie | Corrigée et qualifiée | — |

### AMO-01 — Durée d'amortissement

**Description originale**

Permettre au comptable de configurer la durée d'amortissement d'une immobilisation.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Durée d’amortissement à renseigner | Durée en mois validée, persistée et utilisée dans le nombre d’échéances | accounting-acquisition.service.ts; accounting-depreciation.service.ts | 36 mois/36 échéances et périodicités testés; MySQL 8.4 | Corrigée et qualifiée | Durée de chaque actif fournie par le comptable |

### AMO-02 — Méthode d'amortissement

**Description originale**

Permettre la configuration de la méthode d'amortissement selon les règles comptables validées.

Ne pas inventer de méthode ou de règle réglementaire non approuvée.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Méthode à renseigner | Méthode linéaire seule activée et réellement calculée | accounting-depreciation.service.ts | recette-accounting-depreciation-plan.test.ts et test MySQL réussis | Corrigée et qualifiée | Autres méthodes hors périmètre |

### AMO-03 — Périodicité

**Description originale**

Permettre la configuration de la périodicité des amortissements.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Périodicité à renseigner | Mensuelle, trimestrielle et annuelle validées; durée compatible exigée | accounting-depreciation.service.ts | Tests de planification et MySQL 8.4 réussis | Corrigée et qualifiée | Périodicité de chaque actif fournie par le comptable |

### AMO-04 — Valeur résiduelle

**Description originale**

Prendre en compte la valeur résiduelle lorsqu'elle est applicable.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Valeur résiduelle à renseigner | Valeur résiduelle non négative prise dans la base et la VNC prévisionnelle | accounting-depreciation.service.ts; 173_accounting_depreciation_schedule.sql | Tests de calcul et contraintes MySQL 8.4 réussis | Corrigée et qualifiée | Valeur de chaque actif fournie par le comptable |

### AMO-05 — Échéancier prévisionnel

**Description originale**

Générer un échéancier prévisionnel d'amortissement à partir des paramètres définis par le comptable.

Garantir la cohérence des montants et des arrondis sur l'ensemble de la durée.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Échéancier prévisionnel demandé | Échéancier explicite, daté, arrondi au centime et total égal à la base; convention de départ choisie | accounting-depreciation.service.ts; 173_accounting_depreciation_schedule.sql; AcquisitionAccountingActions.tsx | 36×600 000 FCFA, mensualités, total, VNC et fréquence testés | Corrigée et qualifiée | Convention de première période à sélectionner par le comptable |

### AMO-06 — Préparation des écritures périodiques

**Description originale**

Faciliter la préparation des écritures périodiques à partir de l'échéancier.

Réutiliser le moteur comptable existant.

Le comptable doit conserver la maîtrise de la préparation, de la validation et de la comptabilisation.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Écritures périodiques demandées | Brouillon périodique débit dotation/crédit amortissement via le moteur existant, période ouverte | accounting-depreciation.service.ts; accounting-acquisition.routes.ts | MySQL 8.4/Node 22 : préparation, validation, comptabilisation et période | Corrigée et qualifiée | Aucune comptabilisation automatique |

### AMO-07 — Association des échéances aux écritures

**Description originale**

Associer chaque échéance effectivement comptabilisée à son écriture comptable.

Distinguer une échéance prévisionnelle d'une échéance réellement comptabilisée.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Association échéance-écriture demandée | Échéance reliée à une écriture unique, états prévision, préparation, comptabilisation, contrepassation | accounting-depreciation.service.ts; 173_accounting_depreciation_schedule.sql; AcquisitionAccountingActions.tsx | MySQL 8.4/Node 22 : consultation des états et lien | Corrigée et qualifiée | — |

### AMO-08 — Prévention des doublons

**Description originale**

Empêcher la double comptabilisation d'une même échéance d'amortissement.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Doublons d’amortissement à prévenir | Verrouillage transactionnel et unicité empêchent deux écritures actives; contrepassation traçable | accounting-depreciation.service.ts; 173_accounting_depreciation_schedule.sql | MySQL 8.4/Node 22 : deux préparations concurrentes, un seul brouillon, rejeu | Corrigée et qualifiée | — |

### AMO-09 — Amortissements cumulés

**Description originale**

Calculer les amortissements cumulés.

Distinguer les montants prévisionnels des montants effectivement comptabilisés.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Amortissements cumulés demandés | Cumul prévu et cumul comptabilisé distincts; brouillon exclu et contrepassation neutralisée | accounting-depreciation.service.ts | MySQL 8.4/Node 22 : cumul après post et après contrepassation | Corrigée et qualifiée | — |

### AMO-10 — Valeur nette comptable

**Description originale**

Calculer la valeur nette comptable de l'immobilisation à partir des données comptables pertinentes.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Valeur nette comptable demandée | VNC réelle calculée sur les écritures comptabilisées; prévision séparée | accounting-depreciation.service.ts; AcquisitionAccountingActions.tsx | MySQL 8.4/Node 22 : 583 333,33 puis 600 000 FCFA après contrepassation | Corrigée et qualifiée | Autres ajustements comptables non spécifiés hors calcul automatique |

### AMO-11 — Historique des amortissements

**Description originale**

Conserver l'historique des traitements et des écritures d'amortissement.

Assurer une traçabilité cohérente avec le moteur comptable existant.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Historique d’amortissements demandé | Paramètres figés par échéancier, historique d’audit et liens écriture/échéance | accounting-depreciation.service.ts; 173_accounting_depreciation_schedule.sql | MySQL 8.4/Node 22 : audit génération/préparation, écriture et contrepassation | Corrigée et qualifiée | Aucune écriture définitive historique réécrite |

### ERG-01 — Plan comptable

**Description originale**

Créer deux sous-onglets :

### Plan des comptes

Sous-onglet affiché par défaut.

Regrouper les composants existants :

- Recherche.
- Filtre par classe comptable.
- Export CSV.
- Export Excel.
- Import CSV.
- Création d'une subdivision.
- Tableau des comptes.
- Pagination.

### Gestion des comptes comptables

Déplacer le tableau de gestion existant, avec ses actions Historique et Modifier ainsi que sa pagination.

Ne recréer aucune fonctionnalité existante.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Plan et gestion des comptes confondus | Deux sous-onglets dédiés; état du formulaire conservé | AccountingPage.tsx; AccountingSubtabs.tsx | Contrat 11 sous-onglets et comportement React réussis | Corrigée et qualifiée | Recette visuelle réservée au responsable |

### ERG-02 — Journaux comptables

**Description originale**

Créer deux sous-onglets :

### Journaux comptables

Regrouper :

- Le formulaire de création.
- La liste des journaux.
- Les actions existantes.
- Les documents PDF.
- La pagination.

### Gestion des journaux

Déplacer le tableau de gestion existant, ses actions de modification et les fonctionnalités d'historisation prévues dans le présent bilan.

Franciser les types de journaux affichés sous forme de codes techniques.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Journaux et gestion confondus | Deux sous-onglets; types affichés en français | AccountingPage.tsx; AccountingSubtabs.tsx | Contrat et comportement React réussis | Corrigée et qualifiée | Recette visuelle réservée au responsable |

### ERG-03 — Liaisons comptables

**Description originale**

Créer deux sous-onglets :

### Liaisons comptables

Regrouper :

- Le formulaire Nouvelle liaison.
- La sélection des comptes.
- La date de prise d'effet.
- Le tableau des liaisons.
- La pagination.

### Gestion des liaisons

Déplacer le bloc existant « Gestion des liaisons Trésorerie ↔ Comptabilité ».

Conserver la recherche, les actions, l'historique prévu et la pagination.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Liaisons et gestion confondues | Deux sous-onglets; historique et pagination maintenus | AccountingPage.tsx; AccountingSubtabs.tsx | Contrat et comportement React réussis | Corrigée et qualifiée | Recette visuelle réservée au responsable |

### ERG-04 — Contrôles & clôtures

**Description originale**

Créer cinq sous-onglets :

### Contrôles comptables

- Exécuter les contrôles.
- Historique des contrôles.
- Consultation des résultats.

### Clôtures de périodes

- Tableau des périodes.
- Filtres.
- Actions Préparer et Clôturer.
- Pagination.

### Journal des clôtures

- Tableau historique des clôtures.
- Informations et actions existantes.

### Clôture annuelle et report à nouveau

- Liste des exercices.
- Actions de préparation.
- Avertissements et protections existants.

### Préparer le report à nouveau

- Exercice source.
- Exercice destination.
- Formulaire de préparation.
- Validations existantes.

Le sous-onglet Contrôles comptables doit être affiché par défaut.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Contrôles et clôtures entremêlés | Cinq sous-onglets; contrôles affichés par défaut | AccountingAdvancedPanels.tsx; AccountingSubtabs.tsx | Contrat et comportement React réussis | Corrigée et qualifiée | Recette visuelle réservée au responsable |

### Réserves et arbitrages antérieurs conservés

### Qualification technique restante

Les six références TRV-01 à TRV-06 restent en **qualification partielle**. Les recherches et corrections ciblées, les builds et les artefacts comptables relus démontrent les zones citées dans la matrice; ils ne prouvent pas tous les rendus, saisies, impressions et générateurs documentaires de l’ensemble de l’ERP. Des affichages ou exports hors échantillon peuvent encore exiger une correction. La réserve de migration historique locale a été levée par le correctif de démarrage cité ci-dessus. Le résultat global ne peut toujours pas être déclaré sans réserve au sens de l’objectif transversal demandé.

### Paramètres comptables à renseigner

La durée, la périodicité, les trois comptes, la base et la valeur résiduelle de chaque immobilisation, ainsi que la convention explicite de première période, relèvent du comptable habilité. Le système fonctionne lorsque ces valeurs sont fournies. Aucune politique de prorata, d’affectation du résultat ou de clôture définitive n’a été imposée. ETE-01 et ETE-02 restent les analyses déjà terminées selon leur périmètre; aucun nouveau modèle SYSCOHADA ni connecteur Sage n’a été inventé.

### Recette réservée au responsable du projet

La recette fonctionnelle et visuelle des parcours, formulaires, sous-onglets ERG-01 à ERG-04, documents et exports reste à effectuer par le responsable du projet. Elle n’a pas été réalisée par Codex.
