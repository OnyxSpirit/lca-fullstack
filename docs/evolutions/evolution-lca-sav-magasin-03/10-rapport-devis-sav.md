# Rapport des devis SAV

Le moteur de chiffrage SAV existant est conservé. Les lignes main-d’œuvre et pièces, la validation D04, l’émission D05, le refus et l’acceptation restent dans `service_diagnostics`. L’acceptation continue de créer un OR unique et la demande interne de pièces suit le parcours Magasin/SAV existant.

L’évolution supprime uniquement le couplage UX entre catalogue et identifiant technique : l’utilisateur recherche par référence ou désignation, voit le stock disponible et peut chiffrer une quantité supérieure au disponible. Aucune réservation ni mouvement n’est créé pendant la recherche, l’ajout, la validation ou l’émission.

La disponibilité affichée est informative. Le PDF ne doit pas la présenter comme une garantie de livraison. Après acceptation seulement, les mécanismes existants déterminent réservations, manquants, demandes internes, achats et remises partielles.

La non-régression doit encore démontrer séparément stock suffisant, partiel et nul, puis OR automatique, demande interne, réception et livraison atelier dans les scénarios SAV-01 à SAV-08 et CHR-10 à CHR-13.
