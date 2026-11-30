# Rapport des approvisionnements

Les commandes fournisseur et leurs réceptions restent gérées par les routes historiques `purchase-orders`. L’évolution ne crée pas automatiquement une commande fournisseur à l’acceptation d’un devis. Elle crée un besoin exploitable porté par la commande client et ses lignes, avec quantité commandée, réservée, reçue et livrée.

Le test d’acceptation vérifie explicitement qu’aucune ligne `purchase_orders` n’est créée. Le choix du fournisseur, le prix d’achat, la date attendue, l’envoi, la confirmation et les réceptions partielles restent des actions d’un utilisateur habilité dans le module Achats.

La traçabilité détaillée entre ligne de besoin Magasin et ligne de commande fournisseur doit être démontrée avant clôture. Tant que l’affectation, les réceptions et le reliquat ne sont pas qualifiés de bout en bout, ce rapport ne prononce pas la conformité d’APPRO-03 à APPRO-06.
