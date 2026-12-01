# Environnements utilisés

Le contrôle Docker en lecture seule a identifié le conteneur de recette `lca-sav-magasin-03-mysql-20261130` grâce à ses labels de mission et de qualification MySQL, au montage de `/var/lib/mysql`, au réseau `bridge` et à la redirection sur `127.0.0.1:33403`. La requête de recette a confirmé MySQL 8.4.11. Les scripts refusent une autre adresse et une base qui ne porte pas le préfixe de recette prévu.

Les écritures ont été réalisées avec des données fictives dans la base MySQL isolée. Les scénarios Contrats et Showroom ont leur propre périmètre de recette. Aucun conteneur n’a été supprimé, recréé ou redémarré. Les migrations historiques, le code d’infrastructure et les références Git sont inchangés.

Après l’interruption, la lecture `docker inspect` a retrouvé les deux conteneurs en fonctionnement avec un compteur de redémarrages à zéro. La vérification de la reprise se limite aux ressources identifiées, au dépôt et aux parcours de recette exécutés.

Au dernier contrôle de reprise, MySQL et Nginx étaient en fonctionnement avec zéro redémarrage automatique. MySQL 8.4.11 a conservé le niveau 143 et ses 494 étapes appliquées dans la base de qualification examinée. Les journaux des suites standard et conditionnelles s’arrêtaient en cours d’exécution, sans résultat final. Les suites ont été relancées.

Le contrôle suivant retrouve le volume MySQL et les 494 étapes. Le proxy a été démarré après restauration de ses montages temporaires et reconstruction du frontend. Son certificat de recette a été renouvelé pour ces montages. La requête HTTPS a renvoyé 200 avec validation du certificat. Les interruptions sont visibles dans les journaux antérieurs, tandis que le dépôt passe `git diff --check`. [Relevé de reprise](preuves/etat-environnements-reprise-finale.log) · [Construction frontend](preuves/frontend-construction-reprise-https.log)
