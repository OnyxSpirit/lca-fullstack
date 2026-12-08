# CORRECTIF-REGRESSION-VISUELLE-COMPTABILITE-LCA-01 — rapport final

## Origine et référence

Le diff ciblé et les composants existants montrent que l'ajout des libellés permanents a laissé des champs sans largeur pleine ni marge sous le libellé, dans des grilles de quatre à sept colonnes trop serrées. Les boutons de formulaire occupaient leur cellule entière. La fenêtre de détail des schémas conservait la largeur modale par défaut (`lg`) et un tableau en `text-xs` sans marges intérieures. Les références employées sont les composants partagés `Button`, `Modal` et `Card`, ainsi que les grilles, espacements et champs bordés déjà utilisés dans les autres formulaires de l'ERP. Aucune feuille de style globale ni dépendance n'a été ajoutée.

## Matrice de suivi

| Référence | Correction technique | Résultat |
| --- | --- | --- |
| VIS-01 | Grille responsive du formulaire de subdivision, champs de largeur pleine, libellés séparés et bouton ajusté à son contenu. | Corrigé |
| VIS-02 | Quatre champs d'exercice et dates alignés, hauteur et espacement homogènes, bouton non étiré. | Corrigé |
| VIS-03 | Champs et sélecteur du journal élargis et alignés, bouton non étiré. | Corrigé |
| VIS-04 | Sélecteurs de liaison dotés de plus d'espace que la date, champs alignés et bouton compact. | Corrigé |
| VIS-05 | Barre de recherche et filtre alignés ; lignes de schémas et actions disposées sur une grille responsive ; formulaires de schéma et de ligne desserrés. | Corrigé |
| VIS-06 | Modal `4xl` existante, informations générales séparées, tableau lisible avec espacements de cellules et défilement horizontal sur petit écran. Six colonnes et toutes les données conservées. | Corrigé |
| VIS-07 | Recherche et filtre des intégrations élargis, libellés espacés et action alignée. | Corrigé |
| VIS-08 | Barre de recherche, filtre et actions alignés ; champs des pièces et lignes d'écriture élargis, libellés séparés. | Corrigé |
| VIS-09 | Filtres Exercice/État des clôtures, sélecteurs de préparation du report et motif de réouverture alignés. Les cinq sous-onglets et leur pagination restent présents. | Corrigé |

## Fichiers modifiés par ce correctif

- `frontend/src/modules/treasury/AccountingPage.tsx`
- `frontend/src/modules/treasury/AccountingAutomationPanels.tsx`
- `frontend/src/modules/treasury/AccountingEntriesPanel.tsx`
- `frontend/src/modules/treasury/AccountingAdvancedPanels.tsx`
- Le présent rapport.

Les fichiers frontend cités portaient déjà des modifications fonctionnelles antérieures à cette mission. Le présent correctif s'est limité aux classes de présentation et à la structure visuelle du détail de schéma ; les libellés, valeurs, actions, gestionnaires, permissions, conditions d'affichage, sous-onglets et paginations ont été conservés. Aucune modification métier, backend, MySQL ou migration n'a été effectuée dans cette intervention. Aucun commit, push ou déploiement.

## Qualification technique

| Vérification | Résultat |
| --- | --- |
| Tests frontend ciblés : exercices, périodes, schémas, sous-onglets, navigation, lots comptables 2 à 4 et corrections trésorerie | 10 fichiers réussis, 0 échec |
| Lint et compilation TypeScript : `npm run lint` | Réussi |
| Build Vite : `npm run build` avec sortie isolée sous `/tmp` | Réussi |
| `git diff --check` | Réussi |
| Conservation des libellés, actions, conditions RBAC et pagination | Vérifiée par inspection ciblée et tests ci-dessus |

La commande `tsx --test` directe ne pouvait pas ouvrir son socket IPC dans le bac à sable ; les mêmes tests ont réussi avec `node --import tsx --test`. Le dossier d'artefacts de build antérieur appartenait à un autre utilisateur ; le build réussi a donc utilisé une sortie isolée sans toucher à ce dossier. Le runtime local disponible était Node.js 24.11.1 ; l'exécution sur le runtime de référence Node.js 22 reste une réserve de qualification. Aucune recette visuelle ou fonctionnelle manuelle n'a été menée.

**Verdict : 9/9 exigences corrigées techniquement — présentation restaurée dans le code — fonctionnalités préservées — vérifications frontend réussies sur Node.js 24 — en attente de validation visuelle utilisateur et de confirmation sous Node.js 22.**
