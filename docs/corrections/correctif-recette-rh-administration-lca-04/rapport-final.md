# Correctif RH & Administration LCA-04 — rapport final

Date : 6 décembre 2026.

## Corrections réalisées

| Exigence | État | Réalisation |
| --- | --- | --- |
| RH-REC-39 | Terminée | Les huit événements et les cinq statuts de l'historique des rémunérations ont des libellés français. Les transitions et montants utilisent le format français et le FCFA. L'API joint l'auteur réel de chaque action ; l'interface indique « Auteur non renseigné » lorsqu'aucun nom n'est disponible. |
| RH-REC-40 | Terminée | Action « Annuler » réservée au brouillon jamais soumis et aux utilisateurs habilités. Confirmation avec motif obligatoire. L'API verrouille et revérifie la rémunération, refuse les soumissions antérieures, doubles annulations et engagements financiers, puis conserve les instantanés, inscrit le motif, l'auteur, la date et la transition. Une nouvelle préparation recalcule les données applicables sans double consommation. |

Le bouton d'annulation disparaît après soumission. Après succès, la fenêtre se ferme, un message français est affiché et les requêtes RH sont actualisées. Une rémunération annulée reste visible dans l'historique et le filtre « Annulée » ; son reste à payer opérationnel vaut zéro. Les agrégats financiers existants ne retiennent que les rémunérations validées.

## Persistance et mécanismes réutilisés

La migration additive `166_hr_remuneration_draft_cancellation.sql` ajoute les champs d'annulation, l'événement `CANCELLED` et une unicité de période portant sur les rémunérations non annulées. Les liens historiques aux primes et absences restent conservés ; seule leur marque de consommation est libérée lors de l'annulation. L'unicité des consommations actives demeure garantie. Les cotisations ponctuelles sont réutilisables après annulation au moyen du statut de la rémunération précédente. Aucune source salariale, prime, absence, cotisation ou ligne historique calculée n'est supprimée ou recalculée silencieusement.

Le workflow salarial, les transactions, le verrouillage `FOR UPDATE`, l'historique, l'audit, les permissions `hr.remuneration.prepare` et `hr.remuneration.view`, les scopes `OWN`/`AGENCY`, la pagination, les filtres et le composant de chronologie existants sont réutilisés. Aucun mouvement financier n'est créé par l'annulation.

## Fichiers concernés

- `backend-node/database/migrations/166_hr_remuneration_draft_cancellation.sql`
- `backend-node/src/modules/hr/hr-remuneration-cancellation.ts`
- `backend-node/src/modules/hr/hr-remuneration.routes.ts`
- `backend-node/test/hr-remuneration-cancellation-lca-04.test.ts`
- `backend-node/test/hr-remuneration-cancellation-lca-04.mysql.test.ts`
- `frontend/src/components/common/OperationTimeline.tsx`
- `frontend/src/modules/hr/remunerationHistoryLabels.ts`
- `frontend/src/modules/hr/RemunerationsAdministration.tsx`
- `frontend/test/hr-remuneration-history-lca-04.test.ts`

Les modifications non commitées de LCA-03 ont été conservées.

## Contrôles techniques ciblés

- Node.js 22 : test frontend de traduction, rendu de la chronologie, montant FCFA, date française et auteur : 2 tests réussis. Test backend d'éligibilité et de refus après soumission, validation ou engagement : 1 test réussi.
- Test API/MySQL 8.4 isolé réussi : annulation d'un brouillon, refus sans motif, hors agence et en scope `OWN`, seconde annulation refusée, auteur et motif historiques, statut filtrable et reste à payer nul. Une nouvelle préparation concurrente produit une seule rémunération active avec le salaire corrigé, la prime, l'absence et la cotisation ponctuelle reprises sans double consommation. Soumission antérieure et retour artificiel au brouillon refusés ; course soumission/annulation : une seule transition réussit.
- Migration 166 appliquée avec le runner officiel sur le schéma isolé issu d'une installation fraîche et sur une copie historique fictive. Un premier passage s'est arrêté en `FAILED_SAFE` à l'étape 3 car l'ancien index soutenait une clé étrangère ; l'étape a été corrigée par l'ajout de son index de référence, puis reprise sans modifier les étapes déjà appliquées. Les six étapes sont désormais `APPLIED` dans les deux schémas, sans état partiel ni avertissement ; rejeu sans effet confirmé. Le témoin historique est inchangé.
- TypeScript backend et frontend sous Node.js 22 : réussis. `git diff --check` : réussi.

Aucune recette au navigateur, campagne générale de tests, modification de données métier existantes, suppression de ressource Docker, opération financière, commit, push ou déploiement n'a été effectuée. La réserve comptable RH-REC-27 reste hors périmètre.

**CORRECTIF RH & ADMINISTRATION LCA-04 — DÉVELOPPEMENT TERMINÉ — PRÊT POUR RECETTE UTILISATEUR.**
