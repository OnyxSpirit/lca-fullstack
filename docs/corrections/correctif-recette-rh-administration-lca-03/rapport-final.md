# Correctif RH & Administration LCA-03 — rapport final

Date : 6 décembre 2026.

## État des exigences

| Exigence | État | Réalisation |
| --- | --- | --- |
| RH-REC-33 | Terminée | Mode de prise en charge obligatoire à la création et à la modification ; code toujours généré par le service existant. |
| RH-REC-34 | Terminée | Parts intégrales ou partagées, complément automatique et aperçu financier pour les montants fixes ; l'assiette des cotisations proportionnelles reste calculée par la paie. |
| RH-REC-35 | Terminée | Validation des modes et pourcentages côté interface, API et base ; répartition monétaire au centime avec solde exact. |
| RH-REC-36 | Terminée | Répartition du référentiel copiée à l'affectation, personnalisation propre à l'employé, indication de l'origine et retour au défaut ; affectations terminées protégées. |
| RH-REC-37 | Terminée | Tableau compact, tri stable, pagination standard 10/20/50/100, badges et libellés français ; section dépliable et actions conservées. |
| RH-REC-38 | Terminée | Le calcul salarial existant utilise la répartition enregistrée sur l'affectation. Seule la part salariale réduit le net ; les montants et paramètres employés sont figés dans les lignes de rémunération préparées. |

## Mécanismes réutilisés et données préservées

Les routes RH, les permissions dynamiques `hr.contribution.manage`, `hr.contribution.assign` et `hr.contribution.view`, les scopes `OWN`/`AGENCY`, le verrouillage de l'employé par agence, les transactions, l'audit, la génération des codes, la pagination commune et `calculateContribution` sont réutilisés. Les écritures de référentiel restent limitées à la concession autorisée ; les affectations restent limitées à l'employé de l'agence autorisée.

La migration additive `164_contribution_default_allocation.sql` ajoute la répartition par défaut du référentiel et l'origine de l'affectation. La migration additive `165_contribution_default_allocation_null_pair.sql` impose que mode et part soient renseignés ensemble : MySQL considère autrement une expression `CHECK` de résultat inconnu comme satisfaite. Les colonnes historiques restent intactes. Une ancienne cotisation sans défaut certain conserve des valeurs `NULL` et doit être régularisée explicitement pour permettre une nouvelle affectation par défaut ; une affectation historique conserve sa répartition antérieure. La modification du défaut ne réécrit ni les affectations déjà enregistrées ni les rémunérations préparées. La réserve comptable RH-REC-27 reste hors périmètre.

## Fichiers modifiés

- `backend-node/database/migrations/164_contribution_default_allocation.sql`
- `backend-node/database/migrations/165_contribution_default_allocation_null_pair.sql`
- `backend-node/src/modules/hr/hr-contribution-allocation.ts`
- `backend-node/src/modules/hr/hr-contribution.routes.ts`
- `backend-node/src/modules/hr/hr-remuneration.routes.ts`
- `backend-node/test/hr-contribution-allocation-lca-03.test.ts`
- `frontend/src/api/hrHooks.ts`
- `frontend/src/modules/hr/ContributionsManager.tsx`

## Contrôles techniques ciblés

- Sous Node.js 22 : trois tests ciblés réussis pour les modes, les validations, l'héritage, la personnalisation, les montants fixes et proportionnels, ainsi que la conservation exacte du total après arrondi.
- TypeScript backend et frontend : `tsc --noEmit` réussis.
- MySQL 8.4 isolé : runner officiel appliqué sur un schéma neuf et une copie historique fictive. Étapes 164 (deux DDL) et 165 (un DDL) `APPLIED`, sans `FAILED_PARTIAL` ; rejeu des deux schémas sans nouvelle exécution ni avertissement.
- Dans une transaction annulée : répartition par défaut copiée pour un second employé fictif, personnalisation de sa seule affectation, affectation historique inchangée, puis `ROLLBACK` confirmé. MySQL rejette les couples mode/part incomplets et une répartition partagée de 0 %, accepte 40/60 ; valeurs historiques conservées après `ROLLBACK`.
- Routes relues de façon ciblée : contrôles `AGENCY` sur les écritures, `OWN` ou `AGENCY` sur la lecture des affectations, filtrage par agence et concession.
- `git diff --check` réussi. Aucune recette au navigateur, campagne générale, modification des données métier existantes, opération Docker destructive, commit, push ou déploiement.

**CORRECTIF RH & ADMINISTRATION LCA-03 — DÉVELOPPEMENT TERMINÉ — PRÊT POUR RECETTE UTILISATEUR.**
