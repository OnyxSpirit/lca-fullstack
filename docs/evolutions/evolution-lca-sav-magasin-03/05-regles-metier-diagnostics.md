# Règles métier des diagnostics

## Choix tarifaire

Le choix est obligatoire avant l’ouverture opérationnelle du diagnostic. `FREE` fixe HT, taxe et TTC à zéro. `PAID` exige un HT strictement positif ; le taux, la taxe, le TTC, la devise implicite du dossier et la justification d’exonération sont calculés ou validés côté serveur. `UNKNOWN` est réservé aux historiques non requalifiés.

## Réalisation

L’absence de règlement n’empêche ni l’affectation des techniciens, ni l’ouverture, ni la réalisation, ni la conclusion. La date `diagnostic_completed_at` atteste la réalisation et non le paiement. Une clôture sans réparation conserve un motif et ne transforme pas le diagnostic en OR.

## Facturation

Seul un diagnostic `PAID` réalisé est facturable. Une contrainte unique garantit au plus une facture par diagnostic. Le diagnostic gratuit ne génère aucune facture à zéro. La facture autonome ne possède pas de `repair_order_id` et utilise les lignes, soldes, paiements, GED et traitements comptables existants.

## Déduction

Le caractère déductible est une condition commerciale. À l’émission du devis de réparation, le montant HT déductible est figé. La déduction est bornée au sous-total HT de la réparation, apparaît comme une réduction distincte et ne peut être appliquée qu’à l’OR issu du diagnostic. Elle n’efface ni une facture de diagnostic ni un paiement déjà enregistré.

## Immuabilité

Les snapshots tarifaires acceptés ne sont pas réécrits par les changements ultérieurs de paramètres fiscaux. Les PDF archivés sont relus depuis leur clé GED stable. Les historiques `UNKNOWN` restent inchangés.
