# Rapport des disponibilités de stock

## Définitions

- Physique : quantité réellement réceptionnée et non sortie.
- Réservé : engagement existant sur une quantité physique.
- Disponible : `max(physique - réservé, 0)`.
- Demandé : quantité commerciale du devis.
- Manquant : `max(demandé - disponible, 0)`.

Ces valeurs ne sont jamais confondues. La création ou émission d’un devis n’écrit ni `part_stocks`, ni `part_reservations`, ni `part_movements`. L’acceptation identifie un besoin mais ne fabrique aucune entrée ou sortie.

Le détail Magasin présente les quatre quantités et qualifie la situation comme disponible, partielle ou indisponible. Le sélecteur SAV affiche le disponible au moment de la consultation sans promettre la date de livraison.

Le scénario HTTP/MySQL à stock nul a obtenu disponible zéro et manquant quatre, tout en émettant et acceptant normalement le devis. Les cas de stock partiel et de réservations concurrentes restent à individualiser dans la matrice finale.
