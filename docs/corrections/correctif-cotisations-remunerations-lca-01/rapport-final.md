# CORRECTIF-COTISATIONS-REMUNERATIONS-LCA-01 — rapport final

## État des exigences

| Exigence | État | Résultat |
| --- | --- | --- |
| RH-REC-49 | Terminée | Les retenues du tableau des salaires n'ont plus de signe négatif ajouté par la présentation. Une valeur réellement négative conserve son signe. |
| RH-REC-50 | Terminée | Tous les montants nuls du tableau des salaires, y compris `-0`, sont affichés `0 FCFA`. |
| RH-REC-51 | Réalisée pour les affectations explicites ; réserve historique | Le parcours réel applique bien `DEFAULT` et `CUSTOM`. Une affectation ancienne dont l'origine est inconnue et dont la part diffère du référentiel est désormais bloquée avec une explication avant toute préparation. Son choix métier doit être confirmé explicitement ; aucune requalification arbitraire n'est effectuée. |

## Cause exacte du cas signalé

Lecture seule de la base `concession_erp` de l'ERP principal, migrée jusqu'à la version 168 :

- Le référentiel `COT-000001` est fixe, mensuel, à **25 000 FCFA**, avec `default_allocation_mode=EMPLOYER` et `default_employee_share_percent=0`.
- L'affectation de `JM_RH01` a été créée à **06:03:55** le 06/12/2026 avec `allocation_mode=EMPLOYEE`, `employee_share_percent=100` et `allocation_origin=NULL`. Le référentiel a été modifié à **07:45:25** vers `EMPLOYER / 0 %`.
- Les rémunérations examinées pour décembre, dont celle préparée après cette modification à **12:12:27**, ont chacune un instantané `EMPLOYEE / 100 %` : **25 000 FCFA** déduits, **0 FCFA** de charge patronale et **425 000 FCFA** de net pour **450 000 FCFA** de brut.
- Le correctif RH-05 ne fait suivre la répartition actuelle du référentiel qu'aux affectations dont `allocation_origin='DEFAULT'`. `NULL` désigne une origine historique inconnue ; la migration 164 a volontairement laissé ces valeurs non renseignées. La préparation utilisait donc les **100 % salariés** enregistrés dans l'ancienne affectation. C'est l'explication de la persistance de l'anomalie malgré RH-05.
- La trace de création de l'affectation indique `EMPLOYEE / 100 %`, sans préciser si ce choix était le défaut d'alors ou une personnalisation. Cette distinction ne peut pas être reconstruite avec certitude. Le dossier ne prouve donc pas l'absence d'une personnalisation individuelle applicable.

Aucune ligne métier de cette base n'a été modifiée. La base distincte `lca_recette` ne possède pas les colonnes de répartition introduites en version 164 ; elle n'est pas la base du cas `JM_RH01` et n'a pas été utilisée pour les essais.

## Corrections et résultat après correction

- Le tableau des salaires formate directement les montants de retenue sans préfixe `−` et transforme uniquement le **zéro signé** en zéro. Les montants enregistrés, le calcul et le tableau des prestataires ne changent pas.
- Avant le calcul d'une nouvelle rémunération, le backend détecte une affectation historique `allocation_origin=NULL` dont la répartition enregistrée diffère du référentiel actuel. Il renvoie **409** avec l'instruction de confirmer la répartition individuelle ou de rétablir le défaut. La transaction ne crée alors aucune rémunération. Les affectations `DEFAULT` et `CUSTOM` continuent à suivre leurs règles respectives.
- L'action existante **Répartition → Rétablir la répartition par défaut** permet de marquer explicitement l'affectation `DEFAULT`. Dans l'essai fictif, une nouvelle préparation après cette action donne **0 FCFA** de part salariale, **25 000 FCFA** de charge patronale, **450 000 FCFA** de net et **475 000 FCFA** de coût employeur arithmétique. Aucun nouvel indicateur n'a été ajouté.
- Les instantanés historiques n'ont pas été recalculés. Aucune migration nouvelle n'est nécessaire.

## Qualification ciblée du parcours réel

Une instance dédiée `lca-cotisations-lca01-mysql-20261206` sous MySQL **8.4.11**, avec stockage volatil et sans montage de volume, a été initialisée par le runner existant jusqu'à la migration **168**, sans avertissement. Le runtime `lca-cotisations-lca01-node22-20261206` utilise Node.js **22.23.5** et monte le dépôt en lecture seule. Seules des données fictives ont été écrites dans la base dédiée.

Le test d'intégration `cotisations-remunerations-lca-01.mysql.test.ts` emploie les routes réellement montées par l'application : création et modification de cotisation, affectation par défaut ou personnalisée, préparation salariale, consultation des rémunérations et des composants. Il compare les valeurs du référentiel, des affectations, des rémunérations, des instantanés et des réponses API. Les sept cas testés ont un salaire de base de **400 000 FCFA**, une prime approuvée de **50 000 FCFA** et un brut de **450 000 FCFA**. L'assiette des cas proportionnels est le **salaire brut** déjà prévu par la configuration existante.

| Cas | Calcul | Prise en charge | Total | Part salariale | Part patronale | Net |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| COT-T01 | Fixe | Salarié 100 % | 25 000 | 25 000 | 0 | 425 000 |
| COT-T02 | Fixe | Employeur 100 % | 25 000 | 0 | 25 000 | 450 000 |
| COT-T03 | Fixe | Partagée 50/50 | 25 000 | 12 500 | 12 500 | 437 500 |
| COT-T04 | 10 % du brut | Salarié 100 % | 45 000 | 45 000 | 0 | 405 000 |
| COT-T05 | 10 % du brut | Employeur 100 % | 45 000 | 0 | 45 000 | 450 000 |
| COT-T06 | 10 % du brut | Partagée 50/50 | 45 000 | 22 500 | 22 500 | 427 500 |
| COT-T07 | Fixe | Partagée 40/60 | 25 000 | 10 000 | 15 000 | 440 000 |

Tous les montants sont en FCFA et ont été vérifiés dans la base et par l'API. Une modification du référentiel a été suivie d'une nouvelle préparation `DEFAULT` : **0 / 25 000 / 450 000** ; l'ancien instantané reste **25 000 / 0**. Une affectation explicitement `CUSTOM` reste **25 000 / 0 / 425 000** après modification du référentiel. Une affectation fictive à origine historique inconnue et contradictoire reçoit **409**, sans rémunération persistée, puis donne **0 / 25 000 / 450 000** après retour explicite au défaut.

## Fichiers et contrôles

Fichiers modifiés pour cette mission :

- `frontend/src/modules/hr/RemunerationTables.tsx` ;
- `frontend/test/remuneration-tables-lca-01.test.tsx` ;
- `backend-node/src/modules/hr/hr-contribution-calculation.ts` ;
- `backend-node/src/modules/hr/hr-remuneration.routes.ts` ;
- `backend-node/test/ciblee-erp-lca-01-contributions.test.ts` ;
- `backend-node/test/cotisations-remunerations-lca-01.mysql.test.ts` ;
- ce rapport.

Les modifications non commitées de la mission précédente de présentation des rémunérations ont été préservées.

Contrôles sous Node.js 22 : **3 tests unitaires cotisations réussis**, **1 test d'intégration MySQL du parcours réel réussi** (sept combinaisons et les scénarios de défaut, personnalisation et historique), **3 tests frontend ciblés réussis**, TypeScript backend et frontend réussis, build frontend réussi. Le build a utilisé le chargement de configuration Vite `runner` et un répertoire de sortie temporaire, car le dépôt était monté en lecture seule dans le conteneur. `git diff --check` : réussi. Aucune recette au navigateur, aucun commit, push ou déploiement.

## Réserve et verdict

Pour l'affectation réelle de `JM_RH01`, l'origine `NULL` est indéterminée. La nouvelle protection empêche une autre retenue silencieuse, mais le résultat patronal attendu sur **cette affectation historique** exige un choix explicite du responsable : conserver une personnalisation salariale ou utiliser **Rétablir la répartition par défaut**. Les rémunérations déjà préparées restent intactes. Le code n'a pas été déployé, conformément à la mission. Les deux ressources Docker dédiées aux essais restent présentes, sans suppression ni arrêt.

**Verdict : RH-REC-49 et RH-REC-50 terminées ; RH-REC-51 qualifiée sur les nouvelles affectations et sécurisée pour les affectations historiques ambiguës, avec résolution explicite du cas réel encore nécessaire. La condition de clôture 3/3 n'est pas atteinte.**
