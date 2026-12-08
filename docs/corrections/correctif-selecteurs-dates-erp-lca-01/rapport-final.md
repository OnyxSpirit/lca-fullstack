# CORRECTIF-SELECTEURS-DATES-ERP-LCA-01 — rapport final

Date : 8 décembre 2026. Qualification technique automatisée uniquement, sous Node.js **22.23.5**.

## Périmètre et résultat

L'inventaire ciblé du frontend recense **112 points de sélection** : 105 usages directs de `FrenchNativeDateField`, cinq dates rendues par le helper `Field` des factures fournisseurs et deux dates/heures rendues par le helper `Input` du showroom. Ces points se trouvent dans **45 fichiers** de 15 modules : activité, facturation, CRM, livraisons, documents/GED, RH, pièces, pro forma, rapports, SAV, showroom, trésorerie/comptabilité, utilisateurs, véhicules et atelier. Aucun sélecteur autonome `type="time"` n'est présent dans les modules. Aucun `<input>` natif `type="date"` ou `type="datetime-local"` n'y reste hors des helpers déjà raccordés au composant partagé.

La régression venait du mécanisme de sélection de `FrenchNativeDateField` : la date visible était française, mais le calendrier demeurait celui du navigateur, dont la langue et le premier jour de semaine n'étaient pas maîtrisés. Le composant commun fournit désormais un calendrier interactif en français, du lundi au dimanche, avec navigation par mois et choix direct du mois et de l'année. La touche Échap ferme le calendrier sans fermer la fenêtre modale qui le contient. Les champs date/heure proposent des listes d'heures 00–23 et de minutes 00–59. La sélection affiche immédiatement `JJ/MM/AAAA` ou `JJ/MM/AAAA à HH:mm`. La saisie manuelle demeure possible sans être obligatoire.

| Exigence | Résultat technique | Preuve principale |
|---|---|---|
| DATE-01 | Satisfaite | Inventaire ciblé des usages directs et des deux helpers ; 112 points dans 45 fichiers, aucun champ autonome d'heure. |
| DATE-02 | Satisfaite | Calendrier français commun, semaine lundi–dimanche, mois et année navigables, dates impossibles absentes ; test DOM de sélection et de changement d'année. |
| DATE-03 | Satisfaite | Sélecteurs date et heure 24 h, minute par minute ; secondes existantes préservées ; tests DOM sur `2026-12-31T23:59` et `2026-12-23T13:45:30`. |
| DATE-04 | Satisfaite | Tous les points recensés utilisent directement ou indirectement `FrenchNativeDateField` ; aucune vue de consultation n'est transformée en champ interactif. |
| DATE-05 | Satisfaite techniquement | Un seul composant partagé adapté, sans nouvelle dépendance ; classes, largeur, état désactivé, lecture seule, obligation et validation conservés. Le calendrier est rendu au-dessus des modales via un portail. |
| DATE-06 | Satisfaite | Seuls le composant, son test frontend et ce rapport sont modifiés ; aucune modification backend, API, migration, fuseau, donnée ou calcul métier. Les valeurs émises et soumises restent ISO/locales techniques. |
| DATE-07 | Satisfaite techniquement | Tests DOM : préremplissage, date facultative vide, effacement, bornes min/max, intervalle dépendant, année bissextile, champs obligatoires, désactivés et en lecture seule, réinitialisation du formulaire et conservation des secondes. |

## Contrats préservés et qualification

Le parseur `frenchDateToIso` et les utilitaires `formatDate` et `formatBusinessLocalDateTime` sont réutilisés. Le champ natif reste présent pour la validation des dates, des bornes et du caractère obligatoire. Le formulaire et les événements applicatifs transmettent `AAAA-MM-JJ` ou `AAAA-MM-JJTHH:mm[:ss]`, sans conversion UTC. Pour une date/heure à la seconde, un champ caché conserve exactement la chaîne technique, sans normalisation ajoutant des millisecondes. Les bornes et les états de lecture seule/désactivation s'appliquent au calendrier et au champ.

Sous Node.js 22.23.5 : **9/9 suites frontend ciblées réussies**, dont `french-native-date-field.behavior`, `french-date-input-treasury`, `accounting-fiscal-form.behavior`, `business-timezone-formatting`, `crm-business-timezone`, `accounting-treasury-global-corrections`, `showroom-test-drive-timing`, `delivery-financial-authorization` et `reporting-consolidated.behavior`. Le test DOM du composant couvre la semaine commençant le lundi, décembre–janvier, le 29/02/2028, le rejet du 29/02/2027, les intervalles, le format 24 h, les secondes, les valeurs `FormData` et la réinitialisation. Aucun test n'a été ignoré dans cette exécution. Le build frontend de production réussit dans `.artifacts/date-selectors-node22-20261208-final3` ; TypeScript/lint et `git diff --check` réussissent également.

Fichiers modifiés : `frontend/src/components/common/FrenchNativeDateField.tsx`, `frontend/test/french-native-date-field.behavior.test.ts` et le présent rapport. Aucun fichier backend ou de migration modifié ; aucune dépendance ajoutée. Aucune intervention sur la base de données ou les ressources Docker. Aucun commit, push ou déploiement. Aucune recette fonctionnelle ou visuelle manuelle.

**Réserve :** la validation fonctionnelle et visuelle en navigateur réel appartient au responsable du projet. Aucune réserve technique n'est ouverte sur les sept exigences.

**Verdict : SÉLECTEURS DE DATES ET D'HEURES — QUALIFICATION TECHNIQUE VALIDÉE — PRÊTS POUR VALIDATION UTILISATEUR.**
