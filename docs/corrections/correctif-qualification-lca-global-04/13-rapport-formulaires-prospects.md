# Validation de la création d’un prospect

Le bouton et le gestionnaire de soumission utilisent la validation déjà présente pour l’identité, les coordonnées et le budget facultatif. Le bouton est désactivé pendant la recherche de doublons et l’enregistrement. La fermeture et la remise à zéro se déclenchent après un succès. Une erreur conserve les valeurs.

La suite frontend couvre les règles d’identité et de coordonnées, le passage par la vérification des doublons et la conservation de la saisie lors d’une erreur. Chromium a confirmé l’état inactif à l’ouverture et l’activation après saisie. La recette sur navigateur avec double clic, erreur réseau et nouvelle tentative reste ouverte.
