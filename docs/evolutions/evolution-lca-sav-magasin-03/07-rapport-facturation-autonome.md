# Rapport de facturation autonome

La facture autonome réutilise `invoices` et `invoice_items`. La migration 140 ajoute une FK nullable `service_diagnostic_id` et une unicité dédiée ; elle ne crée ni table de facture parallèle ni moteur de numérotation concurrent.

La route d’émission vérifie le scope agence, le mode payant et la réalisation. Sous transaction, elle verrouille le diagnostic, relit une facture existante puis crée l’en-tête et la ligne. Deux requêtes concurrentes ont produit exactement une facture : une réponse de création et une réponse idempotente.

La preuve HTTP/MySQL confirme une facture sans OR, total et solde de 29 500, ainsi qu’une archive PDF GED. Le diagnostic gratuit est refusé avec un conflit métier. Les paiements et écritures restent hors de cette route et suivent les mécanismes de facturation existants.

La qualification comptable complète et l’encaissement navigateur restent des preuves distinctes à joindre avant verdict.
