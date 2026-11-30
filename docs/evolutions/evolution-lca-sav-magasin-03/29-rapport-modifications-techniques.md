# Rapport des modifications techniques

## Existant préservé et réutilisé

Workflow SAV D02–D05, techniciens RH, catalogue Pièces, stocks, réservations SAV, achats, réceptions, factures, paiements, comptabilité, GED, paramètres fiscaux, RBAC agence, Socket.IO et runner de migrations.

## Extensions

- Migrations 140 et 141.
- Tarification et réalisation du diagnostic sans paiement préalable.
- Facture autonome et déduction figée.
- Devis et commande client Magasin.
- PDF GED du devis.
- Interfaces de recherche, disponibilité et décision.
- Événements et invalidations associés.
- Test HTTP/MySQL et assertions structurelles.
- Qualification conditionnelle passée de 109 à 110 avec activation obligatoire.

## Anomalies corrigées

L’ajout SAV d’une pièce par identifiant technique a été remplacé par le catalogue. La déduction non figée avant acceptation a été corrigée par migration additive. L’interface Magasin expose désormais recherche et refus motivé.

## Structure et impacts

Les nouvelles tables concernent uniquement le devis et la commande client de pièces. Aucune table de stock ou d’achat parallèle n’est créée. Les impacts sont limités aux routes SAV/Pièces, au service documentaire, aux écrans correspondants et aux invalidations temps réel.

## Travaux non déclarés clos

La liaison complète besoin Magasin → achat → réception → affectation → livraison, la matrice 240, les 20 parcours Chromium et la consolidation des 110 intégrations doivent être terminées avant le verdict.
