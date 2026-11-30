# Rapport réceptions, livraisons et reliquats

Le module Achats sait réceptionner une commande fournisseur en plusieurs étapes. Chaque réception augmente le stock réel, crée un mouvement `purchase`, met à jour la quantité reçue et conserve le reliquat fournisseur. Une pièce ne devient donc disponible qu’après réception effective.

Le parcours SAV existant possède demandes internes, réservations, bons de remise, réception atelier, retours et mouvements. Il est conservé sans adaptation structurelle dans cette évolution.

Pour le devis Magasin, la commande client porte `quantity_ordered`, `quantity_reserved`, `quantity_received` et `quantity_delivered`, ainsi que des statuts partiels. Ces champs seuls ne constituent cependant pas une preuve de livraison. Les routes d’affectation et de sortie, les mouvements physiques, la facture commerciale et les reliquats doivent être vérifiés ensemble.

Les scénarios de réception totale, partielle, en plusieurs étapes, puis livraison partielle et complémentaire restent ouverts tant que leurs preuves HTTP/MySQL et Chromium ne sont pas enregistrées.

## Reprise du 30 novembre 2026

La réception intégrale de l’achat de deux unités ne couvre que la moitié du besoin client de quatre. Deux livraisons unitaires laissent le stock physique et réservé à zéro et deux mouvements sont comptés. Le test ne relit pas explicitement le reliquat client final. [TAP MySQL, sous-test 29](preuves/integrations-final3/journaux/integrations-sans-wss.log#L650).

## Seconde reprise du 30 novembre 2026

Le reliquat est passé de deux à zéro après une réception fractionnée et une livraison complémentaire. Une tentative de sortie utilisant une réservation consommée est refusée. Le stock physique et réservé vaut zéro à la clôture. [Rejeu intégral](preuves/cloture-tls-2026-11-30/reliquat-apres.log).
