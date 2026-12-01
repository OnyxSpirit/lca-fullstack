# État de reprise

Le dépôt était propre au début de la reprise sur `0eae908`, « Reprise définitive, autorisation environnementale encadrée et clôture exhaustive ». Les preuves SAV/Magasin antérieures ont été conservées à cette référence. Le contrôle final du diff confirme que les migrations et le fichier Compose principal ne sont pas concernés.

L’audit a suivi les parcours réellement en cause dans Paramètres Concession, CRM, Pro forma, Showroom et PDF prospect. Il a confirmé le partage d’état entre deux sélecteurs d’emplacements, le libellé générique du dialogue de véhicule, la pagination du texte des notes, et l’identifiant d’identité utilisé par l’onglet Contrats. Les constats, modifications et essais restent rattachés à leur exigence dans la matrice 27.

L’environnement de recette existant est isolé sur MySQL 8.4.11. Dans l’agence utilisée pour le scénario de pro forma, les 32 véhicules commerciaux préexistants étaient vendus. Cette donnée permet d’écarter ce jeu pour la reproduction demandée à partir d’un véhicule disponible.

Au retour de l’interruption, le dépôt a conservé la même référence et les fichiers de travail établis. Le diff est valide. Le journal du bootstrap atteint la migration 142 sans avertissement historique. Le lanceur des intégrations s’est arrêté au provisionnement de l’administrateur faute de variable JWT. La reprise a réutilisé la base de test déjà migrée et le compte créé par le test de premier provisionnement, avec des secrets de recette éphémères.
