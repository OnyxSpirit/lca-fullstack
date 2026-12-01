# Rapport de conservation des données

Les diagnostics antérieurs reçoivent uniquement la valeur technique `UNKNOWN`; aucun montant historique n’est inventé et aucun document n’est régénéré. Les factures, OR, devis et mouvements existants ne sont ni modifiés ni supprimés.

Les nouvelles FK utilisent `RESTRICT` pour les origines financières et commerciales. Les cascades se limitent aux lignes appartenant à un nouveau devis ou une nouvelle commande client, sans atteindre les pièces, clients, factures ou historiques.

La migration 141 ajoute un snapshot non nullable à zéro par défaut et une contrainte compatible avec les diagnostics existants. Les PDFs émis sont archivés sous une clé stable puis relus, sans réécriture silencieuse.

Aucune ressource Docker n’a été supprimée, aucune base métier n’a été remise à zéro, et aucun commit, push ou déploiement n’a été effectué.

## Reprise du 30 novembre 2026

Aucune migration, archive GED ni donnée historique de l’ERP n’a été modifiée pendant la reprise. Les essais nouveaux concernent exclusivement une base fictive de qualification distincte dans le MySQL 8.4 dédié. Une restauration historique représentative reste à qualifier.

La base fictive préparée au niveau 139 a gardé ses références client et véhicule et les montants de sa facture après montée à 142. Le diagnostic reste à tarif inconnu. Les pièces d’origine du lot final3 et les versions Word/PDF du guide ont été conservées. [Vérification SQL](preuves/reprise-2026-11-30/mysql-montee-postconditions.log)

## Seconde reprise du 30 novembre 2026

Les diagnostics et factures fictifs de niveau 140 ont été relus après la montée. Le tarif historique reste inconnu et le snapshot vaut zéro. Aucun fichier de migration ni archive GED historiques n’a été modifié pendant cette reprise. [Vérification SQL](preuves/cloture-tls-2026-11-30/montee-140.tap).

CHR-20 a consulté le diagnostic et la facture fictifs migrés avec un seul rôle polyvalent habilité aux deux modules. Les références et montants sont identiques avant et après consultation. [Journal](preuves/cloture-tls-2026-11-30/CHR-20-https.log)

### Qualification complémentaire Global 04

La migration de francisation 143 a été exécutée sur une copie historique isolée. Les empreintes avant et après sont identiques pour 52 documents GED, 29 catégories de checklist instanciées et 14 éléments instanciés. [Comparaison SQL](../../corrections/correctif-qualification-lca-global-04/preuves/migration143-historique-empreintes.log)
