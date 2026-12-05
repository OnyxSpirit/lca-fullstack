# CORRECTIF-DOCUMENTAIRE-SAV-MAGASIN-LCA-01 — Rapport final

## Corrections

Le composant commun de validation officielle superposait volontairement le cachet à la signature et découpait les images. Il place désormais les deux images dans des zones séparées, les ajuste proportionnellement sans rognage et réserve l'espace du nom et de la fonction du signataire. Les générateurs de fiches et d'ordres réservent la hauteur des titres, des premières lignes et du bloc officiel avant les sauts de page. Le devis SAV groupé conserve chaque véhicule avec ses lignes et son sous-total.

La facture interne SAV–Magasin et son reçu utilisent désormais les politiques documentaires existantes `INVOICE` et `PAYMENT_RECEIPT`. Les versions des marques sont figées dans l'archive créée à l'émission ; une archive préexistante est servie sans réécriture. Le moyen de paiement du reçu est traduit depuis son code métier : « Espèces » remplace « Valeur non reconnue (Espèces) ». Aucun montant, mouvement, permission ni workflow métier n'a été modifié.

## Recensement et contrôle par type

Les chemins ci-dessous sont relatifs au dossier `pdf-controle/`. « Conforme » désigne une génération et une relecture technique du PDF, de son texte, de ses pages et de ses images, avec les assertions ciblées indiquées plus bas. Les autres documents d'un même type servent de variantes supplémentaires.

| Module | Type de document | Générateur existant | Anomalie constatée | Correction | Contrôle technique | PDF de contrôle |
| --- | --- | --- | --- | --- | --- | --- |
| SAV | Diagnostic atelier | `renderOfficialRecord` | Risque commun de découpage des marques | Zone officielle commune | Conforme, marques et recommandations | `diagnostic-atelier-marques.pdf` |
| SAV | Devis issu d'un diagnostic | `archiveDiagnosticQuote` | Risque commun de chevauchement | Zone officielle commune | Conforme, montants et marques | `devis-sav-marques.pdf` |
| SAV | Devis multivéhicules | `archiveDiagnosticQuote` | Coupures entre véhicule et lignes | Blocs par véhicule et pagination | Conforme, chaque en-tête et sous-total sur la même page | `devis-sav-multivehicules.pdf` |
| SAV | Ordre de réparation | `renderRepairOrderDocument` | Bandeau ou titre isolé ; marques superposées | Réservation des blocs et zone commune | Conforme, deux marques | `ordre-reparation-marques.pdf` |
| SAV | Devis issu d'un OR | `renderRepairOrderDocument` | Même risque de pagination et de marques | Réservation des blocs et zone commune | Conforme, validation, montant et marques | `devis-ordre-reparation.pdf` |
| SAV | Contrôle qualité | `archiveRepairQualityControl` | Risque commun de découpage | Zone officielle commune | Conforme, marques | `controle-qualite-marques.pdf` |
| SAV | Restitution du véhicule | `archiveRepairHandover` | Risque commun de découpage | Zone officielle commune | Conforme, marques et libellés français | `restitution-atelier-marques.pdf` |
| SAV | Facture client individuelle | `archiveInvoice` | Risque commun de chevauchement | Zone officielle commune | Conforme, montants et marques | `facture-chaine-sav-tva.pdf` |
| SAV | Facture client multivéhicules | `archiveInvoice` | Pagination des véhicules | Réservation des blocs communs | Conforme, pages sans blanc et montants | `facture-sav-multivehicules.pdf` |
| SAV | Reçu de facture client | `archivePayment` | Risque commun de chevauchement | Zone officielle commune | Conforme, référence et marques | `recu-chaine-sav-tva.pdf` |
| SAV–Magasin | Demande interne de pièces | `renderOfficialRecord` | Risque commun de découpage | Zone officielle commune | Conforme, marques | `demande-interne-marques.pdf` |
| SAV–Magasin | Bon de livraison interne | `renderOfficialRecord` | Risque commun de découpage | Zone officielle commune | Conforme, marques | `livraison-interne-sav-marques.pdf` |
| SAV–Magasin | Retour interne de pièces | `renderOfficialRecord` | Risque commun de découpage | Zone officielle commune | Conforme, marques | `retour-interne-sav-marques.pdf` |
| SAV–Magasin | Facture interne | `archiveSavPartsInternalInvoice` | Marques absentes | Politique `INVOICE`, rendu et archive des marques | Conforme, montant HT, empreinte et marques | `facture-interne-sav-magasin.pdf` |
| SAV–Magasin | Reçu de règlement interne | `archiveSavPartsInternalPayment` | Marques absentes ; moyen de paiement mal traduit | Politique `PAYMENT_RECEIPT`, code métier traduit | Conforme, « Espèces », montant, empreinte et marques | `recu-reglement-interne.pdf` |
| Magasin | Devis de pièces | `archivePartQuotation` | Risque commun de découpage | Zone officielle commune | Conforme, marques | `devis-magasin-marques.pdf` |
| Magasin | Facture de vente directe | `archiveInvoice` | Risque commun de chevauchement | Zone officielle commune | Conforme, montants et marques | `facture-vente-magasin-tva.pdf` |
| Magasin | Reçu de vente directe | `archivePayment` | Risque commun de chevauchement | Zone officielle commune | Conforme, référence et marques | `recu-vente-magasin-tva.pdf` |
| Magasin | Bon de commande fournisseur | `renderOfficialRecord` | Risque commun de découpage | Zone officielle commune | Conforme, marques | `commande-fournisseur-marques.pdf` |
| Magasin | Bon de réception fournisseur | `archivePurchaseReceipt` | Risque commun de découpage | Zone officielle commune | Conforme, marques | `reception-fournisseur-marques.pdf` |
| Magasin | Bon de mouvement de pièces | `archivePartMovement` | Risque commun de découpage | Zone officielle commune | Conforme, marques | `mouvement-marques.pdf` |
| Magasin | Inventaire filtré | `renderOfficialRecord` | Risque commun de pagination | Réservation des blocs et zone commune | Conforme, multipage et marques | `inventaire-marques-multipage.pdf` |
| Magasin | Inventaire, route historique | `renderOfficialRecord` | Risque commun de découpage | Zone officielle commune | Conforme, marques | `inventaire-historique-marques.pdf` |

Les actions d'achat direct, de remise de vente directe et de transfert de fonds ne disposent d'aucun générateur PDF dédié dans leurs points d'entrée existants : aucun PDF de ces actions n'a été généré et aucun nouveau type n'a été créé. Les justificatifs fournisseurs importés ne sont pas des PDF produits par l'ERP. Les factures et reçus sans TVA ainsi que les variantes d'inventaire sont aussi conservés dans `pdf-controle/`.

## Validation technique

- Environnement : Node.js 22 et MySQL 8.4 isolés, données fictives ; aucune base persistante ni archive historique modifiée.
- Tests PDF ciblés : **26/26 réussis**. Scénarios MySQL : règlement interne **1/1**, devis groupé **1/1**, achat fournisseur et retour SAV **3/3**, dernier rejeu du parcours SAV **2/2**.
- **29 PDF** relus avec `pdfinfo`, `pdftotext` et `pdfimages` : 29 valides, 7 multipages, aucune page blanche, tous avec images, aucun « Valeur non reconnue ». Les tests de placement vérifient les proportions, les zones séparées et l'absence de rognage ; les tests métier vérifient les montants, les références et les instantanés GED.
- TypeScript (`npm run lint`) et `git diff --check` : réussis.

La validation visuelle finale des 29 PDF appartient au propriétaire du projet. Aucun navigateur n'a été utilisé.

**CORRECTION DOCUMENTAIRE SAV–MAGASIN TERMINÉE — PDF PRÊTS POUR VALIDATION VISUELLE UTILISATEUR.**
