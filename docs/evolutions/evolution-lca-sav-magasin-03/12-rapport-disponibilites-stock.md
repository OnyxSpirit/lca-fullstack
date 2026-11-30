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

## Reprise du 30 novembre 2026

La preuve à stock nul porte sur une référence créée au catalogue sans stock, avec zéro disponible et quatre manquantes. L’absence de mouvement au stade du devis et la concurrence entre besoins SAV et Magasin demandent des assertions dédiées.

Après émission, les deux nouvelles références présentent respectivement 6 disponibles et 0 manquant, puis 2 disponibles et 2 manquantes. Aucun mouvement physique n’a été constaté pour ces références. [Journal](preuves/reprise-2026-11-30/magasin-http.log)

## Seconde reprise du 30 novembre 2026

Les essais navigateur distinguent six disponibles pour quatre demandées, deux disponibles et deux manquantes, puis zéro disponible et quatre manquantes. La création et l’émission ne produisent aucune sortie dans les six variantes SAV/Magasin. [Journaux et captures](preuves/cloture-tls-2026-11-30/chromium/).
