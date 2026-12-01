# Réserves SAV et Magasin

Les preuves du correctif Global 04 complètent celles de SAV Magasin 03 sur les remises. En SAV, la recette a démontré la remise au devis, la reprise dans l’ordre de réparation, la remise supplémentaire avec rejeu et la déduction indépendante du diagnostic sur la facture. Au Magasin, la recette a rapproché devis, vente directe, facture et réservations. [Preuves financières](24-rapport-integrite-financiere.md)

CHR-13 et CHR-17 à 19 ont réussi. Avec les 16 parcours déjà validés, la recette Chromium historique atteint 20 sur 20. [Rapport Chromium historique](../../evolutions/evolution-lca-sav-magasin-03/24-rapport-recette-chromium.md) · [Journal CHR-13](preuves/chromium-chr13-travaux/execution.log) · [Journal CHR-17](preuves/chromium-chr17-cache/execution.log) · [Journal CHR-18](preuves/chromium-chr18/execution.log) · [Journal CHR-19](preuves/chromium-chr19-cloture/execution.log)

Sur les sources courantes, la recette finance a confirmé la facture autonome, son apparition en A2 par WSS, l’absence d’événement et de facture en B1, le solde partiel de 19 500 FCFA puis le solde nul avec transfert confirmé. La recette agence a confirmé l’actualisation sans rechargement en A2, le changement d’agence et le cloisonnement de B1. [Finance](preuves/chromium-finance-https-valide/execution.log) · [Agences](preuves/chromium-agence-https-valide/execution.log)

Pour CHR-17, l’action « Commander pour ce besoin » préremplit l’achat fournisseur et rattache sa ligne à la commande client. Après correction de la quantité saisie et du rafraîchissement du devis à la réception, Chromium a vérifié quatre unités affectées, reçues puis réservées. La première livraison d’une unité a laissé un reliquat de trois. La seconde a soldé la commande. Les quantités reçues et livrées ont été relues en MySQL. [Journal CHR-17](preuves/chromium-chr17-cache/execution.log) · [État livré](preuves/chromium-chr17-cache/CHR-17-livre.png)

CHR-18 a soumis simultanément, depuis deux pages Chromium, une réservation atelier et une réservation Magasin sur les mêmes quatre unités. MySQL confirme une seule réservation, quatre unités physiques et quatre réservées. Les réponses 201 et 409 ont laissé une seule ligne d’achat et un seul mouvement physique, celui de la réception. [Journal CHR-18](preuves/chromium-chr18/execution.log)

CHR-13 a vérifié l’acceptation du devis, la création automatique de l’OR et de sa demande interne, l’achat puis la réception de la référence demandée, et la remise des quatre unités à l’atelier. Le contrôleur réserve désormais les pièces d’un OR reçu en préparation OR01 si l’acceptation client est présente. L’ouverture des travaux a conduit à OR02 dans Chromium et en base. [Journal CHR-13](preuves/chromium-chr13-travaux/execution.log)

Les critères de clôture demeurent ceux des matrices originales. [Verdict historique](../../evolutions/evolution-lca-sav-magasin-03/30-verdict-final.md)
