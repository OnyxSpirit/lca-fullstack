# CORRECTIF-FINAL-TRESORERIE-LCA-01 — rapport final unique

Date : 8 décembre 2026. Périmètre : 22 exigences, PTR-01 à DAT-05, et deux contrôles complémentaires ENV-01 et RBAC-01. Qualification technique automatisée uniquement ; aucune recette fonctionnelle ou visuelle manuelle, aucun commit, push ou déploiement.

## 1. Bilan exécutif et causes

La cause commune des erreurs de chargement était l'absence de montage de `treasuryRouter` et `operationalFinanceRouter` sous `/api` dans `backend-node/src/app.ts`, alors que les routes et services existaient. Les appels comptes, catégories, flux, journal et couverture aboutissaient donc à 404. Les liaisons comptables et transferts qui consomment la liste des comptes étaient touchés indirectement. Les routes sont désormais montées après l'authentification et le contrôle d'agence existants ; les permissions propres à chaque route restent actives.

Un second défaut concernait le sélecteur de modification des liaisons : le compte déjà associé pouvait être absent de la liste asynchrone ou inactive, laissant une sélection vide ou trompeuse. L'option courante est conservée et le formulaire est remonté à chaque liaison. Pour les flux centraux, le filtrage AGENCY omettait les comptes centraux de la concession (`agency_id IS NULL`) alors que les validations de concession et d'éligibilité les admettaient. La lecture et la sauvegarde sont alignées sur ces validations. Les caisses opérationnelles SAV/Magasin restent exclues des destinations de flux centraux.

Le journal et les activités du tableau de bord lisent tous deux `treasury_movements`, mais avec des filtres légitimement différents : journal de l'agence, tous les mouvements autorisés et filtres facultatifs ; activités filtrées par période, origine et agence autorisée. Une même période et une même agence ont renvoyé les six mêmes mouvements datés de la fixture MySQL étendue. Aucun mouvement n'a été créé pour remplir le journal.

## 2. Corrections réalisées

- Routes trésorerie et caisses montées dans Express, sans changement de RBAC ni de contrat API.
- Comptes centraux de la concession rendus disponibles dans la configuration des flux sous scope AGENCY ; vérifications de concession, agence, type, activité et exclusion opérationnelle conservées.
- Présélection des deux comptes de la liaison existante, y compris si la liste d'options est chargée plus tard ou si le compte historique est inactif.
- Erreurs et véritables états vides distingués pour le journal, la couverture, les budgets et les réservations ; retour à la première page quand un filtre du journal change.
- Dates des filtres du journal et du centre de pilotage saisies en `JJ/MM/AAAA`, avec transmission ISO `AAAA-MM-JJ`. Dates des graphiques présentées en français ; données de tri et de calcul inchangées.
- Axes monétaires rendus lisibles par notation compacte et largeur adaptée. Graphique circulaire conservé avec légende textuelle sous le tracé pour toutes les origines. Compteur de comptes affiché sans devise et libellé `FCFA` pour la devise technique `XAF`.
- Pagination standard des activités : 10, 20, 50 et 100 lignes ; recherche, source, période et agrégats du tableau de bord préservés.

## 3. Matrice consolidée des 22 exigences

La matrice antérieure des **88 exigences** de comptabilité générale, avec ses descriptions, restrictions et arbitrages, reste conservée sans suppression dans `docs/corrections/correctif-recette-comptabilite-generale-lca-01/rapport-final.md`. La présente continuation qualifie les 22 références propres au correctif final de trésorerie et ses deux contrôles complémentaires ; elle ne réécrit pas les 88 décisions antérieures.

« Qualifiée » signifie vérifiée techniquement par code et tests automatisés ; cela ne remplace pas la recette utilisateur.

| Référence | Résultat technique | Qualification / limite |
|---|---|---|
| PTR-01 | Qualifiée | Route comptes HTTP 200 sur MySQL isolé ; compte autorisé présent, autre agence absent ; 6 comptes conservés sur la base locale. |
| PTR-02 | Qualifiée | Route catégories HTTP 200 et catégorie existante de fixture retrouvée ; base locale actuelle : 0 catégorie, donc aucun référentiel local à reconstituer. |
| PTR-03 | Qualifiée | Flux HTTP 200, compte central éligible visible, caisses opérationnelles et autre agence exclues ; état réel lu, sans activation automatique. |
| LIA-01 | Qualifiée | Liste de comptes et plan de classe 5 accessibles ; liaison d'une caisse opérationnelle créée par API sur MySQL isolé. |
| LIA-02 | Qualifiée techniquement | Compte courant et compte comptable maintenus dans les options ; liaison modifiée par API, date ISO et association relues. Préselection visuelle à confirmer par l'utilisateur. |
| OPE-01 | Qualifiée | Journal et activités HTTP : six mouvements identiques à période/agence comparables ; tri, filtres et pagination vérifiés. Export CSV HTTP relu avec les deux références filtrées. |
| OPE-02 | Qualifiée | Cause commune résolue par la route comptes ; règles de transfert inchangées, suite de trésorerie MySQL passée. |
| OPE-03 | Qualifiée | Champs de période du journal en français ; conversion ISO validée sur dates ambiguës et fin de mois. |
| ENG-01 | Qualifiée | Couverture HTTP 200 ; scénario MySQL de budgets approuvés, réservations et concurrence passé. |
| ENG-02 | Qualifiée techniquement | Erreurs budgets/réservations explicites ; absence de données distincte d'une erreur ; zéro budget approuvé et zéro réservation sur la base locale actuelle. Périmètres et règles métier inchangés. |
| VUE-01 | Qualifiée techniquement | Filtres du centre de pilotage en `JJ/MM/AAAA`, URL/API en ISO. |
| VUE-02 | Qualifiée techniquement | Buckets jour/semaine/mois formatés à l'affichage, sans changement des valeurs ni de l'ordre. |
| VUE-03 | Qualifiée techniquement | Axes élargis et montants compacts ; aucune valeur financière recalculée. |
| VUE-04 | Qualifiée techniquement | Libellés déplacés dans une légende qui s'étend selon les catégories, y compris les faibles parts. |
| VUE-05 | Qualifiée | `accountCount` formaté comme entier ; montants restent monétaires. |
| VUE-06 | Qualifiée | `FCFA` affiché pour `XAF` dans le centre de pilotage ; code technique et calculs conservés. |
| VUE-07 | Qualifiée | Pagination standard 10/20/50/100 ; `pageSize` transmis à l'API et inclus dans la clé de cache. |
| DAT-01 | Qualifiée techniquement | Inventaire AST actualisé : 90 dates natives, 11 dates/heures natives et 7 champs produits par helpers, soit 108 champs à reprendre ; 108 adaptés, aucun champ natif de date ou date/heure restant dans les modules. Les valeurs API restent ISO. La recette visuelle reste à l’utilisateur. |
| DAT-02 | Qualifiée pour ce lot | Aucun format backend, schéma, stockage, fuseau, contrat ou migration modifié pour la présentation ; filtres restent ISO. |
| DAT-03 | Qualifiée dans l’historique disponible | Revue ciblée des commits de francisation, différences non commitées, contrats API, sérialisation, SQL et calculs sectoriels ; aucune régression technique liée à la présentation française démontrée. La reconstitution intégrale de chaque état ancien reste impossible. |
| DAT-04 | Sans correctif requis sur les anomalies établies | Aucune régression backend avérée liée à la francisation dans les changements inspectés. Aucun retour arrière ni modification de données. |
| DAT-05 | Qualifiée techniquement | Tests DOM de saisie et formulaire, HTTP authentifié et MySQL isolé : 08/12, 23/12, 31/12, 01/01, 29/02/2028 et rejet du 29/02/2027 ; vide facultatif, bornes, heure locale, filtre, tri, persistance et restitution. Échéances contractuelles et amortissements couverts par suites dédiées. |

## 4. Qualification automatisée et intégrité des données

- Environnement de référence confirmé dans `frontend/package.json` et `backend-node/package.json` : Node.js 22. Exécutable isolé utilisé : **v22.23.5** ; dépendances et fichiers de verrouillage inchangés.
- TypeScript/lint frontend et backend : réussite sous Node 22. Build frontend : réussite dans `.artifacts/treasury-continuation-node22-20261208`. `git diff --check` : réussite.
- Suites de non-régression de la mission précédente rejouées : **7/7 backend** (`lot1-financial-dashboard`, `treasury-flow-administration`, `treasury-functional-corrections`, `treasury-route-registration`, `delivery-local-datetime`, `fin07-bank-reconciliation`, `lot6-bank-reconciliation`) et **5/5 frontend** (`accounting-treasury-global-corrections`, `business-timezone-formatting`, `crm-business-timezone`, `french-date-input-treasury`, nouveau test DOM `french-native-date-field`). Aucun test ignoré dans ces exécutions.
- MySQL **8.4** isolé `lca-accounting-qual-20261207`, port local 127.0.0.1 : **3/3 suites réussies** (`fin03-treasury-coverage-mysql`, `treasury-correction-lca-01-mysql`, `treasury-final-read-mysql`), sans test ignoré. Fixtures fictives uniquement ; niveau migration 173, sans nouveau fichier de migration.
- Tests sectoriels de dates supplémentaires : activité/fuseau, périodes comptables, formulaire fiscal, livraison, garanties, contrats prestataires, reporting, rapprochement bancaire, rémunérations, calcul d'échéance de contrat salarié et plan d'amortissement. Les tests de mécanismes de dates exécutés dans ces suites passent. Deux anciens tests de contrat salarié côté frontend et un côté backend échouent sur des assertions textuelles déjà fausses dans `HEAD` (`type inactif`, `Nouveau contrat`, `Le code d’un type utilisé est immuable`) ; les fonctionnalités correspondantes n'ont pas été modifiées par cette continuation. Ces trois échecs ne sont pas assimilés à des réussites.
- Base locale principale : avant correction, 6 comptes et 18 mouvements ; lecture finale de la mission initiale, 6 comptes et 18 mouvements, 0 catégorie, 1 configuration de flux prête et activée, 5 mappings, 6 moyens de paiement actifs. Solde net lu : **10 397 294,50 XAF**. Aucun test ni script de cette continuation n'a écrit dans cette base. Un instantané chiffré du solde avant intervention n'étant pas disponible, son égalité arithmétique avant/après n'est pas affirmée sur cette seule mesure.
- Rapprochement bancaire : suites ciblées passées ; aucun fichier de son implémentation modifié. Aucune manipulation de relevé ou de donnée bancaire réelle.

### Contrôles complémentaires

| Référence | Résultat | Preuve |
|---|---|---|
| ENV-01 | Qualifiée pour ce lot | Node v22.23.5 ; TypeScript/lint des deux applications, build, 3 suites MySQL, 7 suites backend et 5 suites frontend de la mission réussis. Échecs sectoriels préexistants consignés ci-dessus. |
| RBAC-01 | Qualifiée | Fixture MySQL HTTP avec agences A et B d'une même concession, agence d'une autre concession, profils AGENCY, OWN et sans permission : compte central historique (`agency_id IS NULL`) visible et utilisable seulement dans sa concession ; compte d'agence sœur et compte central étranger exclus ; écritures non autorisées refusées (403 ou conflit 409). Caisse SAV opérationnelle exclue des flux centraux. |

## 5. Dates : inventaire, contrats et revue historique

L'inventaire AST du frontend, avant conversion, a relevé **90** `<input type="date">` dans **41** fichiers, **11** `<input type="datetime-local">` dans **5** fichiers, **5** `<Field type="date">` et **2** `<Input type="datetime-local">` rendus par des helpers : **108 champs distincts**. Le chiffre précédent de 72 provenait d'un comptage de lignes et sous-estimait les champs. Les **108** champs ont été adaptés ; le nouvel inventaire AST ne trouve aucun input natif date/date-heure dans les modules, et les deux helpers rendent `FrenchNativeDateField`. Les quatre filtres de trésorerie déjà francisés ont été raccordés au même adaptateur pour conserver un sélecteur calendrier. Aucun champ connu ne reste non conforme dans cet inventaire.

Modules touchés : activité, authentification, facturation, CRM, livraison, documents/GED, RH, pièces, proformas, reporting, SAV, paramétrage, showroom, trésorerie/comptabilité, utilisateurs, véhicules et atelier. Les dates de tableaux, historiques, modales et fiches ciblées utilisent `formatDate`, `formatDateTime` ou `formatBusinessLocalDateTime`. L'adaptateur réutilise le parseur `frenchDateToIso` de `FrenchDateInput` ; il conserve le calendrier natif, `name`, `required`, `min`, `max`, lecture seule, désactivation et classes de dimension. La saisie visible est `JJ/MM/AAAA` ou `JJ/MM/AAAA à HH:mm`, tandis que l'événement applicatif et `FormData` contiennent `AAAA-MM-JJ` ou `AAAA-MM-JJTHH:mm`. Le test DOM vérifie notamment ces valeurs et les bornes.

Le test HTTP/MySQL étendu stocke et relit sans décalage `2024-02-29`, `2026-12-08`, `2026-12-23`, `2026-12-31`, `2027-01-01` et `2028-02-29`; le journal et les activités renvoient six lignes dans le même ordre chronologique. Le 29/02/2027 est refusé dans l'adaptateur avant notification à l'application. L'horodatage technique `2026-12-08 13:45:00` est préservé ; les tests de fuseau métier, date/heure de livraison, échéances contractuelles, périodes et amortissements passent. Les valeurs facultatives vides et les limites min/max sont testées au niveau DOM.

La revue rétrospective ciblée a comparé les changements non committés et les commits de francisation pertinents, dont `5c9b782`, `9e50419`, `0b90f5e` et `ad261d1`, aux services, validations API, requêtes SQL et tests de dates disponibles. Les mises en forme `fr-FR`/`fr-CG` repérées côté backend concernent des documents, CSV, notifications ou montants ; le parseur de relevés bancaires convertit explicitement les dates importées vers ISO. `DATE_FORMAT(...,'%Y-%m-%d')` et la comparaison `sv-SE` de clôture utilisent des dates ISO chronologiques. Aucun changement de format de stockage, de contrat API, de fuseau ou de calcul introduit pour l'affichage français n'a été démontré ; aucun code backend n'a été modifié au titre de DAT-03. Les états antérieurs de tous les services ne sont pas entièrement reconstituables à partir de l'historique disponible : une absence universelle de régression historique ne peut être certifiée.

## 6. Fichiers, migrations et réserves

Fichiers de production de la mission initiale : `backend-node/src/app.ts`, `backend-node/src/modules/treasury/treasury-flow.service.ts`, `frontend/src/api/financialDashboardHooks.ts`, `frontend/src/components/common/FrenchDateInput.tsx` et les vues de trésorerie/comptabilité déjà recensées dans la matrice. Continuation : `frontend/src/components/common/FrenchNativeDateField.tsx` et les vues des modules cités en section 5 ; aucune fonctionnalité financière déjà qualifiée n'a été réimplémentée. Tests ajoutés ou adaptés : `backend-node/test/treasury-route-registration.test.ts`, `backend-node/test/treasury-final-read-mysql.integration.test.ts`, `backend-node/test/treasury-correction-lca-01-mysql.integration.test.ts`, `frontend/test/french-date-input-treasury.test.ts`, `frontend/test/french-native-date-field.behavior.test.ts`, `frontend/test/accounting-fiscal-form.behavior.test.tsx`. Les fichiers modifiés exacts sont inventoriables par `git status --short` dans le répertoire de travail préservé.

Fichiers modifiés ou ajoutés dans le répertoire de travail (production et tests, hors présent rapport) :

- `backend-node/src/app.ts`
- `backend-node/src/modules/treasury/treasury-flow.service.ts`
- `backend-node/test/treasury-correction-lca-01-mysql.integration.test.ts`
- `frontend/src/api/financialDashboardHooks.ts`
- `frontend/src/modules/activity/ActivityPage.tsx`
- `frontend/src/modules/auth/TrustedDevicesPanel.tsx`
- `frontend/src/modules/auth/TwoFactorSettings.tsx`
- `frontend/src/modules/billing/BillingPage.tsx`
- `frontend/src/modules/billing/InvoicePaymentComponents.tsx`
- `frontend/src/modules/billing/NewInvoiceModal.tsx`
- `frontend/src/modules/crm/CrmPage.tsx`
- `frontend/src/modules/crm/QuotationModal.tsx`
- `frontend/src/modules/deliveries/DeliveriesPage.tsx`
- `frontend/src/modules/deliveries/DeliveryFinancialAuthorizationPanel.tsx`
- `frontend/src/modules/deliveries/NewDeliveryModal.tsx`
- `frontend/src/modules/documents/DocumentsGedPage.tsx`
- `frontend/src/modules/hr/BudgetExpenseDisbursement.tsx`
- `frontend/src/modules/hr/ContributionsManager.tsx`
- `frontend/src/modules/hr/EmployeeBonusesSection.tsx`
- `frontend/src/modules/hr/EmployeeContractsSection.tsx`
- `frontend/src/modules/hr/EmployeeLeavesSection.tsx`
- `frontend/src/modules/hr/EmployeeRecordModal.tsx`
- `frontend/src/modules/hr/FiscalAdministration.tsx`
- `frontend/src/modules/hr/HrAdministrationPage.tsx`
- `frontend/src/modules/hr/InternalStockValuation.tsx`
- `frontend/src/modules/hr/LeavesAdministration.tsx`
- `frontend/src/modules/hr/ProviderContractsSection.tsx`
- `frontend/src/modules/hr/ProviderFinanceAdministration.tsx`
- `frontend/src/modules/hr/ProviderRemunerationsAdministration.tsx`
- `frontend/src/modules/hr/RemunerationTables.tsx`
- `frontend/src/modules/hr/RemunerationsAdministration.tsx`
- `frontend/src/modules/parts/PartsInventoryPanel.tsx`
- `frontend/src/modules/parts/SparePartDetailPage.tsx`
- `frontend/src/modules/parts/SupplierInvoicesPanel.tsx`
- `frontend/src/modules/proformas/ProformasPage.tsx`
- `frontend/src/modules/reports/FinancialReportPanel.tsx`
- `frontend/src/modules/reports/ReportsPage.tsx`
- `frontend/src/modules/service/DiagnosticsPanel.tsx`
- `frontend/src/modules/service/NewRepairOrderModal.tsx`
- `frontend/src/modules/service/RepairOrderDetailPage.tsx`
- `frontend/src/modules/service/SavBusinessSections.tsx`
- `frontend/src/modules/service/SavInternalInvoicesPanel.tsx`
- `frontend/src/modules/settings/DocumentMarksSettings.tsx`
- `frontend/src/modules/showroom/ShowroomPage.tsx`
- `frontend/src/modules/treasury/AccountingAdvancedPanels.tsx`
- `frontend/src/modules/treasury/AccountingAnalysisPanel.tsx`
- `frontend/src/modules/treasury/AccountingAutomationPanels.tsx`
- `frontend/src/modules/treasury/AccountingEntriesPanel.tsx`
- `frontend/src/modules/treasury/AccountingPage.tsx`
- `frontend/src/modules/treasury/AccountingReferenceManagement.tsx`
- `frontend/src/modules/treasury/AcquisitionAccountingActions.tsx`
- `frontend/src/modules/treasury/BankStatementPreview.tsx`
- `frontend/src/modules/treasury/FinancialDashboardPage.tsx`
- `frontend/src/modules/treasury/TreasuryPage.tsx`
- `frontend/src/modules/users/UsersManagementPage.tsx`
- `frontend/src/modules/vehicles/CommercialCatalogPage.tsx`
- `frontend/src/modules/vehicles/NewVehicleModal.tsx`
- `frontend/src/modules/workshop/WorkshopPlanningPage.tsx`
- `frontend/test/accounting-fiscal-form.behavior.test.tsx`
- `backend-node/test/treasury-final-read-mysql.integration.test.ts`
- `backend-node/test/treasury-route-registration.test.ts`
- `frontend/src/components/common/FrenchDateInput.tsx`
- `frontend/src/components/common/FrenchNativeDateField.tsx`
- `frontend/test/french-date-input-treasury.test.ts`
- `frontend/test/french-native-date-field.behavior.test.ts`

Aucune migration créée ou modifiée ; aucune donnée historique modifiée. Les tests à écritures ont utilisé uniquement MySQL isolé. Aucun conteneur existant n'a été arrêté, redémarré, recréé ou supprimé. Aucun commit, push ou déploiement ; aucune recette fonctionnelle ou visuelle manuelle.

**Réserves réelles :** la validation visuelle et fonctionnelle des champs et du calendrier appartient à l'utilisateur ; les trois anciens tests de contrat salarié cités en section 4 restent en échec pour des chaînes déjà absentes de `HEAD` et relèvent d'une maintenance distincte. La revue historique ne prouve pas l'état de chaque circuit ancien non reconstructible. Le backend en cours d'exécution n'a pas été redémarré ni déployé ; les nouvelles routes sont démontrées par code et tests isolés jusqu'à leur mise en service autorisée.

**Verdict technique : correctifs de trésorerie qualifiés, francisation des champs de date inventoriés terminée, intégrité des circuits techniques examinés sans régression démontrée, compatibilité Node.js 22 et cloisonnement financier validés pour ce lot. Prêt pour la validation fonctionnelle utilisateur, sous les limites historiques et de tests préexistants ci-dessus.**
