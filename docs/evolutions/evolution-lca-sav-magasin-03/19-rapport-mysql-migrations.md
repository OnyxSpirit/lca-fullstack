# Rapport MySQL et migrations

## Migrations

- 140 : tarification du diagnostic, origine de facture, déduction d’OR, devis et commande client Magasin, permissions.
- 141 : snapshot additif du montant de déduction présenté sur le devis.
- 142 : réservations et sorties liées à la commande client Magasin.

La 141 existe séparément parce que la 140 avait déjà été exécutée dans l’environnement persistant de qualification. Aucun checksum, journal ou état n’a été contourné.

## Résultats historiques

Un bootstrap frais sur MySQL 8.4 a appliqué la baseline puis toutes les migrations jusqu’à 141 : `Database EMPTY; niveau >= 141`, zéro avertissement historique. Un rejeu sur la base versionnée a également réussi. La base principale isolée reste active et n’a jamais été réinitialisée.

Le contrôle d’immutabilité a réussi dans l’environnement Node 22 disposant de Git. Une tentative hôte Node 24 a échoué avant comparaison avec `spawnSync git EPERM`, limitation du bac à sable documentée et non assimilée à une anomalie de migration.

La qualification finale devra encore rapprocher installation fraîche, montée depuis 139, rejeu, contraintes et démarrage complet avec les sources définitives.

## Reprise du 30 novembre 2026

Le niveau final est **142**. La migration 142 porte les réservations et sorties des commandes client Magasin. Le journal final3 établit un bootstrap frais au niveau 142 avec zéro avertissement historique. La montée 139 → 142 sur copie historique représentative, la reprise, les permissions et le démarrage de bout en bout restent à consolider. [bootstrap archivé](preuves/integrations-final3/journaux/bootstrap-integrations.log).

### Résultats de reprise MySQL 8.4.11

| Exigence | Résultat |
|---|---|
| MIG-01 | Installation fraîche de la nouvelle base fictive au niveau 142. |
| MIG-02 | Montée 139 → 142 depuis une base préparée par le runner officiel avec un diagnostic et une facture fictifs de niveau 139. |
| MIG-03 | Les versions 140 et 141 sont appliquées pendant la montée. Une campagne démarrant d’une base initialement arrêtée à 140 reste à exécuter. |
| MIG-04 / MIG-07 | Rejeu simple et double rejeu concurrent au niveau 142, sans migration supplémentaire ni avertissement. |
| MIG-05 / MIG-06 / MIG-08 | Interruption simulée officielle après la première DDL de 142, avant le journal. Étape `RUNNING` et table présente, puis étape `RECOVERED` et migration appliquée sans réécriture du journal. |
| MIG-09 | Cas de schéma incompatible propre à 140–142 à qualifier. |
| MIG-10 / MIG-11 | Relations client et véhicule, statut et étape du diagnostic et montants de facture conservés sur données fictives. Le tarif historique reste inconnu et son snapshot de déduction vaut zéro selon le SQL de 141. Deux FK et les scopes ajoutés ont été contrôlés. |
| MIG-12 | Archives GED préservées. La restauration et la comparaison d’une copie historique représentative restent ouvertes. |
| MIG-13 | Vérificateur d’immutabilité réussi sur les 109 fichiers inventoriés. |
| MIG-14 | Zéro `FAILED_PARTIAL` dans la première base fictive et sur les étapes 140–142 de la base de montée. |

Le premier script de relecture comparait le snapshot historique à une valeur nulle. La migration 141 impose un défaut zéro. Le contrôle suivant vérifie ce défaut et toutes les autres postconditions sur la même base, sans réécriture des données de qualification. [Installation](preuves/reprise-2026-11-30/mysql-bootstrap.log) · [Montée et interruption](preuves/reprise-2026-11-30/mysql-montee-139-142.log) · [Postconditions et concurrence](preuves/reprise-2026-11-30/mysql-montee-postconditions.log)

## Seconde reprise du 30 novembre 2026

Une troisième base fictive a été initialisée avec la distribution officielle arrêtée à 140. La montée, l’interruption simulée sur la première DDL 142, la reprise et le rejeu au niveau 142 ont conservé la facture fictive, les références et les scopes. Seize étapes ont été vérifiées sans `FAILED_PARTIAL`. Le cas de schéma incompatible propre à 140–142 et la restauration d’un historique représentatif restent ouverts. [Montée depuis 140](preuves/cloture-tls-2026-11-30/montee-140.tap).

Le comparateur officiel, interrogé en lecture seule sur MySQL, reconnaît la définition réelle de la première table de 142 et renvoie `AMBIGUOUS` pour une définition attendue au type différent. Aucun journal modifié et zéro `FAILED_PARTIAL` constaté. Le refus de bout en bout sur une copie physiquement incompatible reste provisoirement ouvert. [Contrôle](preuves/cloture-tls-2026-11-30/compatibilite-142.log)
