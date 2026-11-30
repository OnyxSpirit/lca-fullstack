# Rapport des modifications techniques

## Existant préservé et réutilisé

Workflow SAV D02–D05, techniciens RH, catalogue Pièces, stocks, réservations SAV, achats, réceptions, factures, paiements, comptabilité, GED, paramètres fiscaux, RBAC agence, Socket.IO et runner de migrations.

## Extensions

- Migrations 140 et 141.
- Tarification et réalisation du diagnostic sans paiement préalable.
- Facture autonome et déduction figée.
- Devis et commande client Magasin.
- PDF GED du devis.
- Interfaces de recherche, disponibilité et décision.
- Événements et invalidations associés.
- Test HTTP/MySQL et assertions structurelles.
- Qualification conditionnelle passée de 109 à 110 avec activation obligatoire.

## Anomalies corrigées

L’ajout SAV d’une pièce par identifiant technique a été remplacé par le catalogue. La déduction non figée avant acceptation a été corrigée par migration additive. L’interface Magasin expose désormais recherche et refus motivé.

## Structure et impacts

Les nouvelles tables concernent uniquement le devis et la commande client de pièces. Aucune table de stock ou d’achat parallèle n’est créée. Les impacts sont limités aux routes SAV/Pièces, au service documentaire, aux écrans correspondants et aux invalidations temps réel.

## Travaux non déclarés clos

La liaison complète besoin Magasin → achat → réception → affectation → livraison, la matrice 240, les 20 parcours Chromium et la consolidation des 110 intégrations doivent être terminées avant le verdict.

## Reprise du 30 novembre 2026

| Fichier | Cause et correction | Périmètre et preuves |
|---|---|---|
| `frontend/src/modules/service/DiagnosticsPanel.tsx` | Le sélecteur lisait `salePrice`, absent de `SparePart`. Il lit désormais `sellingPriceHT`, déjà mappé depuis `sale_price`. | Préremplissage du prix HT D04. Lint avant/après, build et tests frontend dans les preuves de reprise. |
| `backend-node/src/modules/documents/invoice-document-lines.ts` | Les lignes autonomes stockent un total HT. La projection PDF ajoute leur taxe, comme pour les lignes d’OR. | Rendu des lignes `SERVICE_DIAGNOSTIC`. Relecture Poppler du PDF archivé et du PDF de régression. Aucun changement des montants persistés. |
| `backend-node/test/erp17-pdf.test.ts` | Ajout d’une assertion documentaire ciblée sur le TTC de la ligne et du récapitulatif. | PDF réel rendu et extrait avec Poppler. Les cas OR et véhicule existants restent testés. |
| Rapports 01 à 30 et preuves de reprise | Rapprochement des journaux, assertions, documents et limites. | Dossier de la mission existante. Journaux d’origine préservés. |

| Fichier | Cause et correction | Périmètre et preuves |
|---|---|---|
| `backend-node/src/modules/workshop/sav-operations.routes.ts` | Les soldes du transit et le contrôle de disponibilité exigeaient un OR. Le prédicat des deux requêtes reconnaît également l’origine diagnostic autonome sur les factures de type atelier. | GET solde et POST transfert SAV. Encaissements, scopes, mouvements Treasury et confirmation existants. [Reproduction](preuves/reprise-2026-11-30/finance-avant.log) · [Rejeu](preuves/reprise-2026-11-30/finance-apres.log) · [Tests de transit](preuves/reprise-2026-11-30/transit-cible.tap) |
| `preuves/reprise-2026-11-30/qualification-financiere.cjs`, `qualification-comptable.cjs` | Reproducteurs sur la base fictive de qualification. | Scopes et permissions persistés, paiements, transferts, écritures et contrôles SQL. |

| Fichier | Cause et correction | Périmètre et preuves |
|---|---|---|
| `frontend/src/App.tsx` | La fiche et le dialogue métier avaient le même niveau d’empilement. Le gestionnaire, monté avant les écrans, passait derrière la fiche. Il est maintenant monté après les routes. | Clics normaux sur la confirmation D03 et la clôture D04. [Reproduction](preuves/reprise-2026-11-30/chromium-http-parcours.log) · [Rejeu](preuves/reprise-2026-11-30/chromium-http-final.log) |

## Seconde reprise du 30 novembre 2026

Les seules nouvelles modifications applicatives concernent `backend-node/src/modules/parts/part.routes.ts` et `backend-node/src/modules/parts/part-sales.routes.ts`. Les deux comparaisons de quantités empêchaient à tort l’achat et la réservation du reliquat après deux livraisons. Le rejeu démontre l’achat concurrent unique, deux réceptions et la clôture physique. Les preuves incluent des scripts de qualification, des journaux et une configuration Nginx publique sans clé privée. [Diff applicatif](preuves/cloture-tls-2026-11-30/diff-applicatif-travail.patch) · [Rejeu](preuves/cloture-tls-2026-11-30/reliquat-apres.log).

L’ajustement final de `part.routes.ts` empêche la réservation et la réception de couvrir deux fois la même pièce tout en conservant deux sources de stock distinctes. Les [deux scénarios opposés](preuves/cloture-tls-2026-11-30/reliquat-final.log) [sont rejoués](preuves/cloture-tls-2026-11-30/couverture-mixte-apres.log).

La concurrence d’initiation du transit produisait une insertion puis HTTP 500 sur la clé d’idempotence. Le verrou d’agence est pris avant la recherche de la clé, avec le mécanisme existant de reprise transactionnelle sur interblocage. Le rejeu reproduit une création puis une réponse idempotente. La présentation SAV réutilise la correspondance de statuts de facture existante afin d’éviter « Statut financier non reconnu ». [Avant](preuves/cloture-tls-2026-11-30/concurrence-finance.log) · [Après](preuves/cloture-tls-2026-11-30/concurrence-finance-final.log) · [Diff](preuves/cloture-tls-2026-11-30/diff-apres-interruption.patch)

Le premier emplacement de l’adaptation frontend a échoué à l’assertion d’architecture FR-UI-001. Le code final conserve l’appel existant dans la vue et normalise le statut dans `frontend/src/lib/userFacingLabels.ts`, en réutilisant la conversion de facture existante. Le rejeu Chromium montre « Partiellement payée » puis confirme le transfert. [Journal final](preuves/cloture-tls-2026-11-30/chromium-mappage-final.log)
