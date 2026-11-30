# Rapport de non-régression globale

## Frontend

Le build de production final après reprise transforme 2 557 modules et réussit. Le fichier de sortie est dirigé vers `/tmp` parce que le `dist` historique monté par un conteneur n’est pas modifiable depuis l’hôte ; aucune suppression ou modification de ce répertoire n’a été tentée.

## Backend

Le build TypeScript réussit. La suite globale Node 22 a compté 2 414 tests : 2 288 réussis, 110 ignorés conditionnellement et 16 échecs, tous causés par l’absence de `pdfinfo`, `pdfimages` ou `pdftotext`. Le rejeu exact des fichiers concernés dans une image Node 22 avec Poppler a obtenu 27/27 réussites.

Les tests ciblés de l’évolution et l’intégration HTTP/MySQL ont réussi. La passe
conditionnelle finale sur les sources finales a ensuite obtenu 136/136 tests
réussis, 0 échec et 0 test ignoré dans son bloc principal, ainsi que 3/3 pour le
provisionnement administrateur. Son code de sortie est `0`.

## Contrôles statiques

`git diff --check` réussit. Aucun commit, push ou déploiement n’a été effectué. Le contrôle d’immutabilité a réussi dans Node 22 ; son lancement hôte Node 24 a été bloqué par `git EPERM` avant comparaison.

## Conclusion provisoire

La non-régression automatisée backend, frontend et MySQL est positive. La
clôture globale reste conditionnée par les deux quotas de recette imposés : la
matrice spécifique de 240 scénarios et les 20 parcours Chromium.
