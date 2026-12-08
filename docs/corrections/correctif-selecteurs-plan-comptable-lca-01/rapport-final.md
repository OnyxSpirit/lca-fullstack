# Rapport final — CORRECTIF-SELECTEURS-PLAN-COMPTABLE-LCA-01

Date : 8 décembre 2026. Qualification technique automatisée uniquement, sous Node.js 22 et MySQL 8.4. Aucune recette fonctionnelle ou visuelle manuelle n'a été effectuée.

## Matrice finale

| Exigence | Description | Qualification |
|---|---|---|
| CPT-SEL-01 | Accessibilité de tous les comptes comptables éligibles | **Qualifiée techniquement** : recherche serveur, navigation sans plafond global, conservation de la sélection hors page ; essais sur 148 et 1 048 comptes fictifs. |
| CPT-IMP-02 | Gestion correcte du caractère imputable | **Qualifiée techniquement** : nature explicite à la création et à la modification, contrôles des dépendances et des nouvelles imputations, traçabilité maintenue. |

## Causes démontrées

1. L'endpoint `GET /accounting/accounts` paginait correctement les résultats, avec `pageSize` plafonné à 100. Plusieurs formulaires demandaient seulement `pageSize=100` puis traitaient cette première page comme la liste complète. La recherche SQL par numéro ou intitulé portait déjà sur toute la table, mais les sélecteurs concernés ne l'exploitaient pas correctement et ne naviguaient pas entre les pages. L'absence de certains comptes n'était donc pas, à elle seule, une preuve d'inéligibilité. Les comptes inactifs et, pour les imputations, non imputables doivent effectivement rester exclus des nouvelles sélections.
2. Le modèle possédait déjà `accounting_accounts.is_postable` et le plan l'affichait. La création de subdivision insérait toutefois systématiquement `TRUE`, et la modification ne proposait que l'intitulé et l'état. Les écritures, liaisons et immobilisations contrôlaient déjà l'imputabilité lors de leur création ; la création et la réactivation des schémas ne vérifiaient pas tous leurs comptes fixes. La hiérarchie existante dépend du préfixe numérique et de l'état du parent, sans imposer que celui-ci soit imputable.

## Corrections réalisées

- Un sélecteur comptable commun recherche côté serveur par numéro ou intitulé, parcourt les pages de 100 résultats et affiche le total. Une requête par identifiant restitue le compte sélectionné même s'il est hors page, inactif ou devenu non imputable ; son état historique est indiqué. L'endpoint de détail reprend la permission `accounting.chart.view`. Le filtre `postable=true` est disponible pour les nouvelles imputations. La pagination des tableaux reste à 10, 20, 50 ou 100 lignes.
- Les formulaires de création et de modification distinguent explicitement « Compte imputable » et « Compte de regroupement ». La valeur choisie est enregistrée dans `is_postable` et auditée. L'API de création conserve `TRUE` par défaut pour les clients historiques qui n'envoient pas encore ce champ. Les classes de référence restent protégées.
- Le passage d'imputable à non imputable est refusé, avec motif français, si le compte figure dans une écriture, un schéma actif, une liaison active ou une immobilisation. Les comptes fixes des schémas sont vérifiés à la création et à la réactivation. Les lectures de comptes qui précèdent la création d'écritures, de liaisons et d'immobilisations sont verrouillées pendant la transaction, afin de sérialiser ces opérations avec un changement d'imputabilité.
- Aucune règle nouvelle n'interdit les subdivisions sous un compte imputable ou un compte de regroupement. Un compte de regroupement actif peut servir de parent selon les règles de préfixe déjà en place.

## Sélecteurs examinés

| Section | Constat et action |
|---|---|
| Plan comptable, compte parent | Première page de 100 seulement ; remplacée par le sélecteur paginé. Tous les parents actifs restent admissibles, y compris les regroupements. |
| Schémas, comptes fixes débit et crédit | Première page de 100 seulement ; sélecteur paginé limité aux comptes actifs et imputables. La source « liaison de trésorerie » conserve sa logique propre. |
| Liaisons comptables, création et modification | Première page de 100 seulement ; sélecteur paginé limité aux comptes actifs, imputables et de classe 5. La modification conserve le compte historique hors page. |
| Écritures manuelles | Première page de 100 seulement ; sélecteur paginé limité aux comptes actifs et imputables. La valeur d'un brouillon existant reste identifiable. |
| Acquisitions et immobilisations | Recherche présente mais résultat plafonné à une page de 100 ; même sélecteur paginé, avec classes 2 ou 6 selon la fonction du compte. |
| Grand livre et balances | Aucun sélecteur de compte dans les panneaux existants : filtres par dates seulement. Aucune modification. |
| Contrôles et clôtures | Aucun sélecteur de compte concerné. Aucune modification. |

## Qualification automatisée

La base `lca_selector_qualification` est une **copie distincte** de la base de qualification du conteneur MySQL 8.4 `lca-accounting-qual-20261207`, identifié par ses labels `environment=isolated` et `purpose=correctif-recette-comptabilite-generale-lca-01`, son volume dédié, son réseau `bridge` et son port local `127.0.0.1:32769`. Les créations et brouillons des tests sont fictifs et limités à cette copie. La base source de qualification comptait 30 comptes avant la copie et en comptait toujours 30 après les essais. Aucune base LCA réelle ou persistante hors de cette instance isolée n'a reçu d'écriture.

| Référence | Résultat technique automatisé |
|---|---|
| T-SEL-01 | **Réussi** — 148 comptes fictifs accessibles en deux pages (100 + 48). |
| T-SEL-02 | **Réussi** — le compte fictif n° 147 est trouvé au-delà des 100 premiers. |
| T-SEL-03 | **Réussi** — recherche SQL par numéro ; réponse HTTP également vérifiée. |
| T-SEL-04 | **Réussi** — recherche SQL par intitulé. |
| T-SEL-05 | **Réussi** — 1 048 comptes fictifs accessibles, dont 48 sur la page 11 ; test frontend sur 1 050 comptes simulés. |
| T-SEL-06 | **Réussi** — subdivision créée sous un parent fictif situé au-delà de la première page. |
| T-SEL-07 | **Réussi** — schéma enregistré avec un compte imputable éloigné. |
| T-SEL-08 | **Réussi** — détail par identifiant et test frontend de la sélection conservée après changement de recherche et de page ; liaison de modification raccordée à ce mécanisme. |
| T-SEL-09 | **Réussi** — compte non imputable exclu du filtre d'imputation ; compte désactivé absent des nouvelles sélections mais consultable par identifiant. |
| T-SEL-10 | **Réussi** — requête de tableau en page de 20, tailles standard `10/20/50/100` inchangées et tests frontend de pagination existants réussis. |
| T-IMP-01 | **Réussi** — création d'un regroupement, `is_postable=0` relu en MySQL. |
| T-IMP-02 | **Réussi** — création d'un compte imputable, `is_postable=1` relu en MySQL. |
| T-IMP-03 | **Réussi** — relecture indépendante par l'endpoint de détail après création. |
| T-IMP-04 | **Réussi** — changement autorisé vers non imputable enregistré et relu. |
| T-IMP-05 | **Réussi** — refus explicite pour écriture, schéma actif et liaison active ; réactivation refusée si un compte fixe est devenu non imputable. |
| T-IMP-06 | **Réussi** — subdivision créée sous un regroupement actif. |
| T-IMP-07 | **Réussi** — filtre frontend des comptes imputables ; refus backend d'un brouillon et d'un schéma utilisant un regroupement. |
| T-IMP-08 | **Réussi** — brouillon fictif équilibré créé avec des comptes admissibles. |
| T-IMP-09 | **Réussi** — changement d'imputabilité d'une classe de référence refusé. |
| T-IMP-10 | **Réussi** — comptes inactifs toujours accessibles par identifiant, lignes comptables conservées et journal d'audit de création/modification vérifié. |

Contrôles exécutés : test frontend du sélecteur **1/1 réussi** ; intégration MySQL ciblée **10/10 sous-tests réussis** ; API HTTP réelle et RBAC **1/1 réussi** (200 autorisé, 401 sans session, 403 sans droit) ; tests frontend comptables et pagination existants **3/3 réussis** ; test backend LOT2 existant **1/1 réussi**. Vérifications TypeScript frontend et backend : **réussies**. Build Vite frontend : **réussi** dans `/tmp/lca-selector-plan-build-final-20261208`. `git diff --check` : **réussi**. Les permissions, scopes `OWN`/`AGENCY`, restrictions d'agence, formats de date et autres modules n'ont pas été modifiés par cette mission.

## Fichiers et périmètre

| Fichiers | Justification |
|---|---|
| `backend-node/src/modules/accounting/accounting.service.ts`, `accounting.routes.ts` | Recherche des seuls comptes imputables à la demande, détail par identifiant, création/modification du caractère imputable et protections des dépendances. |
| `backend-node/src/modules/accounting/accounting-integration.service.ts` | Vérification des comptes fixes à la création et à la réactivation des schémas. |
| `backend-node/src/modules/accounting/accounting-entry.service.ts`, `accounting-acquisition.service.ts` | Verrouillage des comptes déjà contrôlés lors des nouvelles imputations directement concernées. |
| `frontend/src/api/accountingHooks.ts`, `frontend/src/modules/treasury/AccountingAccountSelect.tsx` | Requête de détail et sélecteur partagé avec recherche serveur, pages et valeur historique. |
| `frontend/src/modules/treasury/AccountingPage.tsx`, `AccountingReferenceManagement.tsx` | Compte parent, liaisons et formulaires de nature du compte. |
| `frontend/src/modules/treasury/AccountingAutomationPanels.tsx`, `AccountingEntriesPanel.tsx`, `AcquisitionAccountingActions.tsx` | Sélecteurs d'imputation effectivement limités à la première page. |
| `backend-node/test/correctif-selecteurs-plan-comptable-lca-01-*.integration.test.ts`, `frontend/test/correctif-selecteurs-plan-comptable-lca-01.behavior.test.tsx` | Qualifications ciblées reproductibles. |

Aucune migration n'est nécessaire : la colonne `is_postable` et les relations existent déjà. Aucune subdivision Work n'a été supprimée, renommée, reclassée, désactivée ou modifiée en masse. Aucun code, intitulé, lien hiérarchique, exercice, journal, schéma ou écriture comptable réel n'a été configuré ou réécrit. Le diff est limité aux sélecteurs, à l'imputabilité, à leurs tests et à ce rapport.

## Réserve préexistante

Le test statique existant `backend-node/test/lot4-accounting-automation.test.ts` donne **3/4 assertions réussies** : une expression régulière attend une ancienne liste de types Treasury, alors que la liste plus complète figure déjà dans `HEAD` avant cette mission. Le service concerné n'a été modifié ici que pour vérifier les comptes des schémas. Ce décalage de test, sans lien avec les deux corrections, n'a pas été retouché. Le premier essai du build a également rencontré un ancien répertoire d'artefacts non accessible en écriture ; le build final dans un répertoire temporaire neuf est réussi.

Aucun commit, push, déploiement, redémarrage ou nettoyage Docker n'a été effectué. La validation fonctionnelle et visuelle appartient au responsable du projet ; la qualification comptable individuelle des 139 subdivisions appartient à Work sous contrôle métier.

**CORRECTIF-SELECTEURS-PLAN-COMPTABLE-LCA-01 — 2/2 EXIGENCES TECHNIQUEMENT QUALIFIÉES — PRÊT POUR VALIDATION UTILISATEUR ET REPRISE DU PARAMÉTRAGE COMPTABLE PAR WORK.**
