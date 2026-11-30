# Matrice des exigences

| Exigence | Mécanisme principal | Preuve acquise | État |
|---|---|---|---|
| DIAG-01 à 05 | Section D02 et route `/pricing` | Build, test statique, HTTP/MySQL | Partiel, navigateur requis |
| DIAG-06 | Réalisation indépendante du paiement | HTTP/MySQL avant règlement | Validé techniquement |
| DIAG-07 à 13 | Facture avec origine diagnostic unique | Concurrence HTTP/MySQL, GED | Partiel, encaissement/comptabilité requis |
| DIAG-14 à 18 | Snapshot et déduction HT bornée | Migration 141 et assertions ciblées | Partiel, scénarios financiers requis |
| SAV-01 à 08 | Chiffrage sans garde de stock | Audit source, sélecteur et build | Partiel, trois stocks et logistique requis |
| MAG-01 à 05 | Devis, PDF, décision et commande client | HTTP/MySQL stock nul et concurrence | Validé techniquement hors navigateur |
| MAG-06 à 07 | Achats, réception et livraison partielle | Moteurs existants audités | Non clos : lien de bout en bout requis |
| APPRO-01 à 06 | Besoins, achats et reliquats | Audit des objets existants | Non clos |
| RBAC | Permissions persistées et scope agence | Rejet inter-agences | Partiel |
| Temps réel | Événements post-transaction et invalidation | Audit source | Intégration WSS à terminer |
| Migrations | 140 et 141 additives | Fresh, upgrade/rejeu MySQL 8.4 | Validé sur sources courantes |
| Documents | GED et PDF historiques | PDF ciblé et Poppler 27/27 | Partiel, inspection des nouveaux documents requise |

Cette matrice ne transforme pas un état partiel en réussite. Elle sera mise à jour uniquement avec les identifiants de la matrice de tests et les preuves finales correspondantes.

## Reprise du 30 novembre 2026

L’affectation Magasin, la réception et les deux livraisons partielles ont une preuve HTTP/MySQL. La colonne historique de MAG-06/07 précède cette preuve. Les exigences de reliquat explicite, concurrence croisée, SAV à trois niveaux de stock et recette restent ouvertes. [TAP MySQL, sous-test 29](preuves/integrations-final3/journaux/integrations-sans-wss.log#L650).

La [matrice de reprise](23-matrice-tests-evolution.md) relie les cas nouvellement exécutés à leurs assertions. FIN-03 possède une preuve complète de la chaîne en espèces sur un dossier fictif. Les variantes de déduction, les autres moyens de paiement et l’ensemble du périmètre multi-agences gardent leurs réserves. Le [rapport 19](19-rapport-mysql-migrations.md) précise les scénarios de migration démontrés au niveau final 142.

## Seconde reprise du 30 novembre 2026

Les preuves complémentaires ferment IC-110, l’ouverture et la conclusion visibles en WSS, la montée depuis 140 et le scénario de reliquat Magasin. La matrice 23 détaille les cas indépendants et le rapport 30 indique les réserves.
