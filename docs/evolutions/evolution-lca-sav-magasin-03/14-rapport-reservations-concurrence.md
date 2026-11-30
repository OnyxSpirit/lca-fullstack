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

## Reprise du 30 novembre 2026

Une réservation de deux unités après réception renvoie HTTP 201. Deux sorties d’une unité consomment le stock et la réservation. La course documentée pour la facture utilise un même jeton et ne couvre pas deux opérateurs distincts. [TAP MySQL, sous-test 29](preuves/integrations-final3/journaux/integrations-sans-wss.log#L650).

## Seconde reprise du 30 novembre 2026

Le verrou de besoin existant protège la concurrence sur l’achat du reliquat testé. La réservation cumulée inclut les unités livrées. Une réservation supplémentaire du reliquat est possible après le correctif, sous réserve du stock physique disponible. La course entre les deux modules sur un même stock reste à qualifier. [Concurrence et soldes](preuves/cloture-tls-2026-11-30/reliquat-apres.log).
