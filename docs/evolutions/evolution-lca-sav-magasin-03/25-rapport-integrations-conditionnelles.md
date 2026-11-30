# Rapport des intégrations conditionnelles

L’inventaire AST final contient 110 activations : les 109 historiques plus `RUN_SAV_MAGASIN_03_MYSQL`. Le script refuse désormais tout inventaire différent de 110 et exporte explicitement la nouvelle activation.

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
