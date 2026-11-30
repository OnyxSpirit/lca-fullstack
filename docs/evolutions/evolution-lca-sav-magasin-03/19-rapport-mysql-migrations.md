# Rapport MySQL et migrations

## Migrations

- 140 : tarification du diagnostic, origine de facture, déduction d’OR, devis et commande client Magasin, permissions.
- 141 : snapshot additif du montant de déduction présenté sur le devis.

La 141 existe séparément parce que la 140 avait déjà été exécutée dans l’environnement persistant de qualification. Aucun checksum, journal ou état n’a été contourné.

## Résultats observés

Un bootstrap frais sur MySQL 8.4 a appliqué la baseline puis toutes les migrations jusqu’à 141 : `Database EMPTY; niveau >= 141`, zéro avertissement historique. Un rejeu sur la base versionnée a également réussi. La base principale isolée reste active et n’a jamais été réinitialisée.

Le contrôle d’immutabilité a réussi dans l’environnement Node 22 disposant de Git. Une tentative hôte Node 24 a échoué avant comparaison avec `spawnSync git EPERM`, limitation du bac à sable documentée et non assimilée à une anomalie de migration.

La qualification finale devra encore rapprocher installation fraîche, montée depuis 139, rejeu, contraintes et démarrage complet avec les sources définitives.
