# Analyse d'impact

Les changements touchent les routes véhicules, documents officiels et atelier, ainsi que les écrans Stock, catalogue de commandes, diagnostic SAV et l'ouverture des PDF. Aucune structure MySQL, migration, permission, photographie individuelle, historique de relation ou workflow de création d'OR n'est modifié.

Risques surveillés : cloisonnement agence, priorité des images, maintien des véhicules reçus dans le filtre commande, exhaustivité PDF, compatibilité des relations historiques et absence de double ouverture. Les suites standard, la recette Chromium, le PDF relu, WSS/TLS et les partitions MySQL 8.4 apportent des preuves complémentaires. Tous les environnements utilisés sont isolés ; aucune base persistante métier n'a été réinitialisée.
