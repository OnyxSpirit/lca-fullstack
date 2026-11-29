# Rapport MySQL et migrations

Aucune migration n'est nécessaire. La vérification d'immutabilité a réussi sur 105 migrations ; le schéma courant qualifié atteint le niveau 138 avec zéro avertissement historique. Aucun checksum, journal, état `FAILED_PARTIAL` ou numéro de migration n'a été modifié.

Contrôle en lecture seule de la recette après reprise : 68 entrées dans `schema_migrations` et 0 étape `FAILED_PARTIAL` dans `schema_migration_steps`.

La suite officielle a exercé installation fraîche, montée, rejeu, coupure simulée, reprise, objet existant compatible, divergence incompatible, contraintes et concurrence sur MySQL 8.4.11 avec Node.js 22.23.2. Les schémas sont dédiés à la qualification ; aucun schéma métier persistant n'a été réinitialisé.
