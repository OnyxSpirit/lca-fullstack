# Migration MySQL des référentiels

La migration 143 renomme les codes GED et Checklist par correspondance explicite. Les identifiants permettent de conserver les relations. Les contraintes uniques bloquent une collision avec un autre code. L’amorçage et le lecteur du justificatif de règlement sont alignés avec les valeurs françaises.

Le runner historique a exécuté les cinq étapes DML sur une copie du niveau 142, puis le rejeu a constaté le niveau 143 sans travail supplémentaire. Sur une seconde copie représentative, les empreintes avant et après ont été comparées pour 52 documents GED, 29 catégories de checklist instanciées et 14 éléments instanciés. Chaque empreinte est identique. Les résultats et journaux sont archivés dans les preuves.

Une base vide distincte a atteint le niveau 143 avec le runner officiel. La suite conditionnelle reste à valider séparément. Les deux copies historiques sont séparées des bases sources.
