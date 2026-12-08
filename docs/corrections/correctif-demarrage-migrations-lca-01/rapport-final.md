# Rapport final — CORRECTIF-DEMARRAGE-MIGRATIONS-LCA-01

**Verdict : ERP LCA — DÉMARRAGE RÉTABLI — MIGRATIONS VALIDÉES SUR LA BASE LOCALE — BACKEND HEALTHY — FRONTEND OPÉRATIONNEL — DONNÉES PRÉSERVÉES.**

## 1. Cause réelle et état initial

L’environnement concerné est le projet Docker Compose `lca` du dépôt local. `lca-mysql-1` utilisait MySQL 8.4.11, le volume persistant `lca_mysql_data` et la base `concession_erp`; il était `healthy`. `lca-backend-1` redémarrait en boucle et était `unhealthy`. `lca-frontend-1` existait déjà mais restait à l’état `Created`, sa dépendance au backend `healthy` n’étant pas satisfaite. Les trois services partageaient le réseau `lca_private`; le frontend exposait le port HTTP 80.

La **première erreur bloquante** du backend était : `MIGRATION_PREFLIGHT_CONFLICT: ACCOUNTING_JOURNAL_NAME_DUPLICATE: 1 groupe(s); aucune donnée modifiée`. Le registre `schema_migrations` s’arrêtait à la version **169** (99 lignes). La migration 170 ne possédait aucune étape appliquée; les migrations 171 à 173 ne pouvaient donc pas être atteintes. Aucun état `FAILED_PARTIAL` n’a été trouvé pour 170 à 173. Le contrôle de santé échouait parce que la commande de démarrage exécute le bootstrap avant le serveur HTTP, et non à cause du contrôle de santé lui-même. Les journaux MySQL confirmaient un serveur prêt et sain, sans erreur contemporaine expliquant ce blocage.

Le doublon réel portait sur deux journaux actifs de type `PURCHASES`, tous deux intitulés « Journal des achats » : `AC` (id 2) et `AT` (id 9). Ils ne portaient aucune écriture comptable; le schéma comptable lié à ce groupe référençait **AC** par identifiant. Les deux créations étaient présentes dans les audits historiques. La contrainte d’unicité prévue par 170 aurait été incompatible avec cet état. Le précontrôle a donc correctement bloqué la migration sans modifier les données. Aucune défaillance du runner, des checksums ou du healthcheck n’a été démontrée.

## 2. Protection et correction

Avant toute mutation locale, une sauvegarde cohérente a été réalisée par `mysqldump --single-transaction --quick --routines --triggers --events` sur `concession_erp`, puis compressée et vérifiée par `gzip -t`. Elle est conservée sous `/tmp/lca-demarrage-migrations-20261207/concession_erp-before-170.sql.gz`, mode `600`, taille **4 334 436 octets**, SHA-256 `49a1dd2bf5339813d879cf9f3695ecec3b16b2b1871f8329a62f9ffc68a19f4e`. La sauvegarde n’a jamais été restaurée sur la base locale.

La sauvegarde a été restaurée réellement dans deux **nouvelles bases distinctes** de l’instance MySQL 8.4 `lca-accounting-qual-20261207`, préalablement inspectée : image `mysql:8.4`, état `running`, réseau `bridge`, labels `environment=isolated` et `purpose=correctif-recette-comptabilite-generale-lca-01`. Les volumes, agrégats et relations de la première copie correspondaient à ceux de la source : 8 journaux, 4 écritures, 9 schémas, 9 clients, 10 factures totalisant 63 361 699,50 FCFA, 6 règlements totalisant 10 397 294,50 FCFA, 5 fournisseurs, 99 lignes de migrations et 382 étapes; aucun lien écriture/journal ni schéma/journal orphelin.

Le responsable du projet a arbitré explicitement : **conserver AT sous « Journal des achats » et renommer AC « Journal des achats (AC) »**. L’opération, qualifiée d’abord sur la copie, a ensuite été appliquée à la base locale en transaction gardée par l’id, le code et l’ancien intitulé. Elle a modifié **exactement une ligne**. Un audit `accounting_journal`/`UPDATE` a enregistré les anciennes et nouvelles valeurs, avec `user_id` nul et une note indiquant l’arbitrage, sans attribuer fictivement l’action à un utilisateur. Le code `AC`, le code `AT`, leurs identifiants, leurs états et le lien du schéma vers `AC` ont été préservés. Une répétition de la procédure ne renommerait aucune ligne et n’ajouterait aucun second audit.

Les migrations historiques 170 à 173, le runner, le bootstrap, leurs checksums et leurs journaux n’ont **pas** été modifiés. Une migration corrective numérotée au-delà de 173 n’aurait pas résolu le blocage initial de 170. Aucune fusion, suppression ou réécriture d’écriture historique n’a été effectuée.

## 3. Qualification des migrations et non-régression

| Vérification | Résultat |
|---|---|
| Installation fraîche jusqu’à 173 | Réussie lors de la qualification comptable précédente, sans relance inutile; preuve conservée dans son rapport. |
| Copie réelle de la base locale arrêtée à 169 | Restauration vérifiée, arbitrage appliqué, bootstrap officiel : 170, 171, 172 et 173 `APPLIED`, niveau 173, zéro avertissement historique. |
| Rejeu sur la copie migrée | Bootstrap officiel relancé : niveau 173, aucune nouvelle étape. |
| Interruption simulée de 170 | Sur une seconde copie historique, interruption après le DDL de l’index unique et avant journal : étape 3 `RUNNING`, index réellement présent, reprise `RECOVERED` puis `APPLIED`; bootstrap officiel a ensuite achevé 170 à 173. Test MySQL 8.4/Node 22 : **1 réussi, 0 échec, 0 ignoré**. |
| Intégrité 170 à 173 | Huit étapes `APPLIED` pour quatre migrations, quatre tables attendues de 172/173 et les index d’unicité 170/171 présents; zéro groupe de noms de journaux en doublon et zéro lien schéma/journal manquant. |
| Conservation sur copie | Nombres de journaux, écritures, schémas, clients, factures, règlements et fournisseurs et agrégats financiers inchangés; seule une ligne d’audit supplémentaire avant migration. |
| Non-régression comptable ciblée | Tests des historiques de journaux/liaisons, acquisitions/immobilisations et amortissements sur la copie historique migrée : **3 réussis, 0 échec, 0 ignoré** sous Node 22/MySQL 8.4. |
| Base locale après correction | Registre passé de 99 à 103 migrations (169 → 173), étapes 170 à 173 toutes `APPLIED`, zéro groupe de doublons. Les mêmes volumes et agrégats financiers qu’avant l’intervention ont été relevés; audit passé de 289 à 290 lignes. |

Le backend TypeScript et son build Node 22 ainsi que le build frontend Node 22 avaient réussi dans la qualification immédiatement précédente. Aucun code applicatif, fichier de migration ou image n’a nécessité de modification ou reconstruction pour ce défaut. Le nouveau test est `backend-node/test/recette-accounting-migration170-historical-interruption-mysql.integration.test.ts`. Le rapport comptable existant a seulement été actualisé sur la réserve de migration historique locale. `git diff --check` a réussi. Les tests MySQL ont été exécutés en mode dédié, sans assimiler les tests conditionnels ignorés de la suite standard à une preuve.

## 4. Démarrage et santé des services

Après l’arbitrage, la politique de redémarrage existante du backend a exécuté le bootstrap officiel sur la base locale. Les journaux montrent successivement 170, 171, 172 et 173 `APPLIED`, le niveau 173 sans avertissement, puis `LCA Express API en écoute sur le port 3001`. Le backend a répondu `HTTP 200` avec `{"status":"ok","service":"lca-backend-node"}`. Le frontend existant, démarré **sans recréation**, a répondu sur `/healthz` et a relayé `/api/health` vers le backend. Depuis l’accès HTTP local, `/` et `/api/health` ont tous deux répondu **200**. Sur une copie migrée, trois cycles espacés du contrôle HTTP backend ont également répondu 200, suivis d’un arrêt propre du conteneur de test.

| Service local | État final observé | Contrôle |
|---|---|---|
| `lca-mysql-1` | `running`, `healthy`, aucun nouveau redémarrage | MySQL 8.4.11, base `concession_erp`, niveau 173 |
| `lca-backend-1` | `running`, `healthy`, compteur de redémarrage stabilisé à 26 | Bootstrap terminé, `/api/health` 200 |
| `lca-frontend-1` | `running`, `healthy`, compteur de redémarrage 0 | `/healthz` et accès local `/` 200; proxy API 200 |

La tentative de redémarrage manuel du backend existant a été rejetée par l’examen automatique au motif qu’elle requérait une autorisation distincte pour perturber le service partagé; **aucun redémarrage manuel n’a été exécuté**. Le redémarrage automatique déjà configuré a rétabli le backend sans autre action. Le démarrage non destructif du frontend existant a été accepté dans le cadre de l’autorisation explicite du §8 du prompt.

## 5. Limites et préservation

La réserve de montée sur une **copie historique représentative de la base locale concernée** est levée et ce fait est reporté dans `docs/corrections/correctif-recette-comptabilite-generale-lca-01/rapport-final.md`. Il ne s’agit pas d’une qualification d’autres bases ou d’une campagne globale de toutes les intégrations conditionnelles de l’ERP. Aucune recette fonctionnelle ou visuelle manuelle n’a été exécutée. Les six réserves de formats transversaux TRV-01 à TRV-06 du rapport comptable sont inchangées.

Aucun volume, conteneur, image, réseau, base ou donnée métier existants n’a été supprimé ou réinitialisé. Aucun commit, push, déploiement ou accès à la production n’a été effectué. Les copies et conteneurs isolés de qualification ont été conservés.
