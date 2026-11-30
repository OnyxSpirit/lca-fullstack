# Rapport d’intégrité financière

Les montants monétaires restent en `DECIMAL(18,2)` en base. Le HT du diagnostic doit être strictement positif en mode payant ; taxe et TTC sont des résultats serveur. Les remises ne peuvent être négatives ni dépasser la valeur brute d’une ligne. La déduction est bornée au HT de réparation.

Les documents portent des snapshots : taux fiscal, mode fiscal, prix unitaires, remises, devise, identité documentaire et montant déductible. Les changements de paramètres ultérieurs ne réécrivent pas ces valeurs.

L’unicité SQL protège facture diagnostic, déduction d’OR, numéro de devis, clé de création et commande client. Les décisions sont transactionnelles. Aucune création ou acceptation de devis n’insère un paiement, une écriture comptable ou un mouvement de stock.

Les preuves ciblées couvrent les calculs 25 000 / 4 500 / 29 500 et les courses de facturation. Les doubles encaissements et le transfert comptable doivent être rapprochés des intégrations financières et du parcours CHR-09 avant verdict.
