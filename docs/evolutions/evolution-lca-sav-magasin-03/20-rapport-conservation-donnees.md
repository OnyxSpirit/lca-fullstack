# Rapport de conservation des données

Les diagnostics antérieurs reçoivent uniquement la valeur technique `UNKNOWN`; aucun montant historique n’est inventé et aucun document n’est régénéré. Les factures, OR, devis et mouvements existants ne sont ni modifiés ni supprimés.

Les nouvelles FK utilisent `RESTRICT` pour les origines financières et commerciales. Les cascades se limitent aux lignes appartenant à un nouveau devis ou une nouvelle commande client, sans atteindre les pièces, clients, factures ou historiques.

La migration 141 ajoute un champ nullable et une contrainte compatible avec les diagnostics existants. Les PDFs émis sont archivés sous une clé stable puis relus, sans réécriture silencieuse.

Aucune ressource Docker n’a été supprimée, aucune base métier n’a été remise à zéro, et aucun commit, push ou déploiement n’a été effectué.
