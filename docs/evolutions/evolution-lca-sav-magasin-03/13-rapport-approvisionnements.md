# Rapport des approvisionnements

Les commandes fournisseur et leurs réceptions restent gérées par les routes historiques `purchase-orders`. L’évolution ne crée pas automatiquement une commande fournisseur à l’acceptation d’un devis. Elle crée un besoin exploitable porté par la commande client et ses lignes, avec quantité commandée, réservée, reçue et livrée.

Le test d’acceptation vérifie explicitement qu’aucune ligne `purchase_orders` n’est créée. Le choix du fournisseur, le prix d’achat, la date attendue, l’envoi, la confirmation et les réceptions partielles restent des actions d’un utilisateur habilité dans le module Achats.

La traçabilité détaillée entre ligne de besoin Magasin et ligne de commande fournisseur doit être démontrée avant clôture. Tant que l’affectation, les réceptions et le reliquat ne sont pas qualifiés de bout en bout, ce rapport ne prononce pas la conformité d’APPRO-03 à APPRO-06.

## Reprise du 30 novembre 2026

Le test 29 a créé un achat manuel de deux unités affectées à une ligne de commande client demandant quatre unités. La réception augmente de deux le stock et la quantité reçue sur cette ligne. La concurrence d’affectation et les annulations demandent des preuves complémentaires. [TAP MySQL, sous-test 29](preuves/integrations-final3/journaux/integrations-sans-wss.log#L650).

## Seconde reprise du 30 novembre 2026

Un deuxième achat a couvert les deux pièces restantes. Deux requêtes concurrentes ont renvoyé HTTP 201 et 409. Les deux réceptions ont ensuite porté la quantité reçue de deux à quatre. Le formulaire fournisseur courant envoie la référence et la quantité, sans identifiant d’affectation à une ligne client. La qualification de cette affectation est donc démontrée en HTTP/MySQL, et le parcours intégral depuis l’interface reste ouvert. [Rejeu](preuves/cloture-tls-2026-11-30/reliquat-apres.log).

Le calcul final compte les réservations, les quantités attendues et la part déjà reçue encore disponible. Un cas de stockage indépendant et de réception partielle a confirmé la garde HTTP 409 contre l’achat excédentaire. Le [rejeu final](preuves/cloture-tls-2026-11-30/reliquat-final.log) conserve le comportement du reliquat complet.
