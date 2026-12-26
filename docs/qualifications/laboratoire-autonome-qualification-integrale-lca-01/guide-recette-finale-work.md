# Guide de recette finale Work — version conditionnelle

Ce guide prépare la recette fonctionnelle et visuelle finale ; **aucune recette manuelle n'a été exécutée dans cette mission**. La campagne technique globale présente encore des échecs et des tests ignorés. Utiliser la matrice de qualification avant d'ouvrir chaque parcours et reporter tout écart avec son module, son agence active, son rôle, la référence fictive et le document produit.

## Préparation

Utiliser une instance de recette indépendante avec données fictives et profils distincts `OWN` et `AGENCY`. Vérifier l'agence active avant chaque parcours. Prévoir des clients, véhicules, pro forma, ventes, factures, OR, pièces, employés, comptes de trésorerie et règles GED fictifs. Ne pas utiliser une base ou un document historique signé/cacheté comme terrain de recette.

## Parcours à présenter après levée des réserves techniques

| Domaine | Parcours observable | Contrôle à relever |
|---|---|---|
| Connexion et habilitations | Connexion, changement d'agence, lecture de menus et refus d'action hors périmètre | Une permission `OWN` ne révèle pas les données d'un autre propriétaire ; `AGENCY` reste dans l'agence active |
| CRM et ventes | Prospect, rendez-vous saisi en date française, pro forma, vente et règlement | Dates, rattachements, montants, transitions et refus de doublon sont cohérents |
| Livraison | Checklist, signature et livraison de plusieurs véhicules d'une vente | La vente ne devient « livrée » que lorsque tous les véhicules concernés le sont |
| SAV et Magasin | Diagnostic, OR, pièce, facture atelier et ouverture de son archive PDF | La facture sélectionnée ouvre son propre document ; l'encaissement respecte la permission métier |
| RH | Historique de rémunération et contrats | Libellés français, montant FCFA, date locale et auteur affichés |
| Trésorerie et comptabilité | Catégorie, compte, mouvement, règlement, schéma comptable | Sens, devise, justificatif, permissions et absence de double comptabilisation |
| Documents et notifications | PDF généré, cachet/signature autorisé, notification reçue | Contenu et empreinte documentaire ; notification reçue et marquée lue |

Le présent guide ne constitue pas une autorisation de déploiement ni un verdict de recette. Les étapes couvertes uniquement par un test ciblé restent conditionnelles jusqu'à réussite des suites globales applicables.
