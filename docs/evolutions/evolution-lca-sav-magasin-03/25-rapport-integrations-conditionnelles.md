# Rapport des intégrations conditionnelles

L’inventaire AST recense 110 cas conditionnels : les 109 historiques plus le cas activé par `RUN_SAV_MAGASIN_03_MYSQL`. Le script exige 110 cas et exporte le nouveau drapeau. Plusieurs cas peuvent partager le même drapeau.

Une première tentative a été refusée au seuil 109 avant bootstrap. La suivante a appliqué fraîchement les migrations jusqu’à 141 mais a refusé le provisionnement sans `ADMIN_EMAIL`. Une troisième, avec utilisateur SQL limité, a démontré que le test INFRA-135 requiert la création de bases temporaires et a obtenu `ER_DBACCESS_DENIED_ERROR`.

Le rejeu courant utilise le compte racine du seul MySQL isolé, dans une base dédiée, pour permettre les créations et suppressions de bases jetables prévues par les tests. Aucun privilège n’est étendu sur une base métier ou un serveur partagé.

La passe finale `final3`, exécutée sous Node.js 22 et MySQL 8.4 sur la base neuve
`lca_sav_magasin_03_integrations_final3`, s'est terminée avec le code `0`.

- provisioning administrateur : 3/3 tests réussis, 0 échec, 0 ignoré ;
- intégrations sans WSS : 136/136 tests réussis, 0 échec, 0 ignoré ;
- durée du bloc principal : 3 107 271,82791 ms ;
- bootstrap et seed : réussis ;
- test ciblé `evolution-lca-sav-magasin-03-mysql.integration.test.ts` réellement exécuté dans la suite.

Les journaux et documents GED générés sont archivés sous
`preuves/integrations-final3/`. Cette preuve clôt le bloc MySQL/HTTP/PDF des
activations conditionnelles exécutées par le runner ; les preuves WSS/TLS sont
suivies séparément dans le rapport temps réel.

## Reprise du 30 novembre 2026

Le TAP contient 110 entrées de premier niveau et 136 tests, 136 réussites, zéro échec et zéro ignoré. Le sous-test 29 couvre SAV/Magasin 03 et le bootstrap monte à 142. La correction de projection PDF affecte le rendu de la facture autonome attestée par ce test, dont le rejeu ciblé est suivi dans les preuves de reprise. Le WSS final demeure séparé. [TAP MySQL, sous-test 29](preuves/integrations-final3/journaux/integrations-sans-wss.log#L650).

Le [rapprochement par intitulé](preuves/reprise-2026-11-30/rapprochement-conditionnel.tsv) rattache 109 des 110 cas conditionnels de l’inventaire aux TAP final3 et provisionnement. Le cas **IC-110**, WSS Nginx avec chaîne TLS vérifiée, nécessite une preuve dédiée. Le sous-test fonctionnel SAV/Magasin a été [rejoué avec succès](preuves/reprise-2026-11-30/mysql-cible-final.tap), et le cas de périmètre des destinations de transit a également [réussi au rejeu](preuves/reprise-2026-11-30/transit-mysql.tap).

## Seconde reprise du 30 novembre 2026

IC-110 correspond à `test/wss-proxy-mysql.integration.test.ts` sous `LCA_WSS_PROXY_TEST=1`. Son rejeu final réussit avec le proxy local, la CA locale et les sessions MySQL persistées. Le rapprochement est de 110 cas sur 110. Les trois fichiers d’intégration utilisant les routes fournisseur concurrentes ont été rejoués après la correction du reliquat. Les 136 réussites archivées et les 3 provisionnements sont conservés, sans double comptage. [IC-110 final](preuves/cloture-tls-2026-11-30/ic-110-final.tap) · [Intégrations rejouées](preuves/cloture-tls-2026-11-30/integrations-impactees.tap).

Rejeu final des trois intégrations fournisseurs. Trois tests réussis, zéro échec et zéro ignoré. [TAP](preuves/cloture-tls-2026-11-30/integrations-garde-stock.tap)

La [table finale de rapprochement](preuves/cloture-tls-2026-11-30/rapprochement-conditionnel-final.tsv) conserve une preuve localisée par cas. Elle rattache IC-110 et les quatre cas concernés par les derniers rejeux aux TAP de la campagne, avec conservation des résultats archivés pour les autres.
