# Rapport de non-régression globale

## Résultats sur les sources après corrections

Node.js **22.23.5**, avec `pdfinfo`, `pdfimages` et `pdftotext` de Poppler. Le nombre de fichiers a été relevé dans les répertoires de tests. Les effectifs et durées proviennent des résumés TAP.

| Suite standard | Fichiers | Tests | Réussis | Échecs | Ignorés | Durée TAP | Sortie |
|---|---:|---:|---:|---:|---:|---:|---:|
| [Frontend](preuves/reprise-2026-11-30/frontend-final-ordre-dialogues.tap) | 235 | 1 111 | 1 111 | 0 | 0 | 225 947,876 ms | 0 |
| [Backend](preuves/reprise-2026-11-30/backend-post-corrections.tap) | 374 | 2 418 | 2 308 | 0 | 110 | 395 917,209 ms | 0 |

Les durées incluent les tests documentaires. Les 110 ignorés dans la suite standard sont rapprochés des suites dédiées au [rapport 25](25-rapport-integrations-conditionnelles.md). Les 136 réussites archivées et les 3 tests de provisionnement restent des résultats dédiés. Aucun de ces résultats n’est ajouté aux effectifs de la suite standard.

| Contrôle | Résultat | Preuve |
|---|---|---|
| Lint frontend | Réussi après correction du champ D04 puis du dialogue | [Journal](preuves/reprise-2026-11-30/frontend-lint-ordre-dialogues.log) |
| Build frontend | Réussi, 2 557 modules, sortie isolée, API même origine pour Chromium | [Journal](preuves/reprise-2026-11-30/frontend-build-ordre-dialogues.log) |
| Lint et build backend | Réussis après correction du transit | [Lint](preuves/reprise-2026-11-30/backend-lint-transit.log) · [Build](preuves/reprise-2026-11-30/backend-build-transit.log) |
| PDF et GED | 15/15, dont TTC de la facture autonome | [TAP](preuves/reprise-2026-11-30/backend-cibles.tap) |
| Transit | 12/12 contrôles ciblés et 1/1 MySQL sur le périmètre des destinations | [Ciblés](preuves/reprise-2026-11-30/transit-cible.tap) · [MySQL](preuves/reprise-2026-11-30/transit-mysql.tap) |
| HTTP/MySQL spécifique | Rejeu réussi, zéro ignoré | [TAP](preuves/reprise-2026-11-30/mysql-cible-final.tap) |
| Immutabilité et qualité Git | Réussis | [Immutabilité](preuves/reprise-2026-11-30/immutabilite-finale.log) · [Contrôle Git](preuves/reprise-2026-11-30/git-verification.txt) |

## Historique et limites

Avant cette reprise, la campagne backend comptait 2 414 tests, 2 288 réussites, 110 ignorés conditionnels et 16 échecs faute de Poppler. Le rejeu de 27 contrôles avec Poppler avait réussi. La suite complète ci-dessus remplace ce décompte historique, sans cumul. Les premiers essais de reprise en bac à sable ont rencontré des restrictions IPC et de lancement de sous-processus. Les journaux finaux viennent des commandes réexécutées avec accès autorisé.

Les résultats des suites standard et des builds sont acquis. Le verdict global reste dépendant de la matrice spécifique, de la recette Chromium et du WSS/TLS final.

## Seconde reprise du 30 novembre 2026

Le commit ajouté entre les reprises ne modifie ni les sources ni les tests. Les deux nouvelles corrections modifient uniquement le backend Pièces. Les 1 111 tests frontend et le build frontend peuvent être conservés. Les trois intégrations affectées ont été rejouées. [Rejeu ciblé](preuves/cloture-tls-2026-11-30/integrations-impactees.tap).

## Suites finales après interruption

| Suite | Fichiers | Cas | Réussis | Échecs | Ignorés | Durée TAP | Sortie |
|---|---:|---:|---:|---:|---:|---:|---:|
| [Frontend](preuves/cloture-tls-2026-11-30/frontend-libelle-final.tap) | 235 | 1 111 | 1 111 | 0 | 0 | 200 826,003 ms | 0 |
| [Backend](preuves/cloture-tls-2026-11-30/backend-apres-interruption.tap) | 374 | 2 418 | 2 308 | 0 | 110 | 532 267,380 ms | 0 |

Les lints et builds réussissent sous Node.js 22. Le premier essai du mappage de libellé frontend comptait un échec FR-UI-001 dans son TAP. La reprise centralise la normalisation dans le traducteur existant et l’assertion réussit de nouveau. Les 12 contrôles backend ciblés et le cas MySQL des destinations de transit réussissent après l’ajout du verrou d’idempotence. Les 110 cas ignorés de la suite standard sont rapprochés de leurs preuves conditionnelles séparées au rapport 25.
