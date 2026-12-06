# CORRECTIF-RECETTE-CIBLEE-ERP-LCA-01 — Rapport final

Date : 6 décembre 2026. Périmètre : 33 exigences ciblées SAV, Magasin, Comptabilité & Trésorerie, RH & Administration et présentation des sous-sections.

## État des exigences

| Référence | Résultat technique | État |
|---|---|---|
| SAV-01 | Caisse SAV isolée dans son onglet, avec les caisses et soldes existants. | Terminée |
| SAV-02 | Formulaire de transfert isolé ; validations et destinations conservées. | Terminée |
| SAV-03 | Factures internes isolées ; composant et pagination existants conservés. | Terminée |
| SAV-04 | Affectation des encaissements isolée ; routes et permissions conservées. | Terminée |
| SAV-05 | Création d'une dépense isolée dans son onglet. | Terminée |
| SAV-06 | Historique des opérations et dépenses existantes regroupé dans son onglet. | Terminée |
| SAV-07 | Historique des transferts isolé avec filtres, pagination et décisions. | Terminée |
| MAG-01 | Catalogue des pièces affiché uniquement dans « Pièces ». | Terminée |
| MAG-02 | Commandes fournisseurs affichées uniquement dans leur sous-section. | Terminée |
| MAG-03 | Catalogue redondant retiré de Catégories. | Terminée |
| MAG-04 | Commandes redondantes retirées de Catégories. | Terminée |
| MAG-05 | Catalogue redondant retiré d'Emplacements. | Terminée |
| MAG-06 | Commandes redondantes retirées d'Emplacements. | Terminée |
| MAG-07 | Caisse Magasin répartie entre caisses, transferts, affectation, encaissements, dépenses et historiques existants. | Terminée |
| CPT-01 | Relevé annulé supprimable après confirmation et contrôles serveur ; liste et détail opérationnels le masquent, archives et audit conservés. | Terminée |
| CPT-02 | Même mécanisme pour un relevé refusé ; l'empreinte n'empêche pas une réimportation. | Terminée |
| CPT-03 | Rapprochement groupé vérifié et sécurisé contre le croisement avec un rapprochement simple actif ; groupe multiple et périmètre agence testés. | Terminée |
| CPT-04 | Allocation partielle, reste, complément, surallocation, listes et états vérifiés et corrigés. | Terminée |
| RH-01 | Cotisations affichées seules dans leur sous-section. | Terminée |
| RH-02 | Paramètres salariaux individuels conservés dans leur sous-section. | Terminée |
| RH-03 | Les deux contenus ne sont plus affichés simultanément. | Terminée |
| RH-04 | Rémunération annulée avant soumission supprimable après confirmation ; historique, snapshots et données financières conservés. | Terminée |
| RH-05 | Répartition par défaut du référentiel appliquée aux nouvelles préparations ; personnalisations et rémunérations historiques préservées. | Terminée |
| RH-06 | Rémunérations salariées triées par `created_at DESC, id DESC` avant pagination client. | Terminée |
| RH-07 | Rémunérations prestataires triées par `created_at DESC, id DESC` avant pagination client. | Terminée |
| RH-08 | Articles et stocks internes isolés dans leur onglet. | Terminée |
| RH-09 | Valorisation patrimoniale isolée, sans modification des calculs. | Terminée |
| RH-10 | Acquisitions historiques isolées avec coûts, justificatifs et export existants. | Terminée |
| RH-11 | Budgets isolés dans leur sous-section. | Terminée |
| RH-12 | Dépenses isolées dans leur sous-section. | Terminée |
| RH-13 | Demandes soumises et actions d'approbation isolées dans « Approbations ». | Terminée |
| UI-01 | Composant `Tabs` et conventions d'onglets existants réutilisés. | Terminée |
| UI-02 | Soulignement rouge LCA limité aux nouvelles sous-sections ; les autres onglets conservent leur style. | Terminée |

## Causes et corrections

- Les caisses SAV/Magasin, le catalogue et les sections RH empilaient ou répétaient leurs blocs. Les composants existants ont été conditionnés par l'onglet actif. Les formulaires, requêtes et moteurs financiers n'ont pas été dupliqués.
- Les relevés annulés ou refusés et les rémunérations annulées ne disposaient pas d'action de suppression. Leurs clés étrangères protègent à juste titre les lignes et historiques. La migration 168 ajoute une suppression logique réversible au niveau des données : `deleted_at`, `deleted_by`. Les API filtrent les listes, vérifient les statuts et les dépendances actives sous transaction, puis journalisent l'auteur et le territoire. Aucun mouvement, écriture, pièce ou instantané n'est supprimé.
- Le rapprochement groupé pouvait ignorer un rapprochement simple déjà actif, et le rapprochement simple pouvait ignorer une allocation groupée. Les deux chemins se bloquent désormais mutuellement. La somme des allocations actives est contrôlée en centimes sous verrou ; les montants restants déterminent les listes et les états. Une allocation partielle demeure complétable par un groupe ultérieur.
- La prise en charge « par défaut » d'une cotisation était figée dans l'affectation à sa création : changer ensuite le référentiel ne changeait pas la part utilisée lors d'une nouvelle préparation. Le moteur de calcul était correct. Il reçoit désormais la répartition actuelle du référentiel uniquement pour `allocation_origin='DEFAULT'`. Les affectations personnalisées et les instantanés des rémunérations déjà préparées restent intacts.
- Le tri salarié utilisait la période et le nom ; le tri prestataire utilisait `prepared_at`. Les deux listes utilisent l'horodatage effectif de création et l'identifiant décroissant pour départager les égalités.

## Réutilisation et fichiers modifiés

Composants réutilisés : `Tabs`, panneaux de caisses opérationnelles, factures internes, encaissements Magasin, valorisation des stocks, listes de dépenses, moteur `calculateContribution`, runner de migrations, RBAC d'agence et journal d'audit. Les scopes restent `OWN` ou `AGENCY` selon les permissions existantes. La suppression des relevés utilise `treasury.reconciliation.validate_import` ; celle des rémunérations utilise `hr.remuneration.prepare` avec la portée salariale existante.

- Frontend : `frontend/src/components/ui/Tabs.tsx`, `frontend/src/modules/service/SavBusinessSections.tsx`, `frontend/src/modules/parts/PartsTransitSection.tsx`, `frontend/src/modules/parts/SparePartsPage.tsx`, `frontend/src/modules/hr/HrAdministrationPage.tsx`, `frontend/src/modules/hr/InternalStockValuation.tsx`, `frontend/src/modules/hr/ContributionsManager.tsx`, `frontend/src/modules/hr/RemunerationsAdministration.tsx`, `frontend/src/modules/treasury/BankReconciliationPanel.tsx`, `frontend/src/api/treasuryHooks.ts`.
- Backend : `backend-node/src/modules/treasury/bank-reconciliation.service.ts`, `bank-reconciliation-advanced.service.ts`, `bank-reconciliation.routes.ts`, `backend-node/src/modules/hr/hr-remuneration.routes.ts`, `hr-provider-remuneration.routes.ts`, `hr-contribution-calculation.ts`, `hr-contribution.routes.ts`.
- Persistance et tests : `backend-node/database/migrations/168_archived_bank_statements_and_remunerations.sql`, `backend-node/database/migrations/README.md`, `backend-node/test/ciblee-erp-lca-01.mysql.test.ts`, `backend-node/test/ciblee-erp-lca-01-contributions.test.ts`.

## Contrôles techniques ciblés

- Node.js 22 : TypeScript backend et frontend réussis ; build frontend réussi dans un dossier temporaire isolé.
- MySQL 8.4 isolé : migration 168 appliquée par le runner existant sur une copie du niveau 167 et sur une installation fraîche ; rejeu sans effet. Sur une copie historique contenant **6 rémunérations fictives**, interruption simulée après la première étape DDL, reprise `RECOVERED` puis niveau 168 atteint ; **6/6 rémunérations conservées**, **4 colonnes** et **2 clés étrangères** vérifiées.
- Tests ciblés Node.js 22/MySQL 8.4 : **5 réussis, 0 échec, 0 ignoré**. Ils couvrent les quatre répartitions fixes de référence (400 000 + 50 000 FCFA, cotisation de 25 000 FCFA), les cotisations proportionnelles, le suivi du défaut sans modifier l'affectation enregistrée, la suppression et l'audit des deux types de relevés et d'une rémunération, le réimport/la nouvelle préparation, les refus de statut et de périmètre, le tri RH, un groupe à deux allocations, l'allocation 40 + 60, le reste, la surallocation et le double rapprochement.
- `git diff --check` : réussi. Aucune recette fonctionnelle ou visuelle au navigateur, aucun commit, push ou déploiement. Les tests ont utilisé exclusivement de nouvelles bases fictives dans les conteneurs isolés préexistants.

## Utiliser le rapprochement groupé et l'allocation partielle

1. Dans **Comptabilité & Trésorerie → Rapprochement bancaire**, ouvrir un relevé validé et relever l'identifiant « Ligne n° » de chaque opération bancaire concernée.
2. Dans **Rapprochements groupés et allocations partielles**, cliquer **Préparer**. Pour chaque affectation, saisir l'identifiant de ligne, choisir un mouvement de trésorerie éligible et saisir le montant à allouer. Le menu indique le montant restant de chaque mouvement ; la liste des mouvements non rapprochés est paginée.
3. Utiliser **Ajouter une allocation** pour réunir plusieurs lignes et mouvements, puis **Valider le groupe**. L'historique des groupes et l'état de la ligne montrent le résultat. Une ligne partiellement affectée affiche son reste.
4. Pour compléter ultérieurement une allocation, préparer un nouveau groupe avec la même ligne et/ou le même mouvement, dans la limite du reste de chacun. Pour libérer les montants, annuler le groupe dans son historique avec un motif.

## Réserves et verdict

Aucune réserve technique ouverte dans ce périmètre. La recette fonctionnelle et visuelle reste à réaliser personnellement par le responsable du projet, conformément à la mission.

**CORRECTIF-RECETTE-CIBLEE-ERP-LCA-01 — 33/33 EXIGENCES TERMINÉES — PRÊT POUR RECETTE UTILISATEUR.**
