# Synthèse de l’évolution SAV / Magasin 03

## Objet

L’évolution rend explicite la tarification gratuite ou payante d’un diagnostic, permet sa facturation autonome après réalisation et sépare le chiffrage des pièces de leur disponibilité physique. Elle ajoute au Magasin un devis commercial de pièces qui peut être créé, émis puis accepté même en rupture.

## Principes conservés

- Le workflow séquentiel SAV issu de la migration 139 reste la référence.
- La fiscalité provient des paramètres métier existants et le backend calcule les montants.
- Les factures, encaissements, écritures comptables et archives utilisent les moteurs existants.
- Le catalogue `parts`, les stocks, réservations, commandes fournisseur et réceptions existants restent autoritaires.
- Les scopes demeurent exclusivement `OWN` et `AGENCY`.
- L’acceptation d’un devis n’écrit aucun mouvement physique et ne crée aucune commande fournisseur définitive.

## Extensions réalisées

- Conditions tarifaires dans D02, avec choix explicite gratuit ou payant.
- Snapshot HT, taux fiscal, taxe, TTC, caractère déductible et acceptation.
- Clôture sans réparation et facture autonome unique d’un diagnostic payant réalisé.
- Déduction HT bornée et figée à l’émission du devis de réparation.
- Devis Magasin, lignes de catalogue, disponibilité informative, PDF GED et commande client unique après acceptation.
- Sélecteur de pièces SAV avec recherche, disponibilité et absence de réservation pendant le chiffrage.
- Activation obligatoire d’une 110e intégration conditionnelle HTTP/MySQL propre à cette évolution.

## État historique avant reprise

Les builds frontend et backend réussissent. La migration fraîche 001–141 et son rejeu ont réussi sous MySQL 8.4. Les contrôles ciblés HTTP/MySQL ont réussi sous Node.js 22. La suite globale a isolé seize échecs dus exclusivement à l’absence de Poppler dans l’image initiale ; leur rejeu avec Poppler a réussi 27/27. Les 110 intégrations conditionnelles sont exécutées séparément et le verdict final restera suspendu jusqu’à la fin de toutes les preuves imposées.

## Reprise du 30 novembre 2026

Le démarrage frais archivé atteint **142**. La passe dédiée conserve 136 réussites et le provisionnement 3/3. La clôture dépend des résultats du [verdict](30-verdict-final.md). [bootstrap archivé](preuves/integrations-final3/journaux/bootstrap-integrations.log).

## Seconde reprise du 30 novembre 2026

Le nouveau proxy HTTPS/WSS a été créé avec l’autorisation explicite de l’utilisateur. Le cas conditionnel final a réussi et la qualification fonctionnelle a été étendue. Deux contrôles de quantité du reliquat Magasin ont été corrigés après reproduction. Le rapport 30 consolide les résultats et les critères ouverts.
