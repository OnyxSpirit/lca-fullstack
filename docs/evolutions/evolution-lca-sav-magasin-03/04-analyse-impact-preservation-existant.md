# Analyse d’impact et préservation de l’existant

## Périmètre modifié

- `workshop.routes.ts` : tarification, clôture, facture et déduction du diagnostic.
- `part-sales.routes.ts` : devis et commande client Magasin.
- service documentaire : enregistrement du type de devis Magasin.
- écrans Diagnostics et Pièces : saisie métier, disponibilité et décisions.
- bootstrap frontend : invalidations temps réel des nouvelles ressources.
- migrations 140 et 141 : schéma et permissions additives.
- qualification conditionnelle : passage contrôlé de 109 à 110 activations.

## Périmètre explicitement préservé

Le moteur de migrations, les migrations exécutées 001–139, le moteur fiscal, la numérotation et les tables de facturation existantes, les paiements, la comptabilité, les commandes fournisseur, les réceptions, les mouvements, les réservations SAV, les retours, la GED et Socket.IO ne sont pas remplacés.

## Impacts surveillés

- Une facture de diagnostic ne doit pas être confondue avec une facture de réparation.
- La déduction réduit le HT de réparation une seule fois et ne rembourse pas implicitement un paiement antérieur.
- Le stock affiché lors d’un devis est indicatif ; seuls réservation, réception et livraison modifient les engagements ou quantités physiques.
- Une décision concurrente doit produire une seule facture, un seul OR ou une seule commande client selon le parcours.
- Toutes les lectures et écritures demeurent bornées par l’agence active et les permissions persistées.

## Méthode de non-régression

Les changements sont qualifiés par tests statiques ciblés, build TypeScript, HTTP/MySQL 8.4, concurrence, PDF/GED, suite globale et intégrations conditionnelles. Les parcours navigateur et la matrice spécifique sont suivis séparément ; aucun total historique n’est recyclé artificiellement.

## Reprise du 30 novembre 2026

Les corrections affectent le préremplissage D04 et le rendu des futures factures contenant une ligne de diagnostic autonome. Les prix, taxes et montants persistés continuent d’utiliser leurs contrats existants. Le journal historique et les archives GED ont été conservés.

## Seconde reprise du 30 novembre 2026

Le contrôle d’achat sépare l’approvisionnement en attente de réception des quantités déjà couvertes. Le contrôle de réservation utilise le compteur cumulé sans déduire la livraison une deuxième fois. Les transactions, les scopes et les contraintes SQL existants demeurent en place. Le diff se limite aux deux contrôles décrits au rapport 29.
