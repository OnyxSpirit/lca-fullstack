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
