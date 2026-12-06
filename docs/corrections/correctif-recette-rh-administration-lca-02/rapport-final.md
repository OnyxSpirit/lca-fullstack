# Correctif recette RH & Administration LCA-02 — rapport final

Date : 6 décembre 2026. Périmètre exclusif : RH-REC-28 à RH-REC-31.

## Causes et résultat

| Exigence | État | Correction |
|---|---|---|
| RH-REC-28 | Terminée | Le routeur `hrProviderRemunerationRouter` était importé dans `app.ts`, mais absent du montage `/api`. Son ajout rend la liste des rémunérations et les contrats éligibles accessibles. Une réponse `200` avec `[]` affiche « Aucune rémunération prestataire enregistrée. » ; une erreur API reste visible. |
| RH-REC-29 | Terminée | Le traitement financier utilise le même routeur absent, avec le filtre `status=VALIDATED`. Son circuit existant de demande financière, dépense budgétaire et décaissement redevient accessible. Une liste vide réussie a un message distinct d'une erreur de chargement. Le backend conserve le filtre `pr.agency_id=?`, les permissions AGENCY et le refus du scope OWN. |
| RH-REC-30 | Terminée | La mention « Aucun paiement ni engagement financier au LOT 5. » et les descriptions de mise en œuvre ont été remplacées par des indications fonctionnelles françaises. Le libellé technique du type de moyen de règlement est également traduit. Aucune règle métier n'a changé. |
| RH-REC-31 | Terminée | La période se choisit avec un champ calendrier natif `type=date`, initialisé au jour civil local, contrôlé avant mise à jour et affiché explicitement en `JJ/MM/AAAA`. La date sélectionnée reste dans l'état du composant. Seul son mois `AAAA-MM` est transmis aux API de consultation et de préparation de paie ; le calcul mensuel reste inchangé. |

Le routeur existant utilise les tables créées par les migrations 100 et 101. Leur présence et les colonnes `status`, `agency_id`, `budget_expense_id`, `net_amount` ont été confirmées en lecture seule sur MySQL 8.4 isolé. Aucune migration nouvelle n'a été nécessaire.

## Fichiers modifiés

- `backend-node/src/app.ts` : montage du routeur prestataire.
- `frontend/src/modules/hr/ProviderRemunerationsAdministration.tsx` : textes et états de liste.
- `frontend/src/modules/hr/ProviderFinanceAdministration.tsx` : textes, état vide et type de règlement.
- `frontend/src/modules/hr/RemunerationsAdministration.tsx` : sélection de la date locale et conversion en période.
- `frontend/src/modules/hr/remunerationPeriodDate.ts` : validation et formatage de la date civile.
- `backend-node/test/hr-recette-28-31.test.ts` : vérifications HTTP et de conversion.

## Contrôles ciblés

- Node.js 22 : compilations TypeScript backend et frontend réussies.
- Quatre tests nouveaux réussis : route HTTP montée, liste vide, erreur serveur distincte, filtre financier, périmètre agence, refus OWN, date valide et conversion mensuelle. Les onze tests existants directement liés aux rémunérations et finances prestataires ont aussi réussi.
- Conversion locale vérifiée avec la même heure UTC en fuseaux `Pacific/Honolulu` et `Asia/Tokyo` ; le jour local et la période attendus sont conservés.
- MySQL 8.4 isolé : vérification en lecture seule de la compatibilité du schéma.
- `git diff --check` réussi.

Réserve : la présentation du calendrier natif dépend du navigateur ; la date sélectionnée est toujours affichée à côté en français `JJ/MM/AAAA`. La recette visuelle et fonctionnelle appartient au responsable du projet. Aucune recette au navigateur, campagne générale, modification des données métier, migration, suppression ou redémarrage Docker, commit, push ou déploiement n'a été effectué. La réserve comptable RH-REC-27 n'a pas été traitée.

**CORRECTIF RH & ADMINISTRATION LCA-02 — DÉVELOPPEMENT TERMINÉ — PRÊT POUR RECETTE UTILISATEUR.**
