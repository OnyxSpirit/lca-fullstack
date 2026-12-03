# AUDIT-WORKFLOW-DIAGNOSTIC-SAV-LCA-01

Audit statique du dépôt au 3 décembre 2026. Les conclusions décrivent le code présent, y compris les modifications locales non commitées du correctif SAV–RH précédent. Aucune interface, base ou API métier n'a été manipulée pour cet audit. Les références ci-dessous sont relatives à la racine du dépôt.

## 1. Synthèse exécutive

Le diagnostic autonome existe dans `service_diagnostics`, sans OR à sa création. Sa réception est enregistrée par le formulaire « Nouveau diagnostic » ; les étapes opérationnelles D02, D03, D04 et D05 sont traitées dans **une même modale** de `DiagnosticsPanel`. L'acceptation du devis émis crée l'OR dans une transaction et conduit vers la page dédiée `RepairOrderDetailPage`. Le refus conserve le devis et ne crée pas d'OR. La facture du diagnostic payant réalisé est une facture autonome, distincte du devis de réparation.

L'interface affiche en permanence au sommet de la modale les montants `subtotal`, `tax_total` et `total` du **chiffrage des réparations**. La tarification propre au diagnostic utilise `diagnostic_fee_ht`, `diagnostic_fee_tax` et `diagnostic_fee_total` ; elle apparaît dans D02 **après l'acceptation tarifaire**. Un zéro dans le bandeau supérieur avant l'ajout de lignes de réparation est donc explicable par le code. Il reste à confirmer sur l'interface réelle quel emplacement précis le responsable a observé et si le récapitulatif D02 s'actualise dans son environnement.

Écarts significatifs : la fiche D03 ne propose qu'un dialogue de conclusion, alors que l'API et MySQL prévoient contrôles, anomalies, résultats et recommandations ; le PDF du devis dispose d'une route mais aucun bouton explicite de consultation dans `DiagnosticsPanel` ; le tableau de chiffrage et ses totaux sont montrés dès D02, avant l'étape D04. Aucun correctif n'a été appliqué.

## 2. Historique des décisions fonctionnelles

| Source | Décision ou constat documenté |
|---|---|
| `docs/audits/sav-ordres-reparation-magasin-pieces/AUDIT-SAV-ORDRES-REPARATION.md` | Ancien OR monolithique : réception, diagnostic, chiffrage, décision, intervention, qualité, facture, restitution. |
| `docs/evolutions/evolution-lca-sav-02/05-workflow-metier-sav.md` | Séparation D01 réception, D02 affectation, D03 diagnostic, D04 chiffrage, D05 décision ; OR01 préparation, OR02 travaux, OR03 rapprochement, OR04 qualité, OR05 finalisation ; une carte active et préconditions serveur. |
| `docs/evolutions/evolution-lca-sav-02/07-rapport-reception-vehicule.md` et `11-rapport-creation-automatique-or.md` | Réception sans OR ; OR unique créé à l'acceptation du devis. |
| `docs/evolutions/evolution-lca-sav-magasin-03/02-audit-initial-existant.md`, `05-regles-metier-diagnostics.md`, `06-rapport-tarification-diagnostics.md` | Gratuité/paiement explicites en D02, facture autonome après réalisation, paiement non exigé avant diagnostic, déduction commerciale distincte. |
| `docs/evolutions/evolution-lca-sav-magasin-03/10-rapport-devis-sav.md` | Lignes main-d'œuvre et pièces, validation D04, émission D05, catalogue sans réservation avant acceptation. |
| Migrations `135_evolution_lca_02_foundation.sql`, `139_sav_sequential_workflow.sql`, `140_sav_diagnostic_pricing_and_parts_quotes.sql`, `141_sav_diagnostic_deduction_quote_snapshot.sql` | Structures persistées et transitions historiques. |

Les documents retrouvés prescrivent une **carte active**, mais ne prescrivent pas explicitement une page Diagnostic dédiée, une modale unique, ni la position permanente du bandeau financier. La raison historique du choix de cette modale n'est pas documentée dans les sources consultées. Les rapports antérieurs de qualification décrivent le comportement à leur date ; le présent audit s'appuie sur le code actuel pour dire ce qui est accessible maintenant.

## 3. Architecture technique actuelle

`ServiceDashboardPage.tsx:45-84` organise trois vues distinctes « Diagnostics SAV », « Devis SAV » et « Ordres de réparation ». Les deux premières instancient `DiagnosticsPanel.tsx:64` avec `mode='diagnostics'` ou `mode='quotes'`. La création passe par `NewRepairOrderModal.tsx`, dont le nom historique masque sa fonction actuelle : elle appelle `POST /service-diagnostics` via `useCreateRepairOrder` (`frontend/src/api/erpHooks.ts:848-850`). Les actions de la fiche sont dans `backend-node/src/modules/workshop/workshop.routes.ts:584-682`. Les entités principales sont `service_diagnostics`, `service_diagnostic_technicians`, `service_diagnostic_items`, `service_workflow_history`, puis `repair_orders`, `repair_order_technicians`, `repair_order_estimate_items`, `repair_approvals` et `invoices`. L'ancienne table `diagnostics` liée à l'OR coexiste pour le parcours historique et reçoit une copie à l'acceptation.

## 4. Création du diagnostic

Le bouton `Nouveau diagnostic` est affiché avec `service.diagnostic.create` (`ServiceDashboardPage.tsx:60-67`). Il ouvre `NewRepairOrderModal.tsx:68-75`.

| Zone | Champs et obligation | Comportement actuel |
|---|---|---|
| Parcours | Véhicule interne ou extérieur | Choix explicite ; changement de parcours réinitialise client et véhicule. |
| Client interne | Recherche et sélection d'un client existant, obligatoire | Liste filtrée par accès ; aucun nouveau client dans ce parcours. |
| Client extérieur | Type particulier/professionnel ; prénom+nom ou raison sociale, téléphone obligatoires ; e-mail facultatif | Correspondances proposées ; réutilisation ou nouvelle fiche après confirmation ; création soumise à `customers.create`. |
| Véhicule interne | Véhicule concession associé au client, obligatoire | VIN valide à 17 caractères exigé par le formulaire et l'API ; origine historique inconnue écartée. |
| Véhicule extérieur | Marque, modèle, immatriculation et VIN obligatoires ; version facultative ; qualité de l'interlocuteur | Recherche, réutilisation ou création/association ; permissions véhicule dédiées. |
| Réception | Conseiller SAV éligible, kilométrage entier ≥ 0, motif/symptômes obligatoires | Conseiller sélectionnable avec `service.order.assign_advisor`, sinon présenté en lecture ; kilométrage validé côté client et serveur. |
| Compléments | Fin promise, observations de réception éventuelles | Le formulaire visible ne présente pas de champ autonome d'observations malgré son état `diagnosticNotes` ; voir constat ci-dessous. |

`NewRepairOrderModal.tsx:25,65-74` envoie `customerId`, `vehicleId`, `mileage`, `advisorId`, `complaint`, `receptionObservations`, `promisedCompletionAt`, `expectedVehicleOrigin`, `requestKey`. Le code visible ne rend aucun contrôle pour modifier `form.diagnosticNotes` : `receptionObservations` est donc envoyé vide depuis cette modale. `promisedCompletionAt` et `expectedVehicleOrigin` sont envoyés mais ne figurent pas dans l'`INSERT` du diagnostic (`workshop.routes.ts:665-679`) ; il ne faut pas les présenter comme persistés dans `service_diagnostics`. Le serveur vérifie le lien client/véhicule dans l'agence, VIN, immatriculation extérieure, conseiller et permissions. Il insère numéro `DIA-…`, client, véhicule, agence, conseiller, origine du véhicule, kilométrage, motif, observations (vides avec l'UI actuelle), éventuelle synthèse fournie par API, snapshot TVA et clé de rejeu. Les valeurs par défaut sont `RECEIVED`, `D02` et les totaux de réparation à zéro (`135…sql:6-43`, `139…sql:5-26`). Une ligne `RECEPTION_COMPLETED` est créée ; l'événement `workshop:diagnostic-created` est émis. La création **valide la réception D01** et n'ouvre pas encore l'exécution D03. La modale se ferme et la liste est invalidée ; aucune navigation OR.

## 5. Ouverture d'un diagnostic existant

Le bouton de ligne `Ouvrir` fait seulement `setSelected(item.id)` (`DiagnosticsPanel.tsx:299-308`). Cela ouvre la modale locale du même composant (`:327-425`), sans changement de route. `GET /service-diagnostics/:id` charge l'identité, les montants, les lignes, les techniciens et l'historique ; `GET /service-diagnostics/:id/technician-employees` charge les candidats RH en mode diagnostics ; la recherche de pièces ne démarre qu'à l'ouverture de son sélecteur (`:89-113`). Les listes et la fiche exigent `service.diagnostic.view` côté API. La fiche est actualisée après mutation par invalidation TanStack Query (`:117-133`) et via Socket.IO dans `AppBootstrap.tsx:18,72`. Une seule modale de gestion sert les étapes ; une seconde modale est utilisée pour le choix de pièce, et `promptAction` ouvre des dialogues de saisie pour conclusion, prestations, motifs et justification. Il n'existe pas de route frontend dédiée au diagnostic. La page dédiée est celle de l'OR après acceptation.

## 6. Cartographie des interfaces par statut

Le bandeau client/véhicule/statut, une synthèse éventuelle, le tableau des lignes et les trois totaux de **réparation** sont toujours rendus dès que la fiche est chargée (`DiagnosticsPanel.tsx:333-361`), même si le diagnostic est seulement reçu. Les boutons sont en plus conditionnés par `mode` et permissions.

| Statut technique / étape | Libellé français | Sections visibles | Champs | Boutons | Conditions | Étape suivante |
|---|---|---|---|---|---|---|
| `RECEIVED` / `D02` | Reçu | Bandeau, tableau et totaux ; D02 seulement dans « Diagnostics SAV » | Techniciens, choix gratuit/payant, HT si payant, TVA/dérogation, déduction | Enregistrer l'équipe, enregistrer l'acceptation tarifaire, ouvrir le diagnostic | `prepare` pour ouvrir ; serveur exige tarif accepté et ≥1 technicien | `IN_PROGRESS`/D03 |
| `IN_PROGRESS` / `D03` | En cours | Bandeau et tableau ; D02 masquée | Conclusion via dialogue ; aucun formulaire détaillé visible | Finaliser le diagnostic | `prepare`, conclusion non vide | `FINALIZED`/D04 |
| `FINALIZED` / `D04` | Terminé | Bandeau, synthèse, tableau, totaux | Prestations par dialogues, pièces par seconde modale ; motif de clôture | Ajouter prestation, ajouter pièce, valider chiffrage, clôturer sans réparation ; facturer si payant réalisé | `prepare` ; validation exige une ligne ; facture exige `billing.diagnostic.invoice` | D05 ou `CLOSED` sans réparation |
| `FINALIZED` / `D05` | Terminé | Bandeau et chiffrage | Remise commerciale globale ; justification fiscale via dialogue si exonération | Émettre avec TVA / sans TVA ; facturer si payant réalisé | `prepare`, au moins une ligne, politiques de marques documentaires | `QUOTED`/`CLOSED` |
| `FINALIZED` / `CLOSED` | Terminé | Bandeau/synthèse, plus de carte d'étape | Aucun chiffrage | Facturer si payant réalisé | Clôture sans réparation ; `no_repair_closed_at` | Aucun retour UI prévu |
| `QUOTED` / `CLOSED` | Devis émis | Bandeau et chiffrage ; dans « Devis SAV », actions de décision | Aucun champ de préparation | Accepter / refuser dans « Devis SAV » ; facturer si payant réalisé dans « Diagnostics SAV » | `service.diagnostic.decide` pour décision | `ACCEPTED` + OR, ou `REFUSED` |
| `ACCEPTED` / `CLOSED` | Accepté | Bandeau et chiffrage | Aucun | Ouvrir l'OR ; facture diagnostic si payant réalisé | Lien OR présent | Page OR |
| `REFUSED` / `CLOSED` | Refusé | Bandeau et chiffrage | Aucun | Facture diagnostic si payant réalisé | Pas d'OR | État final |

Les libellés viennent de `diagnosticStatus.ts`. `CLOSED` est une **étape**, pas un statut : la clôture sans réparation conserve `FINALIZED`, ce qui rend le libellé « Terminé » peu explicite pour cette situation. Le mode « Devis SAV » demande `status=QUOTED` dans la liste (`DiagnosticsPanel.tsx:97-103`) : les devis acceptés/refusés restent consultables par la route détail mais ne figurent plus dans cette liste filtrée. En mode « Diagnostics SAV », les actions de décision ne sont pas proposées, même sur un devis émis.

## 7. Fonctionnement détaillé de chaque étape

| Action | Préconditions et permission | Persistance, événement, écran après action |
|---|---|---|
| Enregistrer l'équipe | `service.diagnostic.prepare`, D02 ou D03 ; employés actifs qualifiés dans l'agence, liste pouvant être vide | `PUT /service-diagnostics/:id/technicians` compare les affectations et marque les retraits ; `TEAM_UPDATED`, `workshop:diagnostic-updated`. Même modale, D02 reste active. |
| Enregistrer l'acceptation tarifaire | `prepare`, D02/`RECEIVED`; `FREE` ou `PAID` HT > 0 ; exonération avec `service.tax.override` et justification | `PUT …/pricing` fixe `pricing_mode`, HT/taux/taxe/TTC propres au diagnostic, déduction, date et acteur ; `DIAGNOSTIC_PRICING_ACCEPTED`, événement. Le récapitulatif tarifaire remplace le formulaire D02 après rechargement de la fiche. |
| Ouvrir le diagnostic | `prepare`, D02/`RECEIVED`, tarif accepté et ≥1 technicien actif affecté | `POST …/open` passe à `IN_PROGRESS`/D03, journal `DIAGNOSTIC_OPENED`, événement. La même modale reste ouverte ; le bouton « Finaliser » apparaît. Le bouton d'ouverture n'est pas désactivé visuellement tant que ses préconditions ne sont pas remplies : refus HTTP 409 et toast en cas de clic. |
| Finaliser | `prepare`, D03/`IN_PROGRESS`, conclusion non vide | `POST …/complete` écrit conclusion, champs techniques facultatifs, date et `FINALIZED`/D04 ; événement. L'UI n'envoie que la conclusion. |
| Chiffrer et valider | `prepare`, `FINALIZED`; validation en D04 et ≥1 ligne | `POST …/items` ajoute une ligne ; `POST …/pricing/validate` passe D04→D05 ; la même modale affiche ensuite l'émission. |
| Émettre | `prepare`, `FINALIZED`/D05, lignes présentes et marques documentaires résolues | `POST …/issue` calcule remise globale, déduction et TVA, crée la référence `DEV-SAV-…`, passe à `QUOTED`/`CLOSED`, archive le PDF, émet l'événement. |
| Décider | `decide`, uniquement `QUOTED` | `POST …/accept` crée l'OR ; `POST …/refuse` exige un motif et conserve le diagnostic. |

## 8. Constat et bilan technique

Le serveur contrôle les étapes et répond explicitement par 400/403/404/409 selon l'échec. L'UI affiche les erreurs de mutation en toast (`DiagnosticsPanel.tsx:135-145`) ; le blocage tarif/équipe n'est donc pas silencieux dans ce chemin. Toutefois, l'absence de candidats RH, de permission `prepare`, de lignes de chiffrage ou de marques documentaires peut empêcher la progression. La modale n'affiche pas de préconditions consolidées ni de progression numérotée ; elle garde le chiffrage visible avant sa phase active. L'absence de champs D03 détaillés et de bouton PDF du devis est confirmée par le code. Aucun test d'interface ou de donnée réelle n'a été fait pendant cet audit.

### Inventaire des données techniques demandées

| Information | MySQL / backend | Interface actuelle | Document / reprise OR |
|---|---|---|---|
| Symptômes client et motif | `service_diagnostics.complaint`, obligatoire à la création | Champ unique « Motif de visite & Symptômes » dans la modale de création ; lecture détaillée non rendue dans la modale Diagnostic | Copié dans `repair_orders.complaint` à l’acceptation. |
| Observations de réception | `reception_observations`, API de création facultative | État du formulaire non exposé par un champ ; donc vide avec cette modale | Journal `RECEPTION_COMPLETED` ; pas de copie explicite dans l’OR. |
| Constat/conclusion | `diagnosis_summary`, écriture D03 et finalisation | Dialogue « Conclusion du diagnostic », puis paragraphe récapitulatif | Copié dans `repair_orders.diagnosis_summary` et dans `diagnostics.diagnosis`. |
| Contrôles réalisés | `controls_performed`, `PATCH` D03 ou `POST …/complete` | Aucun champ D03 | Pas de copie explicite vers l’OR ni de ligne identifiée dans le PDF devis. |
| Anomalies constatées | `anomalies_found`, mêmes routes | Aucun champ D03 | Pas de copie explicite vers l’OR ni de ligne identifiée dans le PDF devis. |
| Résultats des contrôles | `diagnostic_results`, mêmes routes | Aucun champ D03 | Pas de copie explicite vers l’OR ni de ligne identifiée dans le PDF devis. |
| Préconisations | `recommendations`, mêmes routes | Aucun champ D03 | Une valeur générique « Diagnostic préalable {numéro} » est écrite dans `diagnostics.recommendations` lors de l’acceptation ; les préconisations D03 ne sont pas copiées. |
| Causes identifiées, travaux recommandés structurés, observations complémentaires | Pas de colonnes dédiées trouvées dans `service_diagnostics` | Pas de champs dédiés | Les travaux proposés sont représentés par les lignes `service_diagnostic_items`, sans champ de cause. |
| Pièces jointes du diagnostic | Pas de route ou table de pièce jointe propre au diagnostic trouvée dans le périmètre examiné | Pas de commande de pièce jointe | Le PDF de devis archivé existe, mais ce n’est pas une pièce jointe technique saisie par l’utilisateur. |

## 9. Préparation et chiffrage

L'ajout est visible seulement en D04. « Ajouter une prestation » demande désignation, quantité/heures, prix HT et remise par dialogues successifs (`DiagnosticsPanel.tsx:188-221`). « Ajouter une pièce » ouvre une seconde modale de recherche du catalogue, stock informatif, quantité entière, prix prérempli depuis `sellingPriceHT` et remise fixe ou en pourcentage (`:223-242,426-452`). `GET …/quotation-parts` lit `parts`, `part_stocks` et emplacements de l'agence (`workshop.routes.ts:559-583`). Le stock n'est ni réservé ni sorti pendant le devis. L'API `POST …/items` calcule le montant HT de la ligne et les agrégats dans `service_diagnostics` (`:682`). Le frontend ne contient pas de commandes de modification ou suppression des lignes ; aucune route dédiée de modification/suppression des `service_diagnostic_items` n'a été trouvée. La validation D04→D05 exige au moins une ligne (`:595`). L'émission applique une remise globale, éventuellement une déduction du tarif diagnostic HT, puis la TVA (`:605-623`). Le chiffrage réparation et les frais du diagnostic sont deux ensembles de colonnes distincts.

Le parcours Diagnostic n'expose pas les barèmes de main-d'œuvre et les dérogations tarifaires détaillés de l'ancienne page OR (`RepairOrderDetailPage.tsx:166`) : la prestation y est saisie au prix HT libre dans les dialogues actuels. Une décision métier est nécessaire avant de qualifier cette différence d'anomalie.

## 10. Diagnostic gratuit ou payant

Chaîne vérifiée : état `pricingMode`, `diagnosticFee`, `diagnosticTaxMode`, `deductible` (`DiagnosticsPanel.tsx:75-79`) → `PUT …/pricing` avec `mode`, `amountHT`, `taxMode`, `taxJustification`, `deductible` (`:171-174`) → validation HT fini et positif en `PAID`, permission d'exonération (`workshop.routes.ts:586-590`) → écriture des colonnes `pricing_mode`, `diagnostic_fee_ht`, `diagnostic_fee_tax_rate`, `diagnostic_fee_tax`, `diagnostic_fee_total`, `diagnostic_fee_deductible`, `pricing_accepted_at` (`140…sql:4-21`) → réponse calculée → invalidation de la fiche → récapitulatif D02 (`DiagnosticsPanel.tsx:382`). `FREE` met les montants à zéro ; `PAID` utilise le snapshot TVA et calcule le TTC côté serveur. Le prix accepté est modifiable en D02, puis figé après ouverture. La déduction commerciale est optionnelle et ne modifie pas la facture de diagnostic.

## 11. Analyse du montant restant à zéro

**Cause démontrable pour le bandeau observé :** la liste (`DiagnosticsPanel.tsx:305`) et le bandeau (`:357-360`) lisent `service_diagnostics.total`, somme du devis de réparation. La saisie du tarif diagnostic écrit `diagnostic_fee_total` sans modifier `total` (`workshop.routes.ts:590`). Avant lignes D04, `total` reste donc zéro, même avec un diagnostic payant accepté. Le récapitulatif D02 lit séparément `diagnostic_fee_ht` et `diagnostic_fee_total` après `pricing_accepted_at` (`DiagnosticsPanel.tsx:382`). L'API détail renvoie toutes ces colonnes (`workshop.routes.ts:664`), et l'invalidation locale est présente (`DiagnosticsPanel.tsx:127-132`).

**À confirmer par le responsable :** si le zéro constaté est celui du bandeau « Total » ou celui du récapitulatif « Diagnostic payant ». Pour le premier, il s'agit d'une distinction de sens et d'un libellé insuffisamment explicite. Pour le second, il faudrait examiner la requête/réponse réelle, le toast d'erreur éventuel, la valeur de `pricing_accepted_at`, les champs `diagnostic_fee_*` et l'actualisation de la fiche ; le code statique ne démontre pas une perte de persistance. Aucune reproduction fonctionnelle n'a été effectuée.

## 12. Facturation autonome du diagnostic

`POST /service-diagnostics/:id/invoice` exige `billing.diagnostic.invoice`, `PAID`, tarif accepté et `diagnostic_completed_at` (`workshop.routes.ts:653-655`). Cela autorise, après D04, une facture même si le devis de réparation est en attente, refusé, accepté ou si le diagnostic a été clôturé sans réparation ; aucun statut de devis n'est exigé. `FREE` est refusé. L'API cherche une facture non annulée, mais l'unicité MySQL sur `invoices.service_diagnostic_id` (`140…sql:23-26`) empêche matériellement plusieurs lignes pour le même diagnostic, y compris après annulation : la politique exacte de refacturation d'une facture annulée nécessite un arbitrage. La facture porte `service_diagnostic_id`, pas d'`repair_order_id`, et une ligne « Prestation de diagnostic » ; le service documentaire archive la facture. Le solde, les règlements et l'intégration financière réutilisent la facturation existante (règles historiques dans `05-regles-metier-diagnostics.md`). Aucun paiement préalable n'est requis pour ouvrir ou achever le diagnostic. Le bouton frontend est conditionné par `PAID`, date de réalisation et permission, mais reste affichable après une facture déjà créée ; la route retourne alors la facture existante (rejeu).

La déduction est photographiée au devis dans `quoted_diagnostic_deduction_ht` (migration 141), puis liée à l'OR accepté par `diagnostic_deduction_ht` et `diagnostic_deduction_source_id` (migration 140). Elle n'annule ni facture ni règlement du diagnostic.

## 13. Émission du devis

En D05, `Émettre avec TVA` ou `Émettre sans TVA` appelle `POST …/issue` (`DiagnosticsPanel.tsx:243-259,406-412`). Le serveur exige une ligne et résout les signatures/cachets applicables avant mutation (`workshop.routes.ts:605-623`). Il applique la remise globale aux lignes, calcule sous-total, déduction plafonnée, taxe et TTC, génère `DEV-SAV-{id}-{horodatage}`, journalise `QUOTE_ISSUED` et archive un PDF officiel via `archiveDiagnosticQuote`. La route `GET …/document` sert le PDF archivé ou refuse si l'archive attendue manque (`:663`), sous `service.diagnostic.view`. `backend-node/src/modules/documents/business-document.service.ts:52-95` définit les montants et les lignes ; la GED utilise la source stable `service-diagnostic:{id}:quote-issued:v1` (`document-access.ts:41`). Les décisions documentaires signataire/marques restent résolues par la politique officielle.

L'émission est réellement accessible par bouton dans la modale D05. En revanche, `DiagnosticsPanel` ne contient pas de bouton appelant `GET …/document` pour consulter ou télécharger le PDF émis ; un accès éventuel par un autre écran GED n'a pas été démontré par cette fiche. Le devis peut exister sans OR pendant l'attente de décision et après refus.

## 14. Décision du client

Dans l'onglet « Devis SAV », seule la liste `QUOTED` est demandée. Pour un devis émis, avec `service.diagnostic.decide`, les boutons « Enregistrer l'acceptation du devis » et « Enregistrer le refus » apparaissent (`DiagnosticsPanel.tsx:413-418`). Le refus exige un motif, passe à `REFUSED`/`CLOSED`, conserve numéro, lignes, PDF et historique, sans OR (`workshop.routes.ts:652`). L'acceptation passe à `ACCEPTED`/`CLOSED` et crée l'OR atomiquement (`:625-650`). Les décisions ultérieures sur un refus sont rejetées ; un rejeu d'acceptation renvoie l'OR existant. Aucun chemin UI de réouverture d'un devis refusé n'est présent. La facture de diagnostic payant demeure indépendante de la décision.

## 15. Création automatique de l'OR

Déclencheur unique normal : `POST /service-diagnostics/:id/accept`. `workshopTransactionRetry` et `lockDiagnostic` verrouillent le dossier ; si `repair_order_id` existe, le même OR est renvoyé. La contrainte `uq_service_diagnostic_repair_order` renforce l'unicité (`135…sql:32-34`). Le serveur crée l'OR en `received`/`OR01`, reprend client, véhicule, agence, conseiller, kilométrage, motif, synthèse, fiscalité, total et déduction ; copie l'équipe, crée une ligne historique `diagnostics`, transfère les lignes dans `repair_order_estimate_items`, crée les interventions pour la main-d'œuvre, enregistre l'acceptation et une demande interne de pièces si nécessaire (`workshop.routes.ts:625-650`). Les pièces ne sont pas réservées par la seule émission du devis. Les événements OR et demande interne sont émis après transaction. Le frontend navigue vers `/service/repair-orders/{id}` (`DiagnosticsPanel.tsx:270-276`). Aucune ressaisie de ces éléments n'est demandée lors de l'acceptation ; les étapes OR ultérieures gèrent leur propre préparation. `POST /repair-orders` existe mais retourne 409 et interdit la création directe (`workshop.routes.ts:740-749`). Les anciens OR historiques restent lisibles avec `workflow_step=NULL`.

## 16. Machine à états complète

| Départ | Action / route | Préconditions principales | Permission | Arrivée et effets |
|---|---|---|---|---|
| Aucun | `POST /service-diagnostics` | Client/véhicule/agence/conseiller/VIN/km valides | `service.diagnostic.create` | `RECEIVED`/D02, réception journalisée |
| D02 | `PUT …/technicians` | Employés RH éligibles | `service.diagnostic.prepare` | D02, équipe et historique mis à jour |
| D02 | `PUT …/pricing` | Gratuit ou payant HT positif, fiscalité autorisée | `prepare`, éventuellement `service.tax.override` | D02, tarif et date acceptés |
| `RECEIVED`/D02 | `POST …/open` | Tarif accepté, ≥1 technicien | `prepare` | `IN_PROGRESS`/D03 |
| `IN_PROGRESS`/D03 | `PATCH …/:id`, `PUT …/technicians` | Étape active | `prepare` | D03, données et équipe modifiées |
| `IN_PROGRESS`/D03 | `POST …/complete` | Conclusion non vide | `prepare` | `FINALIZED`/D04, date de réalisation |
| `FINALIZED`/D04 | `POST …/items` | Ligne valide | `prepare` | D04, totaux de réparation recalculés |
| `FINALIZED`/D04 | `POST …/close-without-repair` | Motif non vide | `prepare` | `FINALIZED`/`CLOSED`, aucun OR |
| `FINALIZED`/D04 | `POST …/pricing/validate` | ≥1 ligne | `prepare` | `FINALIZED`/D05 |
| `FINALIZED`/D05 | `POST …/issue` | ≥1 ligne, marques documentaires | `prepare` | `QUOTED`/`CLOSED`, PDF archivé |
| `QUOTED`/`CLOSED` | `POST …/refuse` | Motif, aucun OR | `service.diagnostic.decide` | `REFUSED`/`CLOSED`, sans OR |
| `QUOTED`/`CLOSED` | `POST …/accept` | Devis émis, OR absent | `decide` | `ACCEPTED`/`CLOSED`, OR unique `OR01` |
| Tout état après réalisation `PAID` | `POST …/invoice` | Tarif cohérent, date de réalisation | `billing.diagnostic.invoice` | Statut diagnostic inchangé ; facture autonome |

Les effets communs sont un journal `service_workflow_history` pour les transitions, des événements `workshop:diagnostic-updated` et l'invalidation des queries. La facture possède son événement `billing:invoice-created`. Les routes d'écriture utilisent des transactions et des contrôles d'agence.

## 17. Diagrammes du workflow actuel

```mermaid
stateDiagram-v2
  [*] --> RECEIVED_D02: Créer = réception D01 validée
  RECEIVED_D02 --> RECEIVED_D02: Équipe / tarif accepté
  RECEIVED_D02 --> IN_PROGRESS_D03: Ouvrir (tarif + technicien)
  IN_PROGRESS_D03 --> IN_PROGRESS_D03: Modifier données / équipe via API
  IN_PROGRESS_D03 --> FINALIZED_D04: Finaliser (conclusion)
  FINALIZED_D04 --> FINALIZED_D04: Ajouter ligne
  FINALIZED_D04 --> FINALIZED_CLOSED: Clôturer sans réparation
  FINALIZED_D04 --> FINALIZED_D05: Valider chiffrage
  FINALIZED_D05 --> QUOTED_CLOSED: Émettre et archiver devis
  QUOTED_CLOSED --> REFUSED_CLOSED: Refuser avec motif
  QUOTED_CLOSED --> ACCEPTED_CLOSED: Accepter et créer OR01
  ACCEPTED_CLOSED --> OR01: Ouvrir page OR
  note right of FINALIZED_D04: Facture autonome possible si PAID réalisé
```

```mermaid
flowchart LR
  A[Modale Nouveau diagnostic] --> B[Vue Diagnostics SAV : tableau]
  B --> C[Modale Diagnostic D02 à D05]
  C --> D[Vue Devis SAV : même modale, décision]
  D -->|Acceptation| E[Page Ordre de réparation OR01 à OR05]
  C -->|Clôture sans réparation| F[Diagnostic conservé, sans OR]
  D -->|Refus| G[Devis et diagnostic conservés, sans OR]
```

### Reconstitution textuelle des interfaces, dérivée du code

```text
Création — modale « Nouveau diagnostic »
[Interne | Extérieur] ; client ; véhicule ; conseiller SAV
Kilométrage * ; fin promise ; motif et symptômes * ; garantie informative
[Annuler] [Ouvrir un nouveau diagnostic]
→ tableau Diagnostics SAV, sans OR

D02 — modale Diagnostic {référence}, statut Reçu
Client | Véhicule | Statut ; tableau de réparation vide ; Sous-total 0 | TVA 0 | Total 0
Techniciens RH [cases] [Enregistrer l’équipe]
Gratuit / Payant ; si Payant : HT, fiscalité, justification éventuelle, déduction
[Enregistrer l’acceptation tarifaire] [Ouvrir le diagnostic]
→ après acceptation tarifaire : récapitulatif du tarif propre au diagnostic

D03 — même modale, statut En cours
Client | Véhicule | Statut ; tableau et totaux de réparation
[Finaliser le diagnostic] → dialogue de conclusion uniquement
→ aucune page nouvelle ; D04 après sauvegarde

D04 — même modale, statut Terminé
Conclusion ; tableau et totaux de réparation
[Clôturer sans réparation] [Ajouter une prestation] [Ajouter une pièce]
[Valider le chiffrage] ; [Facturer le diagnostic] si payant réalisé et autorisé
→ pièce : seconde modale de catalogue ; prestation : dialogues successifs

D05 — même modale, statut Terminé
Tableau et totaux de réparation ; remise commerciale globale
[Émettre avec TVA] [Émettre sans TVA]
→ devis émis, dossier fermé pour préparation

Devis SAV — même composant, filtre QUOTED
Tableau et totaux ; [Enregistrer l’acceptation du devis] [Enregistrer le refus]
→ refus : diagnostic/devis conservés sans OR ; acceptation : page OR dédiée
```

## 18. Comparaison avec l'ancienne page OR

| Fonctionnalité historique | Composant d'origine | Présence actuelle | Réutilisation dans le diagnostic | Écart constaté |
|---|---|---|---|---|
| Réception, véhicule, client, kilométrage | `NewRepairOrderModal`, ancienne page OR | Formulaire de création diagnostic | Oui, composant renommé seulement par son titre | Réception aboutit à D02 sans OR. |
| Diagnostic technique | `RepairOrderDetailPage.tsx:164`, table OR `diagnostics` | Ancien bloc toujours présent pour OR historiques ; D03 autonome | Non : nouvelle logique `service_diagnostics` | D03 n'expose que la conclusion par dialogue ; contrôles/anomalies/résultats API non exposés. |
| Préparation et chiffrage | `RepairOrderDetailPage.tsx:166` | Ancien bloc toujours présent ; D04 autonome | Catalogue et logique de ligne apparentés, composant distinct | Barèmes atelier, dérogation et suppression de ligne de l'ancien bloc absents de la modale. |
| Devis et décision | Ancienne page OR, `repair_approvals` | D05 et onglet Devis SAV | Moteur documentaire et données transférées | Décision déplacée avant OR ; PDF sans bouton direct dans la modale. |
| Affichage progressif | `RepairOrderDetailPage` et `SequentialOrderCard` (`:83-94`) | Carte d'action par `active_step` dans la modale | Principe repris | Bandeau de chiffrage permanent ; pas de page Diagnostic dédiée ni de récapitulatifs structurés par carte. |
| Travaux, pièces, qualité, facture, remise | Page OR | Toujours sur la page OR après acceptation | Sans objet avant OR | Séparation métier respectée. |

Il y a coexistence délibérée d'un parcours OR historique et du nouveau parcours séquentiel (`workflow_step` nullable, migration 139). La comparaison démontre une réduction des champs techniques D03 et un changement de navigation/présentation. Elle ne démontre pas une rupture de la création OR ou de la décision client. Aucun document retrouvé n'impose la page Diagnostic dédiée ; cette option reste à arbitrer.

## 19. Matrice RBAC

| Opération | Frontend | Backend et périmètre |
|---|---|---|
| Créer | `service.diagnostic.create` | Même permission ; client/agence/conseiller contrôlés. |
| Voir listes/fiches, équipe candidate et devis PDF | Onglets avec `service.diagnostic.view`; bouton Ouvrir sur chaque ligne | `view`, `OWN` = conseiller du dossier dans l'agence ; `AGENCY` = agence active (`workshop.routes.ts:545-556`). |
| Affecter équipe, tarif, ouvrir, réaliser, chiffrer, émettre | Boutons principaux sous `service.diagnostic.prepare` ; commandes D02 d'équipe/tarif rendues sans garde explicite `can` | Toutes ces mutations exigent `prepare` et le scope diagnostic ; absence de permission entraîne 403 même si un bouton est visible. |
| Exonération tarif diagnostic | Option « Sans TVA » sous `service.tax.override` | `PUT …/pricing` exige cette permission et justification. |
| Émission exonérée du devis | Bouton D05 affiché à tout détenteur de `prepare` | Route exige justification et politique documentaire ; le bouton demande la justification mais n'est pas masqué par `service.tax.override` dans D05 : vérifier les règles fiscales de cette route. |
| Décision client | `service.diagnostic.decide` et onglet Devis SAV | Même permission, `OWN` ou `AGENCY`. |
| Facture diagnostic | `billing.diagnostic.invoice` et date de réalisation | Même permission, autorisation d'agence fraîche, unicité facture. |
| OR créé à l'acceptation | Pas de permission distincte visible pour l'acceptation | `decide` gouverne la transaction ; création directe `service.order.create` retourne 409. |
| OR et documents après acceptation | `service.order.view`, `service.documents.view` selon commande | Routes OR et GED de leurs domaines ; pas de bouton devis diagnostic PDF dans la modale. |

Les seules portées admises sont `OWN` et `AGENCY`. Les routes diagnostic consultées reposent sur `diagnosticScope`; la qualification des techniciens utilise les rattachements actifs `employee_agency_assignments` et l'agence du diagnostic. `service.diagnostic.accept` est une permission historique ; le flux actuel de décision emploie `service.diagnostic.decide` (migration 139).

## 20. Synchronisation frontend/backend

`DiagnosticsPanel` invalide `service-diagnostics` et le détail sélectionné après chaque mutation (`:117-133`). `useCreateRepairOrder` invalide la liste diagnostic et celle des OR (`erpHooks.ts:848-850`). `AppBootstrap.tsx:18,72` écoute `workshop:diagnostic-created`, `workshop:diagnostic-updated` et `workshop:repair-order-created`, puis invalide listes, détails et candidats techniciens. Les émissions backend utilisent `emitDiagnosticChanged`/`emitDiagnosticUpdate` avec agence et conseiller (`workshop.routes.ts:534-542,679`) ; les mutations de diagnostic gardent ainsi le cloisonnement par agence. Des sections peuvent être absentes parce que l'onglet, l'étape, le statut ou la permission diffèrent ; les totaux n'attendent pas l'étape D04 pour s'afficher. L'interface ne présente pas d'état de chargement détaillé dans le corps de la modale si `detail` échoue : le corps reste vide tant que `detail.data` manque (`DiagnosticsPanel.tsx:333`).

## 21. Matrice des écarts et anomalies

| Constat | Catégorie | Preuve et portée |
|---|---|---|
| Diagnostic créé sans OR, décision et OR atomique après acceptation | Conforme | Migrations 135/139 ; `workshop.routes.ts:625-650,665-679,740-749`. |
| Gratuit/payant et facture indépendante | Conforme | Migration 140 ; `workshop.routes.ts:586-590,653-655`. |
| Zéro du bandeau malgré tarif diagnostic payant | Écart ergonomique | Le bandeau lit `total`, la tarification lit `diagnostic_fee_total` ; `DiagnosticsPanel.tsx:357-382`. |
| Zéro éventuel dans le récapitulatif D02 après sauvegarde | À confirmer | Persistance et invalidation sont présentes dans le code ; valeur réelle/erreur non observées. |
| Champs contrôles, anomalies, résultats, recommandations non saisissables dans D03 | Présente uniquement côté backend | Migration 139 ; `PATCH …/:id` et `POST …/complete` ; `DiagnosticsPanel.tsx:147-160,390-392`. |
| Observations de réception dans l'état du formulaire, sans champ rendu | Présente uniquement côté backend | `NewRepairOrderModal.tsx:25,65-74` ; `workshop.routes.ts:678`. |
| PDF devis disponible en route mais sans commande directe dans la fiche | Présente uniquement côté backend | `GET …/document` ; `DiagnosticsPanel.tsx:386-425`. |
| Suppression/modification de lignes D04 non accessibles | Fonctionnalité absente | `DiagnosticsPanel.tsx:343-355,399-405`; route `POST …/items` seule pour ces lignes. |
| Bandeau de chiffrage visible dès D02, cartes d'étape seules progressives | Écart ergonomique | `DiagnosticsPanel.tsx:343-385`; décision « une carte active » dans `05-workflow-metier-sav.md`. |
| Boutons D02 équipe/tarif sans garde frontend `can('…prepare')` | Présente uniquement côté frontend | `DiagnosticsPanel.tsx:379,382`; routes PUT exigent `prepare`. |
| Devis acceptés/refusés absents de l'onglet Devis SAV filtré `QUOTED` | Écart ergonomique | `DiagnosticsPanel.tsx:97-103`; statut et PDF restent persistés. |
| Nom `NewRepairOrderModal` pour créer un diagnostic | Écart ergonomique interne | `NewRepairOrderModal.tsx:65-68` ; n'affecte pas le métier. |
| Page Diagnostic dédiée | À confirmer | Aucun document historique consulté ne l'impose ; code actuel = modale. |

## 22. Recommandations sans implémentation

Conserver l'indépendance diagnostic/OR, les snapshots fiscaux et financiers, la facture autonome, l'archivage GED, la déduction plafonnée, les contrôles `OWN`/`AGENCY`, les journaux et l'idempotence. Réutiliser les routes de détail, de technique, de chiffrage et de devis existantes si une interface plus complète est décidée. Clarifier visuellement « tarif du diagnostic » et « devis des réparations » ; rendre visibles les préconditions D02, les données techniques D03 et l'accès au PDF émis. Une page Diagnostic dédiée pourrait accueillir ces informations, mais sa création n'est **pas** une décision déjà autorisée. Aucune migration n'est démontrée nécessaire pour exposer les champs techniques déjà stockés ; une évolution backend ne devrait être envisagée qu'après définition des champs supplémentaires, de l'édition des lignes ou d'une politique de facture annulée. Préserver l'ancien parcours OR et ses données historiques pendant toute évolution ; risques principaux : états anciens `workflow_step=NULL`, archives signées, TVA/déduction, scopes et synchronisation.

## 23. Questions nécessitant une décision du responsable du projet

1. Le montant à zéro observé est-il le « Total » du bandeau de réparation ou le TTC du récapitulatif tarifaire D02 ?
2. Le diagnostic doit-il rester dans une modale enrichie ou disposer d'une page dédiée ? Quels récapitulatifs doivent rester visibles à chaque étape ?
3. Quels champs techniques D03 sont obligatoires avant finalisation : contrôles, anomalies, causes, résultats, recommandations, pièces jointes ?
4. Les lignes de devis D04 doivent-elles être modifiables/supprimables et la main-d'œuvre doit-elle utiliser les barèmes et dérogations de l'ancien OR ?
5. Où doit être proposée la consultation du PDF du devis, notamment après acceptation ou refus ?
6. Comment traiter une facture de diagnostic annulée au regard de la contrainte unique ?
7. Une clôture sans réparation doit-elle porter un statut français distinct de « Terminé » ?

## 24. Conclusion

Les quinze axes ont été analysés par lecture des composants, routes, migrations, tests et documents historiques. Le workflow autonome et la continuité vers l'OR sont implémentés. Les écarts d'exposition et de présentation détaillés ci-dessus demandent des décisions métier avant toute correction. Aucun développement, migration, changement de données, test navigateur ou recette fonctionnelle n'a été réalisé.

**AUDIT-WORKFLOW-DIAGNOSTIC-SAV-LCA-01 — 15/15 AXES D'AUDIT ANALYSÉS — WORKFLOW DIAGNOSTIC ET CONTINUITÉ VERS L'OR DOCUMENTÉS — AUCUNE CORRECTION APPLIQUÉE — EN ATTENTE DES DÉCISIONS DU RESPONSABLE DU PROJET.**
