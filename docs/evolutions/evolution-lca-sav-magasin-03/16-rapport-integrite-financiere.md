# Rapport d’intégrité financière

Les montants monétaires restent en `DECIMAL(18,2)` en base. Le HT du diagnostic doit être strictement positif en mode payant ; taxe et TTC sont des résultats serveur. Les remises ne peuvent être négatives ni dépasser la valeur brute d’une ligne. La déduction est bornée au HT de réparation.

Les documents portent des snapshots : taux fiscal, mode fiscal, prix unitaires, remises, devise, identité documentaire et montant déductible. Les changements de paramètres ultérieurs ne réécrivent pas ces valeurs.

L’unicité SQL protège facture diagnostic, déduction d’OR, numéro de devis, clé de création et commande client. Les décisions sont transactionnelles. Aucune création ou acceptation de devis n’insère un paiement, une écriture comptable ou un mouvement de stock.

Les preuves ciblées couvrent les calculs 25 000 / 4 500 / 29 500 et les courses de facturation. Les doubles encaissements et le transfert comptable doivent être rapprochés des intégrations financières et du parcours CHR-09 avant verdict.

## Reprise du 30 novembre 2026

Le rapport PDF distingue le total de facture, correct à 29 500 XAF, du total de ligne initialement affiché HT sous un libellé TTC. Voir le [rapport PDF](21-rapport-documents-pdf-ged.md) pour la projection corrigée. La chaîne comptable d’un règlement autonome reste ouverte.

Le contrôle des écritures du scénario espèces constate un numéro unique par événement, un équilibre débit/crédit de 29 500, 10 000 et 19 500 XAF et le retour de ces références au rejeu. Après confirmation du transit, le compte de trésorerie conserve ses deux mouvements d’origine. [Contrôle SQL](preuves/reprise-2026-11-30/comptabilite-rejeu.log)

## Seconde reprise du 30 novembre 2026

Les créances de diagnostic sont restées cohérentes lors des essais de déduction après paiement intégral ou partiel. Le catalogue SAV a restitué 25 000 XAF HT en D04 sans altération du calcul de TVA. Les opérations de reliquat n’écrivent aucun montant de facture. [Preuve financière](preuves/cloture-tls-2026-11-30/deduction.tap).

### Qualification complémentaire Global 04

Les factures de recette SAV et Magasin ont été relues. La déduction SAV des frais de diagnostic figure séparément de la remise commerciale. Les résultats attestés et les contrôles comptables encore ouverts sont consignés dans le [rapport financier Global 04](../../corrections/correctif-qualification-lca-global-04/24-rapport-integrite-financiere.md).
