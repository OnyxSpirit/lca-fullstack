# Création et filtrage des emplacements

Le filtre des emplacements et le type de la création utilisaient le même état. La mise à jour de l’un pouvait donc modifier l’autre. Le formulaire dispose maintenant de son propre type et adapte le placeholder pour Parc, Showroom ou Garage. Le nom saisi et les autres champs restent sur le formulaire lorsqu’on change de type.

La vérification de compilation et les tests frontend disponibles ont été exécutés. Chromium a confirmé les trois placeholders, la conservation du nom et l’indépendance du filtre. La création effective de chaque type reste à rejouer.
