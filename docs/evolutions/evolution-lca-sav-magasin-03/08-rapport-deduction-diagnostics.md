# Rapport de déduction des frais de diagnostic

La déduction est facultative et exprimée en HT. La migration 140 porte le lien unique entre OR et diagnostic ; la migration additive 141 fige `quoted_diagnostic_deduction_ht` sur le diagnostic à l’émission du devis.

Le devis présente le sous-total, la déduction, la base taxable, la TVA et le total. À l’acceptation, l’OR conserve la source et le montant. À la facture finale, le serveur applique `min(snapshot, sous-total réel)` afin d’interdire un total négatif ou une déduction supérieure aux réparations.

Cette réduction ne dépend pas du statut de paiement de la facture diagnostic : un montant réglé reste une recette enregistrée et la réduction commerciale demeure visible sur la réparation. Aucune route ne crée un remboursement implicite.

Les assertions statiques couvrent l’unicité, le snapshot et le bornage. Les variantes déjà réglé, non réglé, modification du devis et concurrence doivent figurer séparément dans la matrice HTTP/MySQL et Chromium.
