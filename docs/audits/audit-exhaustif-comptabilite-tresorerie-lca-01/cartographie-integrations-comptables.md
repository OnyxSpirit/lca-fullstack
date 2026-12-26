# Cartographie des intégrations comptables

Source : `backend-node/src/modules/accounting/accounting-integration.service.ts` (état du 23 décembre 2026), routes métier et migrations 119–123, 172–183. Les types d'événements ci-dessous sont effectivement recherchés par `discover()` ; **l'écriture n'est produite que si un schéma actif, des comptes, un journal, un exercice et une période compatibles existent**. Les comptes définitifs restent à paramétrer par LCA. Les événements sont dédupliqués par `source_key`, verrouillés et historisés dans `accounting_integration_events` et `accounting_integration_attempts`.

```mermaid
flowchart LR
  A[Opération métier et pièce] --> B[Découverte périodique]
  B --> C[Événement comptable unique]
  C --> D{Schéma, liaison et période valides ?}
  D -- Oui --> E[Écriture équilibrée et numérotée]
  D -- Non --> R[REGULARIZE ou FAILED, puis reprise]
  E --> F[Journaux, grand livre, balances]
  F --> G[Contrôles et clôture périodique]
  G --> H[Clôture annuelle et report bloqués]
  F --> I[Exports grand livre, balances, journaux]
  I --> J[États réglementaires à définir]
```

| Module source | Opération métier | Événement | Déclencheur et données principales | Schéma/écriture | Trésorerie | Budget | Statut et lacune |
|---|---|---|---|---|---|---|---|
| Ventes, SAV, Magasin | Facture client émise | `INVOICE_ISSUED` | Facture émise ; total, net HT, taxe, nature VN/VO et ventilation des lignes | Schéma vente selon nature et type de facture ; créance/produit/taxe selon paramétrage | Aucune entrée par simple émission | — | Producteur présent ; schémas réels à valider |
| Facturation | Paiement client confirmé | `PAYMENT_CONFIRMED` | Paiement confirmé lié au mouvement `POSTED` ; montant et compte financier | Schéma encaissement ; dette client apurée selon comptes | Entrée réelle déjà enregistrée | — | Producteur présent, dédoublonnage par paiement |
| Facturation | Paiement annulé | `PAYMENT_CANCELLED` | Annulation et mouvement de compensation | Contrepassation de l'écriture d'origine | Compensation financière | — | Producteur présent ; ordre de reprise à qualifier |
| Facturation | Avoir client | `CREDIT_NOTE_ISSUED` | Avoir émis et ventilé par nature économique | Écriture inverse selon ventilation HT/taxe | Aucun remboursement implicite | — | Producteur présent ; refus si ventilation absente |
| Facturation | Remboursement client | `PAYMENT_REFUNDED` | Remboursement et mouvement financier | Schéma remboursement | Sortie réelle | — | Producteur présent |
| Fournisseurs | Facture validée | `SUPPLIER_INVOICE_VALIDATED` | Référence fournisseur, total, HT, taxe, type d'achat | Dette fournisseur et charge/stock/actif selon schéma | Aucun paiement implicite | Dépense associée possible | Producteur présent ; nature finale à paramétrer |
| Fournisseurs | Avoir validé | `SUPPLIER_CREDIT_VALIDATED` | Avoir et ventilation des lignes | Contrepassation/ajustement de la dette | Aucun remboursement implicite | Impact selon workflow | Producteur présent ; refus si ventilation absente |
| Fournisseurs | Paiement | `SUPPLIER_PAYMENT_POSTED` | Décaissement budgétaire lié à facture validée et mouvement financier | Apurement de dette | Sortie réelle | Consommation du paiement | Producteur présent ; évite la voie budgétaire générique |
| RH | Rémunération validée | `HR_REMUNERATION_VALIDATED` | Brut, net, cotisations employeur/salarié, retenues | Dette salariale/sociale et charge selon schéma | Aucune sortie par validation | Engagement distinct | Producteur présent ; cohérence de montants contrôlée |
| RH | Rémunération payée | `HR_REMUNERATION_PAYMENT_POSTED` | Décaissement lié à rémunération validée et mouvement | Apurement de dette salariale ; exige reconnaissance préalable | Sortie réelle | Dépense budgétaire | Producteur présent |
| RH cotisations | Cotisations réglées | `HR_SOCIAL_PAYMENT_POSTED` | Obligation sociale liée à rémunération et décaissement | Apurement de dette sociale ; exige reconnaissance préalable | Sortie réelle | Dépense budgétaire | Producteur présent ; organismes et taux à valider |
| Budget | Décaissement autonome | `BUDGET_DISBURSEMENT_POSTED` | Décaissement sans facture fournisseur, rémunération ou obligation sociale liée | Schéma générique selon nature | Sortie réelle | Consommation | Producteur présent ; contrôle anti-double source |
| Caisses SAV/Magasin | Départ, réception ou annulation de transfert | `OPERATIONAL_TRANSFER_*` | Mouvement de transit effectif, domaine, compte et transfert | Comptes de transit opérationnel selon mapping | Source/destination selon étape | — | Producteur présent ; conservation multi-états à requalifier |
| Caisses SAV/Magasin | Dépense opérationnelle | `OPERATIONAL_EXPENSE_POSTED` | Dépense et mouvement `POSTED` | Charge ou contrepartie selon schéma | Sortie de caisse opérationnelle | Selon source | Producteur présent |
| Caisses SAV/Magasin | Retour de fonds | `OPERATIONAL_RECOVERY_OUT/IN` | Mouvements liés aux reprises de transit | Schéma de retour selon sens | Deux étapes de transfert | — | Producteur présent ; comptage unique à requalifier |
| Trésorerie | Mouvement manuel | `TREASURY_MANUAL_POSTED` | Mouvement `POSTED`, hors transferts et sources déjà comptées | Schéma manuel entrée/sortie | Mouvement préexistant | — | Producteur présent ; exclusion de doubles sources |
| Stock interne RH | Acquisition valorisée | Pas d'événement automatique générique dédié | Mouvement d'entrée qualifié `EXPENSE`, `STOCK` ou `FIXED_ASSET` | Lien à une écriture manuelle ou facture fournisseur déjà comptabilisée | Paiement fournisseur distinct | Selon acquisition | Liaison explicite présente ; qualification humaine requise |
| Immobilisations | Dotation | Préparation d'écriture par échéance | Échéancier puis `prepareInstallment()` | Brouillon débit charge / crédit amortissement, poste séparé | — | — | Présent ; durée, méthode et comptes à valider |
| RH patrimoine | Affectation/retour d'article à employé | Aucun événement comptable dédié trouvé | Gestion quantitative `internal_stock_assignments` | Pas de lien direct à une fiche immobilisation individuelle | — | — | À arbitrer selon nature de l'actif ; traçabilité patrimoniale partielle |

## Paramètres et erreurs

- Le worker appelle `discover()` puis traite `PENDING` et `FAILED` échus ; `REGULARIZE` attend une action autorisée. La route de relance accepte les événements en attente, en échec ou à régulariser. L'unicité `source_key` est imposée en MySQL.
- Les événements non `XAF` sont explicitement refusés sans taux de change validé. Ce refus protège l'intégrité mais rend l'intégration automatique multidevise indisponible.
- Une facture historique sans nature VN/VO, un avoir non ventilé, une rémunération incohérente ou une période fermée n'est pas comptabilisé silencieusement.
- Le budget prévisionnel, la réservation et l'approbation de dépense ne sont pas des mouvements de trésorerie ni des charges automatiques. Le décaissement effectif ou la facture validée déclenche les flux correspondants.
- La chaîne s'arrête aujourd'hui aux exports et contrôles périodiques : bilan réglementaire, compte de résultat, flux et annexes ne sont pas générés ; clôture annuelle et report à nouveau restent bloqués.

## Risques transversaux

Le grand livre présente un solde progressif calculé sans filtre d'agence dans sa sous-requête (`AUD-CPT-01`). La préparation de clôture périodique ne couvre que l'agence active, sans cibler la période demandée, puis la fermeture ne recalcule pas les contrôles (`AUD-CLO-01`). Ces constats concernent la cohérence de toute la chaîne, même si les producteurs d'événements et l'écriture automatique sont présents.
