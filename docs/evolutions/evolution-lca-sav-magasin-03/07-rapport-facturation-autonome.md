# Rapport de facturation autonome

La facture autonome réutilise `invoices` et `invoice_items`. La migration 140 ajoute une FK nullable `service_diagnostic_id` et une unicité dédiée ; elle ne crée ni table de facture parallèle ni moteur de numérotation concurrent.

La route d’émission vérifie le scope agence, le mode payant et la réalisation. Sous transaction, elle verrouille le diagnostic, relit une facture existante puis crée l’en-tête et la ligne. Deux requêtes concurrentes ont produit exactement une facture : une réponse de création et une réponse idempotente.

La preuve HTTP/MySQL confirme une facture sans OR, total et solde de 29 500, ainsi qu’une archive PDF GED. Le diagnostic gratuit est refusé avec un conflit métier. Les paiements et écritures restent hors de cette route et suivent les mécanismes de facturation existants.

La qualification comptable complète et l’encaissement navigateur restent des preuves distinctes à joindre avant verdict.

## Reprise du 30 novembre 2026

L’assertion SQL du test 29 porte sur une facture unique, sans OR, avec total et solde de 29 500 XAF. La facture archivée confirme le document mais révèle un écart TTC sur la ligne, corrigé dans la projection des futures éditions. [TAP MySQL, sous-test 29](preuves/integrations-final3/journaux/integrations-sans-wss.log#L650).

La route refuse la facture du diagnostic tarifé avant réalisation. Deux cas distincts confirment ensuite l’émission sans OR après refus du devis ou clôture sans réparation. [Journal](preuves/reprise-2026-11-30/diagnostics-http.log)

## Seconde reprise du 30 novembre 2026

CHR-05 a refusé le devis motivé dans l’écran Devis SAV puis émis la facture autonome depuis Diagnostics SAV. Le SQL confirme un diagnostic refusé, une créance de 29 500 XAF et un OR nul. [Journal](preuves/cloture-tls-2026-11-30/CHR-05-final.log).
