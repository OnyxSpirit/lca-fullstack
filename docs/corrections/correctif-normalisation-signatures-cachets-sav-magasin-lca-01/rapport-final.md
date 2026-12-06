# CORRECTIF-NORMALISATION-SIGNATURES-CACHETS-SAV-MAGASIN-LCA-01 — Rapport final

## Cause et correction

La régression provenait de `calculateOfficialMarkPlacements` dans `backend-node/src/modules/documents/document-layout.ts` : une disposition en deux demi-zones, séparées de 10 points, limitait la taille des deux images et supprimait leur chevauchement. Le générateur de la facture pro forma (`renderCommercialDocument` dans `commercial-document.ts`) utilise ce même helper. Le PDF de référence fourni correspond au placement antérieur retrouvé dans le code : largeur visible de signature de 4 cm, zone de cachet de 4 cm, largeur/hauteur visibles du cachet plafonnées à 3,8 cm, chevauchement horizontal de 0,7 cm, identité sous les marques sur 24 points. Les marges transparentes de chaque PNG sont mesurées avant la mise à l'échelle ; les proportions sont conservées. La signature est dessinée avant le cachet transparent, avec le mode de fusion `Multiply`.

Ce placement de référence a été rétabli dans le helper commun. Avec les images extraites du PDF pro forma fourni, il produit une image de signature de **11,57 × 1,47 cm** et un cachet de **4,18 × 4,44 cm**, soit les mesures du modèle. Le PDF pro forma fourni et son générateur n'ont pas été modifiés.

Le bloc de validation de `renderOfficialRecord` dispose désormais de 145 points et réserve 180 points avant pagination. Le bloc de l'ordre de réparation dispose également de 145 points, avec un contrôle de pagination adapté. Ces réservations évitent de réduire les marques pour les faire entrer dans le bas d'une page.

## Générateurs concernés

Tous les documents ci-dessous passent par `drawOfficialMarksInZone`, directement ou par `renderOfficialRecord` / `renderAgencyBusinessPdf`. Les éditions archivées déjà existantes restent servies telles quelles ; le changement concerne les nouvelles générations.

### SAV & Atelier

| Générateur | Documents concernés |
|---|---|
| `commercial-document.ts` | Ordre de réparation et devis associé (`renderRepairOrderDocument`) ; facture atelier (`renderInvoiceDocument`) et reçu de paiement (`renderPaymentReceiptData`) lorsque l'émission porte les marques officielles. |
| `business-document.service.ts` | Devis de diagnostic (`archiveDiagnosticQuote`), devis SAV global (`archiveServiceReceptionQuote`), contrôle qualité (`archiveRepairQualityControl`), bon de restitution (`archiveRepairHandover`), facture interne SAV–Magasin et reçu de règlement interne. |
| `official-document.routes.ts` | Fiche de diagnostic, contrôle qualité, bon de restitution, bon de demande de pièces, bon de livraison interne et bon de retour de pièces atelier. |

### Magasin des pièces

| Générateur | Documents concernés |
|---|---|
| `part.routes.ts` | Inventaire PDF filtré des mouvements de pièces (`/parts-inventory/export-filtered/pdf`). |
| `official-document.routes.ts` | Inventaire des stocks (`/parts/inventory/pdf`), bon de commande pièces, bon de réception pièces, bon de mouvement de pièce, demande/livraison/retour internes de pièces. |
| `business-document.service.ts` | Devis Magasin (`archivePartQuotation`), bon de réception (`archivePurchaseReceipt`), bon de mouvement (`archivePartMovement`), facture interne SAV–Magasin et reçu interne. |
| `part-sales.routes.ts` et `commercial-document.ts` | Facture de vente de pièces (`archiveInvoice` puis `renderInvoiceDocument`) et reçu de paiement associé (`archivePayment` puis `renderPaymentReceiptData`) avec marques officielles. |

Les deux éditions de l'inventaire utilisent `renderOfficialRecord`. Les autres générateurs de ces modules qui ne dessinent pas de signature/cachet officiels ne sont pas concernés.

## Résultat des exigences

| Exigence | Résultat |
|---|---|
| DOC-SC-01 | Mécanisme et paramètres de la pro forma retrouvés dans le code et le PDF fourni. |
| DOC-SC-02 | Dimensions du cachet et proportions rétablies. |
| DOC-SC-03 | Taille de la signature et prise en compte des marges transparentes rétablies. |
| DOC-SC-04 | Chevauchement de 0,7 cm, transparence et ordre de superposition rétablis. |
| DOC-SC-05 | Nom et fonction conservés sous le bloc ; sélection du signataire inchangée. |
| DOC-SC-06 | Tous les générateurs SAV à marques officielles recensés ci-dessus utilisent le helper corrigé. |
| DOC-SC-07 | Tous les générateurs Magasin à marques officielles recensés ci-dessus, dont les deux inventaires, utilisent le helper corrigé. |
| DOC-SC-08 | Réutilisation du helper existant, sans moteur documentaire supplémentaire. |
| DOC-SC-09 | Espace réservé et pagination adaptés ; bloc entier maintenu sur la page finale. |
| DOC-SC-10 | Aucune règle de droits, donnée métier, sélection du signataire, archive ou document historique modifié. |

## Vérifications techniques

- Les images réellement extraites de la pro forma ont été passées au calcul de placement dans les zones pro forma et inventaire : cachet 4,18 × 4,44 cm, image de signature 11,57 × 1,47 cm, chevauchement 0,7 cm dans les deux cas.
- Deux PDF d'inventaire ont été générés puis relus avec Poppler : un document court et un document de 60 lignes sur 4 pages. Les objets images du document court mesurent 492 × 63 et 178 × 189 unités XML à l'échelle 1,5, identiques aux dimensions de référence. Sur le document long, les deux images et l'identité du signataire figurent sur la dernière page, sans pied de page déplacé.
- `backend-node/test/document-marks-b331-pdf.test.ts` : **13 tests réussis sous Node.js 22**, dont superposition, transparence, identité, pagination commerciale et inventaire multipage. Les assertions héritées de la disposition séparée ont été alignées sur la référence.
- TypeScript backend (`tsc --noEmit -p tsconfig.json`) : réussi sous Node.js 22 dans le conteneur isolé existant, sans modification de ses ressources.
- `git diff --check` : réussi.

## Réserves

La recette visuelle et fonctionnelle au navigateur reste à effectuer par le responsable du projet, conformément à la mission. Aucun document historique n'a été régénéré.

**NORMALISATION DES SIGNATURES ET CACHETS SAV & MAGASIN — DÉVELOPPEMENT TERMINÉ — PRÊT POUR RECETTE UTILISATEUR.**
