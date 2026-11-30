# Rapport réceptions, livraisons et reliquats

Le module Achats sait réceptionner une commande fournisseur en plusieurs étapes. Chaque réception augmente le stock réel, crée un mouvement `purchase`, met à jour la quantité reçue et conserve le reliquat fournisseur. Une pièce ne devient donc disponible qu’après réception effective.

Le parcours SAV existant possède demandes internes, réservations, bons de remise, réception atelier, retours et mouvements. Il est conservé sans adaptation structurelle dans cette évolution.

Pour le devis Magasin, la commande client porte `quantity_ordered`, `quantity_reserved`, `quantity_received` et `quantity_delivered`, ainsi que des statuts partiels. Ces champs seuls ne constituent cependant pas une preuve de livraison. Les routes d’affectation et de sortie, les mouvements physiques, la facture commerciale et les reliquats doivent être vérifiés ensemble.

Les scénarios de réception totale, partielle, en plusieurs étapes, puis livraison partielle et complémentaire restent ouverts tant que leurs preuves HTTP/MySQL et Chromium ne sont pas enregistrées.
