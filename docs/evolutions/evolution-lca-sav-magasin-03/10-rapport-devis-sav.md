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

### Qualification complémentaire Global 04

Le scénario de recette a appliqué deux remises de ligne et une remise globale sur un devis SAV, puis a transmis le résultat à l’OR accepté. Une remise supplémentaire de 27 900 FCFA appliquée au réel facturable a laissé les lignes du devis intactes. [Trace HTTP et SQL](../../corrections/correctif-qualification-lca-global-04/preuves/http-remises-sav-final.log)

Le devis mixte de DED-012 confirme sur MySQL le transfert d’une unité de main-d’œuvre à 50 000 XAF et d’une pièce en rupture à 25 000 XAF vers l’ordre de réparation. Le test a constaté zéro ligne de stock, zéro mouvement et zéro ligne d’achat pour la pièce après acceptation. Ce parcours est déjà compté au titre de la déduction dans la matrice. [Journal du transfert et des effets en base](preuves/reprise-2026-11-30/deduction-transfert-main-oeuvre.tap#L21)

## Transitions du devis et consultation du document

| Cas | Action | Résultat vérifié | Preuve |
| --- | --- | --- | --- |
| SAV-009 | Valider un chiffrage de réparation vide après réalisation du diagnostic | HTTP 409, étape D04 conservée et aucun numéro de devis | [Journal](preuves/reprise-2026-11-30/sav-devis-vide.tap#L1) |
| SAV-010 | Accepter un chiffrage avant son émission | HTTP 409, D04 conservé, aucun devis émis ni ordre créé | [Journal](preuves/reprise-2026-11-30/sav-acceptation-avant-emission.tap#L2) |
| SAV-011 | Refuser un chiffrage avant son émission | HTTP 409, D04 conservé, aucun numéro de devis ni ordre créé | [Journal](preuves/reprise-2026-11-30/sav-refus-avant-emission.tap#L3) |
| SAV-012 | Refuser un devis émis sans motif | HTTP 400, devis émis et numéro conservés, aucun OR créé | [Journal](preuves/reprise-2026-11-30/sav-refus-sans-motif.tap#L4) |
| SAV-013 | Rejouer l’émission d’un devis SAV émis | HTTP 200, numéro et montants conservés | [Journal](preuves/reprise-2026-11-30/sav-rejeu-emission.tap#L5) |
| SAV-014 | Refuser un devis SAV après acceptation | HTTP 409, statut accepté et même ordre de réparation conservés | [Journal](preuves/reprise-2026-11-30/sav-refus-tardif.tap#L6) |
| SAV-015 | Rejouer l’acceptation après réponse de création de l’OR | HTTP 200, statut accepté et même identifiant d’ordre de réparation | [Journal](preuves/reprise-2026-11-30/sav-rejeu-acceptation.tap#L7) |
| SAV-016 | Demander une nouvelle émission après acceptation | HTTP 409, numéro du devis et identifiant de l’OR conservés | [Journal](preuves/reprise-2026-11-30/sav-emission-apres-acceptation.tap#L8) |
| SAV-017 | Demander le document avant émission du devis | HTTP 409, document indisponible | [Journal](preuves/reprise-2026-11-30/sav-document-avant-emission.tap#L4) |
| SAV-018 | Valider le chiffrage avant de demander l’émission | HTTP 200, étape D05 enregistrée et aucun numéro de devis avant l’émission | [Journal](preuves/reprise-2026-11-30/sav-validation-sans-emission.tap#L5) |
| SAV-019 | Tenter d’accepter un devis après refus motivé | HTTP 409, refus conservé et aucun OR créé | [Journal](preuves/reprise-2026-11-30/sav-acceptation-apres-refus.tap#L11) |
