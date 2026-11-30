# Rapport des devis SAV

Le moteur de chiffrage SAV existant est conservé. Les lignes main-d’œuvre et pièces, la validation D04, l’émission D05, le refus et l’acceptation restent dans `service_diagnostics`. L’acceptation continue de créer un OR unique et la demande interne de pièces suit le parcours Magasin/SAV existant.

L’évolution supprime uniquement le couplage UX entre catalogue et identifiant technique : l’utilisateur recherche par référence ou désignation, voit le stock disponible et peut chiffrer une quantité supérieure au disponible. Aucune réservation ni mouvement n’est créé pendant la recherche, l’ajout, la validation ou l’émission.

La disponibilité affichée est informative. Le PDF ne doit pas la présenter comme une garantie de livraison. Après acceptation seulement, les mécanismes existants déterminent réservations, manquants, demandes internes, achats et remises partielles.

La non-régression doit encore démontrer séparément stock suffisant, partiel et nul, puis OR automatique, demande interne, réception et livraison atelier dans les scénarios SAV-01 à SAV-08 et CHR-10 à CHR-13.

## Reprise du 30 novembre 2026

Le défaut de préremplissage du prix catalogue D04 a été reproduit par le lint. La correction lit le champ HT déjà mappé par le catalogue. Les parcours SAV de chiffrage aux trois niveaux de stock restent suivis dans CHR-10 à CHR-13.

Un devis SAV a été émis avec quatre pièces d’une référence sans ligne de stock. Une course d’acceptation sur un devis distinct a renvoyé une création et un rejeu avec le même OR en OR01. Le contrôle des stocks partiel et suffisant et la livraison atelier demeurent ouverts. [Journal](preuves/reprise-2026-11-30/diagnostics-http.log)

## Seconde reprise du 30 novembre 2026

CHR-10, CHR-11 et CHR-12 ont émis des devis SAV depuis D04/D05 avec six, deux et zéro pièces disponibles pour quatre demandées. Chromium constate un prix prérempli de 25 000 XAF HT et MySQL confirme l’absence de sortie ou de réservation. [Captures et états SQL](preuves/cloture-tls-2026-11-30/chromium/).
