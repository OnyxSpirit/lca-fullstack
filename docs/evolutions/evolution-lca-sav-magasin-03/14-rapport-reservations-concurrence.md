# Rapport réservations et concurrence

## Protections présentes

- Unicité facture par diagnostic.
- Unicité OR par décision de diagnostic existante.
- Unicité commande client par devis Magasin.
- Clés d’idempotence pour création du devis et opérations logistiques existantes.
- Verrous `FOR UPDATE` avant décision et création des objets dérivés.
- Contraintes empêchant quantités négatives et livraison supérieure à la commande.

## Résultats ciblés

Deux acceptations concurrentes du même devis Magasin ont renvoyé une création et un rejeu, avec une seule commande client. Deux facturations concurrentes du même diagnostic ont produit une seule facture. Aucun achat fournisseur n’a été créé par ces courses.

## Réserves de qualification

La concurrence entre besoins SAV et Magasin sur un même disponible, l’affectation d’une réception partielle et la prévention d’une double commande doivent encore être exécutées avec les mécanismes d’approvisionnement complets. Aucune réussite ne sera déduite des seules contraintes d’unicité périphériques.
