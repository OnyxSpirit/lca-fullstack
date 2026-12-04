# AUDIT-CIRCUIT-FINANCIER-SAV-MAGASIN-LCA-01

Audit statique du code, 4 décembre 2026. **Aucune base n'a été consultée, aucune opération métier ni recette n'a été exécutée.** Les chiffres ci-dessous sont des simulations, pas des soldes réels. Les comptes du grand livre, les paramétrages actifs, les soldes historiques et la réception bancaire effective restent non démontrés sans inspection autorisée de l'environnement concerné. « Compte central » désigne ci-dessous le compte de destination configuré par agence et moyen de paiement ; il peut être rattaché à une agence ou à une concession.

## A — Synthèse exécutive

**Anomalie confirmée :** le règlement d'une facture SAV est enregistré dans `payments`, puis crédite immédiatement le `treasury_account` sélectionné dans le formulaire via un mouvement `PAYMENT/CONFIRMED`. La prétendue caisse SAV n'a ni compte de trésorerie, ni journal de mouvements, ni fonds distincts : son solde est une agrégation des paiements moins remboursements et transferts administratifs. La confirmation du transfert SAV change seulement le statut de `sav_transit_transfers` ; elle ne débite ni source ni destination. Preuves : [formulaire](../../../frontend/src/modules/billing/InvoicePaymentComponents.tsx), [paiement](../../../backend-node/src/modules/billing/billing.routes.ts), [transit SAV](../../../backend-node/src/modules/workshop/sav-operations.routes.ts#L49), [schéma SAV](../../../backend-node/database/migrations/111_sav_operations_finance.sql#L4).

**Comportement confirmé :** les ventes directes de pièces liées à `part_sales` créditent au paiement un compte de transit Magasin distinct, identifié par `parts_transit_accounts.treasury_account_id`. Sa confirmation crée un `treasury_transfer` et deux `treasury_movements`. Le circuit partagé de facturation ne traite pas ainsi une facture de pièces sans lien avec `part_sales`. Preuves : [sélection du circuit](../../../backend-node/src/modules/billing/billing.routes.ts), [service Magasin](../../../backend-node/src/modules/parts/parts-transit.service.ts#L114), [tables Magasin](../../../backend-node/database/migrations/145_parts_transit.sql).

**Risque conditionnel :** si un moyen bancaire ou électronique est déjà reçu sur un compte central, l'entrée préalable dans le transit Magasin puis son transfert comptable peuvent décrire une circulation financière différente du flux bancaire. À l'inverse, pour le SAV, un compte central peut être crédité avant réception physique. Le lieu réel de réception dépend de la configuration et du relevé externe, absents de cet audit.

**Fonction absente :** aucune dépense depuis les fonds SAV ou le transit Magasin n'est offerte par leurs circuits. La trésorerie possède des sorties et décaissements budgétaires, mais protège explicitement le compte de transit Magasin contre les opérations ordinaires. Décisions nécessaires : règle de propriété des fonds par moyen de paiement, gestion des sommes déjà reçues au centre, dépenses autorisées, comptes comptables et traitement historique.

## B — Cartographie technique

| Couche | Implémentation et relations |
|---|---|
| Frontend | [SavBusinessSections.tsx](../../../frontend/src/modules/service/SavBusinessSections.tsx) : factures SAV, bouton `Encaisser`, transit, soldes et décisions ; [InvoicePaymentComponents.tsx](../../../frontend/src/modules/billing/InvoicePaymentComponents.tsx) : formulaire commun ; [erpHooks.ts](../../../frontend/src/api/erpHooks.ts) : destinations et POST paiement. Le Magasin réutilise le formulaire et la section transit avec domaine `parts`. |
| API paiement | [billing.routes.ts](../../../backend-node/src/modules/billing/billing.routes.ts) : `GET /invoices/:id/payment-destinations`, `POST /invoices/:id/payments`, justificatifs, remboursements et annulations. `isDirectPartsInvoice` exige `invoice_type='parts'` et un `part_sales` lié. |
| API transit | [sav-operations.routes.ts](../../../backend-node/src/modules/workshop/sav-operations.routes.ts) : `GET/POST /sav/transit`, destinations, décision, annulation ; [parts-transit.routes.ts](../../../backend-node/src/modules/parts/parts-transit.routes.ts) : `GET/POST /parts/transit`, reçus, destinations, configuration, décision. |
| Trésorerie | [treasury-flow.service.ts](../../../backend-node/src/modules/treasury/treasury-flow.service.ts) : mouvement automatique de paiement, remboursement et annulation ; [treasury.service.ts](../../../backend-node/src/modules/treasury/treasury.service.ts) : mouvement, disponible, transfert, dépense, réservation. |
| Comptabilité | [accounting-integration.service.ts](../../../backend-node/src/modules/accounting/accounting-integration.service.ts) : découverte d'événements, schémas, mappage de compte, écriture postée ou régularisation ; démarrage du worker dans [server.ts](../../../backend-node/src/server.ts#L11). |
| Tables et migrations | `invoices`, `payments`, `payment_refunds`, `payment_cancellations`, `payment_methods`, `documents`; `treasury_accounts`, `treasury_movements`, `treasury_transfers` ([054](../../../backend-node/database/migrations/054_treasury_foundation.sql)); `treasury_account_mappings` et `payments.treasury_account_id` ([055](../../../backend-node/database/migrations/055_treasury_flow_integration.sql)); unicité des mouvements automatiques ([056](../../../backend-node/database/migrations/056_treasury_source_event_global_uniqueness.sql)); `sav_transit_transfers` ([111](../../../backend-node/database/migrations/111_sav_operations_finance.sql), [112](../../../backend-node/database/migrations/112_sav_transit_treasury_integration.sql)); transit Magasin ([145](../../../backend-node/database/migrations/145_parts_transit.sql)); événements, schémas et mappages comptables ([121](../../../backend-node/database/migrations/121_accounting_automation.sql)). |

La fenêtre d'encaissement propose le reste dû par défaut, un montant modifiable plafonné au reste, une date plafonnée au jour courant, un moyen actif, un **compte destinataire obligatoire**, une référence selon le moyen, un justificatif externe selon le moyen et des notes. Le frontend envoie montant, date, moyen, compte, référence, pièce et clé d'idempotence. Le backend revérifie facture émise et archivée, agence, montant, solde, moyen actif, compte compatible et justificatif ; il verrouille la facture et écrit paiement, mouvement et nouveau solde dans une transaction. Le reçu GED est traité après la transaction ; son statut effectif doit être vérifié séparément. [Formulaire](../../../frontend/src/modules/billing/InvoicePaymentComponents.tsx#L24), [route](../../../backend-node/src/modules/billing/billing.routes.ts#L139).

Pour les ventes directes, ventes issues d'un devis accepté **si elles créent un `part_sales`**, acomptes sur facture, paiements partiels et règlements ultérieurs, le critère de routage est toujours le lien `part_sales`, pas le moment du règlement. Les paiements dépassant le reste sont rejetés. Le traitement d'un acompte antérieur à une facture officielle n'est pas démontré par cette route : celle-ci exige la facture officielle. Les données réelles de devis et d'acomptes n'ont pas été inspectées.

## C — Circuit financier actuel du SAV

```mermaid
flowchart LR
 F[Facture SAV émise et archivée] --> P[POST paiement : payments et solde facture]
 P --> T[IN treasury_movements sur compte choisi]
 T --> A[Worker comptable : événement puis écriture si configuration valide]
 P --> S[Vue SAV : agrégation des paiements]
 S --> R[Demande : sav_transit_transfers en attente]
 R --> C[Confirmation : statut CONFIRME uniquement]
 C -. aucun mouvement .-> T
```

L'entrée de trésorerie se produit **au paiement**. `transitBalances` calcule `total = paiements confirmés − remboursements`, `engaged = transferts en attente`, `transferred = transferts confirmés`, `available = max(0,total−engaged−transferred)` par agence et moyen. Le statut confirmé réduit l'indicateur disponible mais ne déplace pas l'argent. `confirmed_treasury_transfer_id` reste sans alimentation dans cette route. Aucun solde initial de caisse SAV n'est stocké. [Calcul et décisions](../../../backend-node/src/modules/workshop/sav-operations.routes.ts#L49).

## D — Circuit financier actuel du Magasin

```mermaid
flowchart LR
 F[Facture parts reliée à part_sales] --> P[POST paiement : payments et solde facture]
 P --> M[IN treasury_movements sur compte transit Magasin]
 M --> A[Worker comptable : événement de paiement]
 M --> R[Demande : transfert et allocations réservées]
 R --> C[Confirmation]
 C --> O[OUT du transit + IN destination via treasury_transfer]
```

`parts_transit_accounts` porte un compte de trésorerie unique par agence, créé/configuré explicitement. `parts_transit_receipts` lie paiement et mouvement ; `parts_transit_allocations` réserve les paiements concernés ; `parts_transit_recoveries` traite une restitution après transfert lors de remboursement ou d'annulation. Le disponible est calculé à partir des reçus, remboursements, allocations en attente/confirmées et récupérations ; il est confronté au disponible du compte lors du transfert. Une vente à crédit suivie de règlements partiels alimente le transit à chaque paiement, sans second chiffre d'affaires. [Service](../../../backend-node/src/modules/parts/parts-transit.service.ts), [route des soldes](../../../backend-node/src/modules/parts/parts-transit.routes.ts#L34).

## E — Matrice des mouvements financiers

| Opération | Source | Destination | Solde et réservation | Grand livre | Moment |
|---|---|---|---|---|---|
| Émission facture | Créance client | Sans trésorerie | Aucun fonds | `INVOICE_ISSUED` si automatisation active, schéma et période valides | Worker, après émission |
| Règlement SAV total, partiel ou d'une créance | Client | Compte mappé choisi | IN sur destination ; agrégat SAV augmente aussi | `PAYMENT_CONFIRMED` sur compte du mouvement, si traité | Paiement ; écriture ultérieure |
| Règlement direct Magasin | Client | Compte transit Magasin | IN ; reçu lié | Même événement, sur compte transit | Paiement ; écriture ultérieure |
| Demande SAV | Agrégat SAV | Destination renseignée | Réservation arithmétique seulement ; aucun mouvement | Aucun événement dédié | Création demande |
| Confirmation SAV | Agrégat SAV | Destination renseignée | Indicateur « transféré » augmente ; aucun débit/crédit réel | Aucune écriture de transfert identifiée | Décision |
| Demande Magasin | Compte transit | Destination mappée | Allocations réservées ; pas encore de mouvement | Aucune écriture de transfert | Création demande |
| Confirmation Magasin | Compte transit | Compte mappé | OUT source + IN destination, `treasury_transfer_id` | Événement de transfert dédié absent de `discover()` ; effet GL autonome non démontré | Décision atomique |
| Refus/annulation en attente | Réservation SAV ou Magasin | Sans destination | Réservation libérée ; aucun mouvement | Aucun | Décision |
| Remboursement/annulation paiement | Compte du paiement, avec récupération Magasin si nécessaire | Client | OUT et recalcul facture/transit | Remboursement via schéma ; annulation par contrepassation si écriture initiale postée | Transaction puis worker |
| Dépense opérationnelle SAV/Magasin | Sans route de caisse opérationnelle | Bénéficiaire | Non représentable dans leur solde | Sans événement spécifique | Fonction absente |

Les comptes **débités et crédités au grand livre** ne sont pas codés en dur : `accounting_scheme_lines.side`, `account_source` (`FIXED` ou `TREASURY`), `accounting_treasury_mappings` et la période déterminent les lignes. La facture porte total, sous-total et taxes ; le paiement porte le montant et l'identifiant du compte de trésorerie. L'écriture est équilibrée et liée par `source_key`, ou reste `REGULARIZE`/`FAILED`. Les numéros de comptes, leur activité, le sens effectif des schémas et les écritures historiques sont **non démontrés** sans configuration de base. [Découverte et traitement](../../../backend-node/src/modules/accounting/accounting-integration.service.ts#L13), [migration](../../../backend-node/database/migrations/121_accounting_automation.sql).

## F — Matrice des permissions

Les permissions sont des codes distincts ; le **scope effectif dépend des affectations dynamiques par agence** et n'a pas été lu en base. Les seuls scopes admissibles pour une évolution sont `OWN` et `AGENCY`. L'autorisation backend vérifie l'agence active ; aucune séparation obligatoire entre initiateur et confirmateur n'est codée.

| Module, codes | Frontend / backend et effet |
|---|---|
| SAV : `service.billing.view`, `service.billing.collect` | Liste SAV ; le bouton requiert aussi `billing.payment.collect`. Le POST commun vérifie ce dernier. Un droit SAV isolé ne suffit donc pas à encaisser. |
| Billing : `billing.payment.collect` | Destinations, paiement et justificatif ; portée à la facture selon l'agence. Ce droit partagé ne confère pas automatiquement `treasury.view` ou gestion des comptes. |
| SAV : `service.transit.view`, `.initiate`, `.confirm`, `.resolve` | Consultation/soldes/destinations, demande, confirmation, refus/annulation. [Migration 111](../../../backend-node/database/migrations/111_sav_operations_finance.sql#L33), [routes](../../../backend-node/src/modules/workshop/sav-operations.routes.ts#L78). |
| SAV : `service.journal.view`, `service.reporting.view` | Chronologie métier/financière et rapport SAV ; pas de grand livre autonome. |
| Magasin : `parts.transit.view`, `.initiate`, `.confirm`, `.resolve`, `.configure` | Consultation/reçus, demande, confirmation, refus/annulation, création du compte source. [Migration 145](../../../backend-node/database/migrations/145_parts_transit.sql#L69), [routes](../../../backend-node/src/modules/parts/parts-transit.routes.ts#L13). |
| Trésorerie : `treasury.view`, `treasury.account.manage`, `treasury.transfer.create`, `treasury.receipt.create`, `treasury.disbursement.create`, `treasury.reverse`, `treasury.reservation.*` | Comptes, journal, transferts et sorties ordinaires ; routes distinctes des caisses opérationnelles. [Routes](../../../backend-node/src/modules/treasury/treasury.routes.ts). |
| Fournisseurs/charges : `supplier.payment.create`, `hr.expense.disburse` | Règlement de facture fournisseur via décaissement budgétaire, ou dépense budgétaire ; ne débite pas la caisse SAV/Magasin. [Route](../../../backend-node/src/modules/parts/supplier-finance.routes.ts#L82). |
| Comptabilité : `accounting.integration.view` et droits comptables de configuration/consultation | Vue des événements, schémas et écritures ; résultat dépend du travailleur et de la configuration. [Service](../../../backend-node/src/modules/accounting/accounting-integration.service.ts#L88). |

Les libellés et valeurs de scope réellement accordés aux rôles n'ont pas été inspectés. Les anciennes migrations peuvent refléter des conventions historiques ; aucun `GLOBAL` ni `CONCESSION` n'est proposé comme scope cible.

## G — Simulations documentaires

Hypothèses communes : facture officielle, moyens actifs, compte compatible, solde initial des comptes considérés nul, transaction réussie et aucun remboursement. Les montants sont en FCFA. Le « central » du SAV est le compte sélectionné au paiement.

| Scénario A, étape | Actuel : transit SAV affiché total / réservé / disponible | Actuel : hausse compte choisi | Cible : fonds SAV / réservés / disponibles | Cible : hausse centrale |
|---|---|---:|---|---:|
| Initial | 0 / 0 / 0 | 0 | 0 / 0 / 0 | 0 |
| Encaissement espèces 500 000 | 500 000 / 0 / 500 000 | 500 000 | 500 000 / 0 / 500 000 | 0 |
| Demande 400 000 | 500 000 / 400 000 / 100 000 | 500 000 | 500 000 / 400 000 / 100 000 | 0 |
| Confirmation | 500 000 / 0 / 100 000 ; « transféré » 400 000 | 500 000 | 100 000 / 0 / 100 000 | 400 000 |

**B — Dépense SAV :** actuel, le paiement crédite le compte choisi de 500 000 ; aucune route ne débite 25 000 du transit SAV. Après confirmation de 400 000, l'agrégat affiche 100 000 disponibles et aucun mouvement de transfert. Une dépense de trésorerie ordinaire de 25 000 serait extérieure à cet agrégat. Cible : 500 000 − 25 000 − 400 000 = **75 000** détenus/disponibles au SAV, 400 000 reçus au centre, 25 000 sortis avec justificatif.

**C — Indépendance :** actuel, paiement SAV 500 000 sur compte choisi ; Magasin 300 000 sur transit distinct. Après décisions 400 000 SAV et 200 000 Magasin, les vues indiquent 100 000 disponibles chacune ; le compte central augmente de 500 000 au paiement SAV puis de 200 000 à la confirmation Magasin, soit **700 000**, et le compte Magasin conserve **100 000**. Le total des **comptes de trésorerie** est 800 000. Ajouter le pseudo-solde SAV de 100 000 à ces comptes compterait 900 000 : double comptage. Cible : 100 000 SAV + 100 000 Magasin + 600 000 central = 800 000, chaque fonds dans un seul compte.

**D — Paiement électronique SAV reçu directement à la banque centrale :** actuellement la facture indique l'origine SAV ; `payments` règle la créance et le mouvement crédite le compte central choisi. L'agrégat SAV affiche aussi ce montant selon le code/nom du moyen (`ELECTRONIC` ou `CENTRAL_ACCOUNT`), puis permet un « rapprochement » sous forme de transfert administratif sans écriture. L'effectivité bancaire et la disponibilité à date ne sont pas démontrées par le paiement applicatif ; le rapprochement bancaire est un circuit séparé. Cible à arbitrer : compte bancaire réellement crédité une fois, attribution analytique SAV hors caisse espèces et sans second mouvement bancaire ; rapprochement sur relevé, puis clôture d'une obligation interne si nécessaire.

**E — Refus :** après 500 000 SAV et demande 400 000, l'actuel affiche 500 000 total, 400 000 engagés, 100 000 disponibles ; le refus ramène le disponible à **500 000**, sans nouveau mouvement. Le compte central choisi avait déjà été crédité de **500 000** au paiement. Cible : 500 000 détenus SAV, 0 réservé, 500 000 disponible, **0** au central.

## H — Registre des anomalies et risques

| Réf. et statut | Preuve / cause | Criticité et effet | Piste sans mise en œuvre |
|---|---|---|---|
| FIN-01, anomalie confirmée : SAV sans détention autonome | [POST paiement](../../../backend-node/src/modules/billing/billing.routes.ts#L139) et [calcul SAV](../../../backend-node/src/modules/workshop/sav-operations.routes.ts#L49) ; pas de compte source SAV | Élevée : attribution prématurée des espèces à une destination | Compte/mouvement source SAV par agence et mode pertinent, affectation à l'origine réelle |
| FIN-02, anomalie confirmée : confirmation SAV administrative | [Décision](../../../backend-node/src/modules/workshop/sav-operations.routes.ts#L105) ne poste aucun `treasury_transfer` ; `confirmed_treasury_transfer_id` non rempli | Élevée : réception apparente sans mouvement | Lier décision et transfert atomique après réservation et preuve de réception |
| FIN-03, anomalie confirmée : indicateur SAV non consolidable | [Agrégat](../../../backend-node/src/modules/workshop/sav-operations.routes.ts#L71) additionne des paiements déjà portés dans `treasury_movements` | Élevée : double comptage si agrégat et comptes sont sommés | Consolider uniquement des comptes de trésorerie distincts |
| FIN-04, fonctionnalité absente : dépenses opérationnelles | Aucune sortie dans routes SAV/Magasin ; [garde de compte Magasin](../../../backend-node/src/modules/treasury/treasury.service.ts#L539) | Moyenne/élevée selon usage : dépenses non représentées | Réutiliser contrôles, justificatifs et décaissement de trésorerie avec source opérationnelle |
| FIN-05, risque conditionnel : moyens bancaires/électroniques Magasin | [Reçu transit](../../../backend-node/src/modules/parts/parts-transit.service.ts#L149) puis [transfert](../../../backend-node/src/modules/parts/parts-transit.service.ts#L114) pour tous moyens | À arbitrer : divergence avec réception externe directe | Séparer détention bancaire et affectation analytique |
| FIN-06, risque conditionnel : comptabilité asynchrone ou transfert sans événement | [discover/processEvent](../../../backend-node/src/modules/accounting/accounting-integration.service.ts#L13) dépend d'activation, schéma, liaison, période ; pas d'événement `TREASURY_TRANSFER` | Élevée si GL requis instantanément ou si transfert interne doit modifier ses comptes | Vérifier schémas, config et réconciliation ; prévoir événement interne équilibré si nécessaire |
| FIN-07, insuffisance de permission | [Bouton SAV](../../../frontend/src/modules/service/SavBusinessSections.tsx) requiert `service.billing.collect` **et** `billing.payment.collect` ; backend commun requiert le second | Moyenne : habilitation SAV seule inopérante | Étudier une autorisation backend dédiée, sans donner les droits généraux de trésorerie |

## I — Registre des fonctionnalités absentes

Pas de caisse SAV financière autonome, de journal d'entrées/sorties SAV, de dépense imputée au transit SAV, de dépense imputée au transit Magasin, ni de rattachement d'une sortie opérationnelle à un achat/fournisseur depuis ces caisses. Ce sont des absences de circuit ; `treasury.disbursement.create`, `budgetExpenseDisburse`, justificatifs GED, réservations, achats et factures fournisseurs existent ailleurs et constituent des briques réutilisables. Aucune règle d'avance, de plafond ou de validation de dépense opérationnelle ne peut être inférée du code actuel.

## J — Architecture cible proposée

1. Identifier la **détention effective** par agence, moyen et compte : espèces SAV et Magasin sur comptes opérationnels distincts ; banque/mobile money sur le compte réellement crédité. Conserver le lien analytique à la facture et au service sans inventer de transfert bancaire.
2. Faire du journal `treasury_movements` la source financière unique ; conserver `payments` comme extinction de créance et `parts_transit_receipts`/équivalent SAV comme traçabilité. Solde détenu = entrées − sorties réelles ; disponible = solde détenu − réservations actives. Ne pas additionner vues analytiques et soldes de comptes.
3. À la demande de transfert, réserver les fonds identifiés. À la confirmation, débiter la source et créditer la destination **dans la même transaction**, lier `treasury_transfer_id`, lever la réservation ; refuser/annuler libère sans mouvement. Éviter la double confirmation par état verrouillé, clé unique et référence de transfert. Aucune règle « quatre yeux » obligatoire.
4. Pour les dépenses, rattacher une sortie à une demande/charge/achat ou facture fournisseur existante, au bénéficiaire, justificatif, acteur, méthode et approbation requis. Une même opération doit porter une seule dette, un seul règlement et une seule charge ; réutiliser les identifiants métier et clés d'idempotence des circuits d'achat et de trésorerie.
5. Utiliser les `accounting_schemes` et `accounting_treasury_mappings` pour créance, règlement sur compte réellement détenteur, sortie et transfert interne, avec correspondance agence et période. Ne pas créer de second grand livre. Exposer en comptabilité des soldes de comptes opérationnels et centraux séparés, plus rapprochements et événements à régulariser.

## K — Impact d'une future correction

Composants probables : formulaire/destinations de paiement, branche SAV de `billing.routes.ts`, service de flux de trésorerie, transit SAV et ses tables, transit Magasin pour moyens reçus directement au centre, vues/rapports de trésorerie, intégration comptable, RBAC et GED des dépenses. Une **migration additive** serait nécessaire pour compte source SAV, liens paiement/mouvement/transfert et réservations/dépenses ; ne pas modifier les migrations exécutées. Il faut qualifier les mappages financiers et comptables par agence/moyen, puis inventorier les factures, paiements, transferts en attente/confirmés, mouvements, écritures postées, rapprochements et archives. Aucun déplacement rétroactif automatique : un plan de reprise/régularisation documenté, sauvegardé et validé doit précéder toute action. Les anciennes écritures et pièces signées restent intactes ; les corrections éventuelles sont tracées par nouvelles opérations.

Tests futurs à prévoir **dans une mission autorisée distincte** : paiement total/partiel/acompte/crédit, espèces/banque/mobile money/chèque, destination réelle, disponibilité, dépenses et fournisseur sans doublon, concurrence, idempotence, interruption, refus/annulation, rapprochement, schémas comptables, scopes `OWN`/`AGENCY`, agence croisée et reprise historique sur MySQL isolé. Aucune de ces opérations n'a été lancée ici.

## L — Décisions du responsable du projet

1. Quels moyens sont physiquement détenus au SAV/Magasin, lesquels arrivent directement à la banque ou au portefeuille central, et à quelle date deviennent-ils disponibles ?
2. Les comptes opérationnels sont-ils uniques par agence ou distincts par nature de fonds, et quel compte comptable correspond à chaque cas ?
3. Quelles dépenses SAV/Magasin sont permises, selon quels plafonds, justificatifs et rapprochements avec achats/dettes fournisseurs ?
4. Quelle preuve déclenche la confirmation de réception, notamment pour chèque, espèces et flux électroniques déjà reçus au centre ?
5. Quelle régularisation des paiements et transferts historiques est admissible après inventaire et rapprochement, sans réécrire les archives ?
6. Quels rôles reçoivent les droits de paiement, consultation, dépense et transfert par agence avec scopes `OWN`/`AGENCY` ?

## M — Matrice de couverture et réponses aux questions

| Axe | Statut | Limite |
|---|---|---|
| AUD-FIN-01 architecture | Analysé et démontré | Paramétrage vivant inconnu |
| 02 encaissement SAV | Analysé et démontré | Réception physique externe inconnue |
| 03 encaissement Magasin | Analysé partiellement | Cas exact d'acompte avant facture et données de devis non observés |
| 04 nature des caisses | Analysé et démontré | Solde initial réel inconnu |
| 05 imputation comptable | Analysé partiellement | Comptes et schémas actifs non consultés |
| 06 soldes et disponibilités | Analysé et démontré | Soldes réels non consultés |
| 07 modes de paiement | Analysé partiellement | Liste configurée et règlement externe inconnus |
| 08 transferts | Analysé et démontré | Historique réel inconnu |
| 09 destinations | Analysé et démontré | Mappages actifs inconnus |
| 10 dépenses opérationnelles | Analysé et démontré | Politique métier non définie |
| 11 achats et fournisseurs | Analysé partiellement | Rattachement futur à arbitrer |
| 12 visibilité comptable | Analysé partiellement | Configuration et consolidation réelle non vérifiées |
| 13 intégrité et duplication | Analysé et démontré | Aucune épreuve de concurrence exécutée |
| 14 RBAC | Analysé partiellement | Affectations de rôles et scopes en base inconnus |
| 15 multi-agences | Analysé et démontré dans le code | Données réelles non consultées |
| 16 historique | Analysé partiellement | Volumes et écritures historiques inconnus |
| 17 écarts et cible | Analysé et démontré | Arbitrages métier ouverts |

**Réponses 1–14.** (1) SAV : compte de trésorerie sélectionné, immédiatement ; l'agrégat SAV n'est pas un compte. (2) Magasin direct lié à `part_sales` : compte transit Magasin ; autre facture `parts` : route ordinaire. (3) Magasin oui, SAV non. (4) SAV oui dès encaissement si destination centrale ; Magasin au transfert confirmé. (5) Les demandes réduisent le disponible calculé ; Magasin réserve des allocations, SAV n'a pas de fonds propres à réserver. (6) Non par leurs circuits. (7) Comptabilité voit les comptes de trésorerie et peut voir les caisses par modules, mais une vision consolidée correcte n'est pas démontrée. (8) Les comptes seuls peuvent éviter le doublon ; additionner l'agrégat SAV le crée. (9) Mode et destination sont mappés ; la réception externe réelle n'est pas prouvée, la classification se fonde sur le nom/code. (10) Transactions, verrous, unicités et clés limitent les répétitions ; risque de double **comptage** SAV confirmé, duplication effective de mouvements non démontrée. (11) Droits transit séparés, mais encaissement SAV dépend du droit Billing partagé et aucune dépense opérationnelle n'existe. (12) Compte source SAV, transfert réel, dépenses, comptabilité et consolidation à adapter. (13) Voir section L. (14) Inventaire, sauvegarde, migration additive et régularisation tracée après arbitrage, sans modification silencieuse des pièces/écritures.

**Verdict : AUDIT-CIRCUIT-FINANCIER-SAV-MAGASIN-LCA-01 — 17/17 AXES ANALYSÉS, DONT 7 PARTIELLEMENT DÉMONTRÉS FAUTE D'INSPECTION DES CONFIGURATIONS ET DONNÉES — ÉCARTS ET RISQUES IDENTIFIÉS — AUCUNE CORRECTION APPLIQUÉE — EN ATTENTE DES DÉCISIONS DU RESPONSABLE DU PROJET.**
