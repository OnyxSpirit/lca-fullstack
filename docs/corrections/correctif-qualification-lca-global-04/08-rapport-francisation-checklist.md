# Sources des codes de checklist

Le seed charge les dix modèles par défaut de checklist, avec les codes `CLEAN_INTERIOR`, `CLEAN_EXTERIOR`, `VISUAL_CHECK`, `MECHANICAL_CHECK`, `ADMIN_DOCUMENTS`, `ACCESSORIES`, `ENERGY_LEVEL`, `SECOND_KEY`, `VEHICLE_TOUR` et `FINAL_QUALITY`. L’amorçage administratif crée les catégories `preparation`, `quality`, `documents` et `handover`, puis joint les catégories et modèles par leurs codes.

La migration historique 062 a déjà recopié des valeurs dans les tables d’instances via les colonnes de snapshot. Une migration de francisation du référentiel actif doit conserver les identifiants et préserver ces snapshots. Les codes de l’amorçage et des modèles sources doivent évoluer ensemble ou disposer d’une correspondance explicite.

La migration 143 et l’amorçage alignent les codes français. La montée puis le rejeu ont réussi. Sur la copie représentative, les empreintes des 29 catégories et 14 éléments de checklist instanciés sont identiques. Le runner est aussi arrivé au niveau 143 depuis une base vide.
