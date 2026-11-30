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

## Reprise du 30 novembre 2026

Le scénario archivé établit la tarification gratuite et payante, mais place le diagnostic payant en état réalisé par fixture SQL. La transition utilisateur D03/D04 et la clôture sans réparation restent à démontrer.

La reprise exerce l’affectation RH, l’ouverture et la réalisation payante par HTTP. Le passage D04 est confirmé en SQL avec zéro facture au moment de la réalisation. [Journal](preuves/reprise-2026-11-30/diagnostics-http.log)

## Seconde reprise du 30 novembre 2026

Rejeu à travers HTTPS pour CHR-01, CHR-03 et CHR-04. Le tarif gratuit puis l’ouverture et la conclusion ont aussi été observés dans une seconde session de même agence. [Journal WSS et navigateur](preuves/cloture-tls-2026-11-30/chromium-wss.log).
