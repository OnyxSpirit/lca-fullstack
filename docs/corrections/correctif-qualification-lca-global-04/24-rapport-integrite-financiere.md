# Intégrité financière des remises commerciales

| Scénario | Brut HT | Détail des réductions | TVA | TTC |
| --- | ---: | --- | ---: | ---: |
| Magasin | 350 000 FCFA | 71 000 FCFA de remise commerciale | 52 731 FCFA | 331 731 FCFA |
| SAV | 350 000 FCFA | 71 000 FCFA au devis, 27 900 FCFA supplémentaires sur l’OR et 25 000 FCFA de frais de diagnostic | 45 220 FCFA | 271 320 FCFA |

Le devis puis la vente Magasin donnent le même net et la même taxe. L’incohérence de mode est rejetée au serveur et la transaction préserve les réservations. La remise SAV ajoutée deux fois avec la même clé est appliquée une seule fois et la remise après émission est refusée. Les lignes du devis accepté sont identiques avant et après la facture. Les factures PDF concordent avec les données MySQL. [Magasin](preuves/facture-magasin-remises.txt) · [SAV](preuves/facture-sav-remises.txt)

La ventilation d’une remise globale entre deux taux de TVA est couverte par le test du calcul. Le rapprochement des écritures, des encaissements et des variantes de régularisation sur les sources finales fait encore partie de la qualification globale.

Dans le rejeu MySQL, les totaux TTC des devis émis et des ordres acceptés concordent sur onze dossiers distincts, dont les cas de plafond et de pièces sans stock. [Trace HTTP/MySQL](../../evolutions/evolution-lca-sav-magasin-03/preuves/reprise-2026-11-30/deduction-coherence-devis-ordre.tap)
