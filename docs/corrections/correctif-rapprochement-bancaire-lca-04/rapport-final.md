# Rapport final — correctif rapprochement bancaire LCA-04

**Date :** 06/12/2026  
**Périmètre :** Comptabilité & Trésorerie → Rapprochement bancaire.  
**Verdict :** les 11 exigences sont implémentées ; qualification technique ciblée réussie sur le runtime disponible, avec réserve Node.js 22 précisée ci-dessous. La recette utilisateur reste à effectuer par le responsable du projet.

## Bilan des exigences

| Exigence | Bilan | Correction et preuve ciblée |
| --- | --- | --- |
| RB-01 | Réalisée | Cinq onglets internes dans l’ordre et avec les libellés prescrits ; `Tabs` existant avec accent LCA rouge. Titre, actions d’import et quatre indicateurs restent au-dessus. Une seule instance de chaque fonctionnalité. |
| RB-02 | Réalisée | Relevés au-dessus des opérations dans une colonne verticale ; sélection et pagination conservées. |
| RB-03 | Réalisée | Cartes et tableaux sur la largeur de la zone ; défilement horizontal limité au tableau des opérations. |
| RB-04 | Réalisée | Neuf colonnes conservées, largeurs explicites, marges internes, montants alignés à droite, actions sur lignes flexibles ; dates de valeur absentes affichées par un tiret. Pagination 10/20/50/100 inchangée. |
| RB-05 | Réalisée | PDF, document source, annulation et export rassemblés dans l’en-tête d’« Opérations et écarts » ; bloc documentaire séparé retiré. PDF limité au relevé validé et à la permission d’export. |
| RB-06 | Réalisée | Modale « Candidats » : rappel du compte et de l’opération, chargement, candidats, absence légitime et erreur distincte ; action « Rapprocher » conservée. Test de comportement JSDOM sur ces états. |
| RB-07 | Réalisée | Messages distincts pour aucun relevé, aucune sélection, chargement, relevé sans opération et erreur de détail. |
| RB-08 | Réalisée | Tableau PDF A4 à huit colonnes par le générateur institutionnel existant, en-têtes répétés, lignes à hauteur adaptée aux libellés et totaux bancaires. PDF fictif de 85 opérations sur sept pages relu ; libellé long relu sans perte. |
| RB-09 | Réalisée | Dates françaises et montants groupés en FCFA dans l’en-tête, la synthèse et le tableau ; précision de deux décimales préservée lorsqu’elle existe. Date absente explicitement non renseignée. |
| RB-10 | Réalisée | Le code antérieur lisait `statement_reference`, colonne inexistante dans `bank_statements`, d’où le tiret. `external_reference` sert à stocker la référence de compte/fichier importée, pas un numéro de relevé. Le document identifie donc le relevé par le nom du fichier source et la période ; la référence externe, si présente, est libellée « Référence bancaire / compte ». Aucun numéro inventé. |
| RB-11 | Réalisée avec limite explicite | Synthèse des comptes, agence, période, soldes bancaires, totaux, nombres de lignes rapprochées/partielles/non entièrement rapprochées, montants bancaires liés et restants, écarts qualifiés et mouvements ERP non rapprochés du même compte, de la même devise et de la période. Solde interne historique, soldes ajustés et écart résiduel déclarés non déterminables faute de mécanisme fiable. |

## Cause du contenu vide « Candidats »

Le clic transmettait déjà l’identifiant de la ligne à `useBankProposals`, puis à `GET /treasury/bank-statement-lines/:id/proposals`. L’API existante exige la permission de consultation, applique le prédicat du compte et de l’agence, et filtre les mouvements publiés non annulés, non rapprochés, du même compte, devise et sens, sur une fenêtre de sept jours. La modale rendait uniquement `proposals.data?.map(...)` : zéro résultat, requête en cours et erreur produisaient tous un espace vide. Le relevé fictif de recette peut légitimement ne retourner aucun mouvement. Aucun critère métier ni code backend de recherche n’a été changé. La confirmation conserve la mutation existante, ses permissions et ses protections contre les allocations excessives ; la recherche ne crée aucun mouvement.

## Document bancaire et intégrité GED

L’archive GED créée à la validation utilise désormais le même modèle de tableau institutionnel. Les archives déjà créées restent immuables. L’action « Rapprochement PDF » rend l’état **courant** après vérification des droits et du périmètre du relevé ; elle ne réécrit pas l’archive historique. Le rendu réutilise `renderOfficialRecord`, l’identité d’agence, le pied de page, la pagination et les emplacements de validation existants. Les totaux de crédit et débit proviennent du relevé, les états et montants alloués des rapprochements actifs, les écarts des qualifications non annulées, et les mouvements ERP du compte et de la période du relevé. Aucun solde actuel de compte n’est substitué à un solde historique.

## Fichiers modifiés pour cette mission

- Frontend : `frontend/src/modules/treasury/BankReconciliationPanel.tsx`, `frontend/test/bank-reconciliation-lca-04.behavior.test.tsx`, `frontend/test/accounting-treasury-global-corrections.test.ts` (assertion ancienne ajustée au libellé d’import déjà affiché).
- Backend documentaire : `backend-node/src/modules/documents/bank-reconciliation-document.ts`, `backend-node/src/modules/documents/business-document.service.ts`, `backend-node/src/modules/documents/official-document.routes.ts`, `backend-node/src/modules/documents/official-record-document.ts`, `backend-node/test/bank-reconciliation-document.test.ts`, `backend-node/test/lot6-bank-reconciliation.test.ts` (assertion ancienne ajustée aux limites d’import déjà affichées).
- Documentation utilisateur ciblée : `docs/guide-utilisateur-final-lca/guide-utilisateur-erp-lca.md`, `.docx` et `.pdf`, `cahier-recette-fonctionnelle-lca.md`, `matrice-couverture-documentaire-lca.md`.
- Présent rapport : `docs/corrections/correctif-rapprochement-bancaire-lca-04/rapport-final.md`.

Les composants `Tabs`, `Card`, `Modal`, `ServerPagination`, `useClientPagination`, les hooks et mutations de rapprochement, les permissions existantes, `renderOfficialRecord` et le modèle d’identité documentaire LCA ont été réutilisés. Les modifications RH déjà présentes dans le répertoire n’ont pas été touchées par cette mission.

## Vérifications techniques ciblées

| Contrôle | Résultat |
| --- | --- |
| Frontend : trois suites de régression Trésorerie/Comptabilité | Réussies, 3 suites. |
| Frontend : comportement du panneau avec JSDOM | Réussi : onglets, sous-section par défaut, sélection, chargement, absence, candidat et erreur. |
| Backend : quatre suites ciblées banque, dont le nouveau modèle PDF | Réussies, 4 suites. Aucun changement du backend de recherche de candidats ; tests MySQL spécifiques RB-06 non applicables. |
| PDF fictif A4 : 85 opérations, sept pages, dates absentes | Intégrité `pdfinfo`, 85/85 références retrouvées par `pdftotext`, en-têtes répétés, montants et totaux français contrôlés ; pages représentatives rendues et inspectées. |
| PDF fictif à libellé long | Début et fin retrouvés dans le texte extrait ; page de tableau rendue et inspectée sans débordement. |
| PDF guide utilisateur | Conversion depuis le Word, 86 pages non vides, aucun mot hors page selon `pdfplumber` ; pages bancaires 38 à 40 inspectées. |
| TypeScript et lint frontend | `npm run lint` réussi (`tsc --noEmit`). |
| TypeScript et lint backend | `npm run lint` réussi (`tsc --noEmit`). |
| Build frontend | Vite réussi avec `VITE_BUILD_OUT_DIR=/tmp/lca-reconciliation-build`. Le build standard a rencontré un refus d’accès sur le répertoire `frontend/dist/assets` préexistant ; aucune suppression n’a été faite. |
| `git diff --check` | Réussi. |

## Réserves et restrictions

Le runtime local et le runtime documentaire fournis sont Node.js 24 ; Node.js 22, runtime de référence du projet, n’était pas disponible. Les tests ciblés ont réussi sur Node.js 24, mais la qualification sous Node.js 22 reste à rejouer. Aucune campagne globale, recette de l’ERP au navigateur, modification de base de recette, migration, commande de nettoyage Docker, arrêt/redémarrage de ressource, commit, push, déploiement ou intervention en production n’a été effectuée. Les tests de frontend JSDOM sont techniques et ne remplacent pas la recette visuelle du responsable.

**CORRECTIF-RAPPROCHEMENT-BANCAIRE-LCA-04 — 11/11 EXIGENCES IMPLÉMENTÉES — QUALIFICATION CIBLÉE RÉUSSIE SUR NODE.JS 24 — REJEU NODE.JS 22 ET RECETTE UTILISATEUR RESTANTS.**
