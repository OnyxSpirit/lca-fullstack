# Rapport de déduction des frais de diagnostic

La déduction est facultative et exprimée en HT. La migration 140 porte le lien unique entre OR et diagnostic ; la migration additive 141 fige `quoted_diagnostic_deduction_ht` sur le diagnostic à l’émission du devis.

Le devis présente le sous-total, la déduction, la base taxable, la TVA et le total. À l’acceptation, l’OR conserve la source et le montant. À la facture finale, le serveur applique `min(snapshot, sous-total réel)` afin d’interdire un total négatif ou une déduction supérieure aux réparations.

Cette réduction ne dépend pas du statut de paiement de la facture diagnostic : un montant réglé reste une recette enregistrée et la réduction commerciale demeure visible sur la réparation. Aucune route ne crée un remboursement implicite.

Les assertions statiques couvrent l’unicité, le snapshot et le bornage. Les variantes déjà réglé, non réglé, modification du devis et concurrence doivent figurer séparément dans la matrice HTTP/MySQL et Chromium.

## Reprise du 30 novembre 2026

Le fait que le diagnostic du test 29 soit marqué déductible prépare une facture autonome. Ce test ne constate aucune déduction sur une facture d’OR. Les exemples réglé, partiellement réglé et non réglé restent à exécuter sur la chaîne SAV.

Le test HTTP/MySQL conserve la créance de 29 500 XAF pour un diagnostic non réglé et fige 25 000 XAF HT de déduction sur le devis et l’OR. Sur une réparation chiffrée à 10 000 XAF HT, la déduction est plafonnée à ce montant et le TTC est nul. Les variantes déjà réglé, partiellement réglé, et la facturation finale de l’OR restent ouvertes. [Journal](preuves/reprise-2026-11-30/diagnostics-http.log)

## Seconde reprise du 30 novembre 2026

Les nouveaux scénarios DED-003 à DED-005 vérifient le diagnostic réglé, partiellement réglé et indépendant. Dans le cas partiellement réglé, 10 000 XAF encaissés sur 29 500 laissent 19 500 dus, avec une déduction OR de 25 000 XAF HT. La facture définitive d’OR et les régularisations de déduction demeurent à qualifier. [Preuves SQL et HTTP](preuves/cloture-tls-2026-11-30/deduction.tap).
