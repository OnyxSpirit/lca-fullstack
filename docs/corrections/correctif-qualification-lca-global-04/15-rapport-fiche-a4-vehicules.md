# Audit photographique de la fiche A4 du véhicule

La route de la fiche individuelle charge les fichiers enregistrés dans `vehicle_images` après le contrôle d’accès au véhicule, dans l’ordre priorité, ordre de tri et identifiant. Elle ne charge pas les illustrations du profil catalogue dans la fiche individuelle.

Le renderer existant a généré un PDF à partir de trois fichiers témoins JPEG, PNG et WebP. Poppler a identifié le JPEG horizontal et le PNG vertical incorporés au PDF. La fiche réserve une place au troisième fichier et affiche « Photographie corrompue ou format non pris en charge ». Le fichier témoin WebP est valide. L’envoi de ces octets au décodeur PDFKit, qui accepte JPEG et PNG, reproduit le défaut sans dépendre du stockage.

Les preuves PDF et images incorporées sont archivées. Le décodage WebP, le recours étiqueté à l’illustration du modèle et la vérification HTTP sur un dossier véhicule restent ouverts.

Le chargement redimensionne les images et convertit JPEG, PNG et WebP dans un format accepté par PDFKit. Le serveur utilise les photos unitaires en premier. Une illustration de commande ou du modèle peut être utilisée si aucune photo unitaire n’est lisible et porte alors le libellé « Illustration du modèle ».

Une requête HTTP sur une fiche fictive a rendu trois images, dont le WebP qui échouait auparavant. Poppler a mesuré les trois objets incorporés et confirmé la restitution d’une image portrait ainsi que l’ordre de priorité. Le cas sans photographie affiche l’indication prévue. La recette du cas avec illustration de modèle reste à compléter.

Le cas complémentaire a généré un PDF pour un véhicule en commande sans photographie propre. L’illustration WebP associée à sa commande apparaît sous « Illustration du modèle ». Les documents sans image et avec photographies unitaires ont aussi été générés dans la même recette.
