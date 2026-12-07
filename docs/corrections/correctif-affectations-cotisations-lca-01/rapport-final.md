# CORRECTIF-AFFECTATIONS-COTISATIONS-LCA-01 — rapport final

## Exigences

| Exigence | État | Réalisation |
| --- | --- | --- |
| RH-REC-52 | Terminée | Annulation confirmée, statut « Annulée », auteur et date persistés ; l'affectation annulée est exclue des nouvelles préparations. Les rémunérations et instantanés antérieurs restent intacts. |
| RH-REC-53 | Terminée | Suppression réservée au statut annulé, confirmée et logique ; la ligne disparaît de la liste opérationnelle, tandis que les clés historiques et l'audit sont préservés. |
| RH-REC-54 | Terminée | Une nouvelle affectation de la même cotisation, y compris à la même date de début, est possible après annulation ou suppression. Une affectation active redondante reste refusée. |

## Mécanismes et fichiers

La migration additive `169_hr_contribution_assignment_lifecycle.sql` ajoute le statut, les horodatages et auteurs d'annulation et de suppression, puis remplace l'unicité historique par une unicité limitée aux affectations actives. Aucune migration antérieure n'a été modifiée. La suppression logique conserve les références des instantanés de rémunération et les traces d'audit.

Les routes existantes de cotisations conservent les permissions `hr.contribution.assign`, le scope `AGENCY` pour les écritures et le verrouillage de l'employé de l'agence courante. Deux actions ciblées sont ajoutées : `POST .../cancel` et `DELETE .../:assignmentId`. Les listes excluent les lignes supprimées ; le calcul salarial ignore les affectations annulées ou supprimées, sans modifier son moteur ni les règles de répartition. Le remplacement global et les contrôles de chevauchement ne considèrent que les affectations actives.

Le dossier employé réutilise ses boutons, badges, fenêtre modale, notifications et pagination. « Annuler » est proposé à côté de « Répartition » pour une affectation en cours ; « Supprimer » apparaît seulement après annulation. La liste est invalidée après chaque action. La date locale utilisée par cette section est calculée sans conversion UTC.

Fichiers modifiés pour cette mission :

- `backend-node/database/migrations/169_hr_contribution_assignment_lifecycle.sql` ;
- `backend-node/src/modules/hr/hr-contribution.routes.ts` ;
- `backend-node/src/modules/hr/hr-remuneration.routes.ts` ;
- `backend-node/test/affectations-cotisations-lca-01.mysql.test.ts` ;
- `frontend/src/api/hrHooks.ts` ;
- `frontend/src/modules/hr/ContributionsManager.tsx` ;
- `frontend/src/modules/hr/contributionAssignmentActions.ts` ;
- `frontend/test/contribution-assignment-actions-lca-01.test.ts` ;
- ce rapport.

Les autres modifications non commitées, provenant des missions précédentes, sont conservées.

## Contrôles ciblés

Sur l'instance MySQL 8.4 fictive isolée : montée de 168 à 169, rejeu sans changement et installation fraîche jusqu'à 169 réussis, sans avertissement. Le test d'intégration réel API/MySQL est réussi : création, refus d'un doublon actif, refus de suppression directe, annulation, auteur/date, exclusion de la paie suivante, conservation d'un instantané préparé, intégrité d'un autre employé, suppression logique, disparition de la liste, nouvelle affectation et contrôles de permission et d'agence. Le test frontend ciblé des conditions d'affichage des actions est réussi. Les contrôles TypeScript backend et frontend sous Node.js 22 et le build frontend sont réussis. `git diff --check` est réussi.

Aucune recette au navigateur, aucune intervention sur les données métier existantes, aucun commit, push ou déploiement. Les ressources Docker existantes n'ont été ni arrêtées, ni supprimées, ni recréées.

## Réserve

Aucune réserve de développement identifiée. La recette utilisateur reste à effectuer par le responsable du projet.

**CORRECTIF-AFFECTATIONS-COTISATIONS-LCA-01 — 3/3 EXIGENCES TERMINÉES — PRÊT POUR RECETTE UTILISATEUR.**
