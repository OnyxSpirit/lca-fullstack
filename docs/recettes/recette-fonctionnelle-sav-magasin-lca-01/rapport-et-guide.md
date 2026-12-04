# Recette fonctionnelle SAV–Magasin LCA 01 — rapport et guide

Date : 4 décembre 2026. Environnement utilisé : ERP local `http://127.0.0.1`, agence principale, données clients et véhicules fictives. Les opérations ont été réalisées dans l'interface ERP, sans insertion SQL ni appel API direct.

## Guide du parcours

1. Dans **SAV > Nouveau diagnostic**, choisir « Véhicule extérieur », créer le client fictif et renseigner chaque véhicule. Pour une flotte, ajouter les véhicules dans la même réception : l'ERP crée un diagnostic individuel par véhicule.
2. Dans chaque diagnostic, affecter le technicien, accepter les conditions tarifaires, saisir le compte rendu, puis chiffrer la main-d'œuvre et les pièces du catalogue.
3. Émettre et accepter le devis. Pour la flotte, attendre la validation des trois chiffrages, puis émettre le devis global : son acceptation crée trois OR.
4. Dans **Pièces de Rechange > Demandes Atelier**, préparer les pièces, les remettre, relever les bons de livraison et confirmer la réception. Lancer les travaux de chaque OR avant d'enregistrer l'utilisation des pièces.
5. Dans chaque OR, terminer les tâches, terminer les travaux, rapprocher les quantités, valider le contrôle qualité et finaliser. Contrôler ensuite la facture client dans **Facturation SAV** et les factures internes dans **Caisse de transit**.
6. Encaisser les factures et régler les factures internes depuis les interfaces habilitées. Vérifier les soldes et les écritures avant de soumettre puis confirmer les transferts. Restituer les véhicules selon les préconditions de l'ERP.

## Scénario 1 — véhicule individuel

Client fictif « Recette SAV Individuel LCA01 », Toyota Corolla `REC-OR-01`, VIN `LCAREC20261204A01`. Diagnostic `DIA-1796400515464-a15db6dd`, devis accepté `DEV-SAV-5-1796400618832`, OR finalisé `OR-D5-1796400646642`. Le devis comprend 35 000 FCFA HT de main-d'œuvre, un filtre à huile à 7 500 FCFA HT et des plaquettes à 38 000 FCFA HT, soit 80 500 FCFA HT et 95 714,50 FCFA TTC (95 715 FCFA affichés après arrondi).

Demande interne `DPI-OR-D5-1796400646642-2` ; bon de livraison reçu `BLI-OR-D5-1796400646642-F95B5A50`. Les deux pièces ont été consommées. Facture client émise `FAC-LCABZV-2026-000008`. Facture interne `FI-SAV-MAG-2`, brouillon de 45 500 FCFA HT au dernier contrôle par Codex.

## Scénario 2 — flotte de trois véhicules

Client fictif « Recette Flotte LCA01 », Toyota Corolla `REC-FLT-01`, `REC-FLT-02`, `REC-FLT-03`, VIN respectifs `LCAREC20261204B01`, `LCAREC20261204B02`, `LCAREC20261204B03`. Une réception groupée a créé les trois diagnostics suivants :

| Véhicule | Diagnostic | OR finalisé | Demande interne | Bon de livraison reçu | Facture interne, brouillon au dernier contrôle |
| --- | --- | --- | --- | --- | --- |
| REC-FLT-01 | `DIA-1796401096309-1e9eac72` | `OR-D6-1796401304429` | `DPI-OR-D6-1796401304429-3` | `BLI-OR-D6-1796401304429-470D6874` | `FI-SAV-MAG-3` — 7 500 FCFA HT |
| REC-FLT-02 | `DIA-1796401096319-7080dbe4` | `OR-D7-1796401304628` | `DPI-OR-D7-1796401304628-4` | `BLI-OR-D7-1796401304628-6D50148B` | `FI-SAV-MAG-4` — 12 500 FCFA HT |
| REC-FLT-03 | `DIA-1796401096330-b3c73d6d` | `OR-D8-1796401304645` | `DPI-OR-D8-1796401304645-5` | `BLI-OR-D8-1796401304645-FAF2183B` | `FI-SAV-MAG-5` — 10 000 FCFA HT |

Chaque véhicule possède une prestation à 35 000 FCFA HT et une pièce réellement consommée. Devis global accepté `DEV-SAV-G1-1796401296612`, 135 000 FCFA HT et 160 515 FCFA TTC. Après finalisation des trois OR, **une seule facture client** `FAC-LCABZV-2026-000009` est apparue pour 160 515 FCFA. Les trois factures internes totalisaient 30 000 FCFA HT, sans TVA affichée sur ces transactions internes.

## Vérifications financières et limites des preuves

Au dernier contrôle direct de Codex, la caisse SAV « Caisse de Transit SAV » était active à **40 000 FCFA** ; la caisse Magasin active « Caisse Magasin recette SAV LCA 01 » était à **0 FCFA**. La trésorerie affichait 40 000 FCFA consolidés, 0 FCFA en transit et 0 FCFA de fonds centraux attribués. Les deux factures clients affichaient 0 FCFA encaissé, et les quatre factures internes étaient en brouillon. Aucun transfert de cette recette n'avait été soumis ou confirmé par Codex. Aucun compte central actif n'apparaissait parmi les trois comptes listés dans le paramétrage consulté.

Le responsable du projet indique avoir ensuite encaissé les factures afin d'alimenter les caisses et constaté que celles-ci apparaissent correctement. **Cette évolution est déclarée par l'utilisateur ; Codex ne l'a pas revérifiée dans l'ERP.** Les références des règlements, leurs montants exacts, les soldes finaux, les règlements internes, les transferts et les restitutions ne sont donc pas attestés dans cette recette.

La revue automatique du navigateur a refusé la validation d'un encaissement par Codex, au motif que la transaction financière devait être effectuée par l'utilisateur. Cette étape et les transactions financières suivantes ont été laissées à sa prise en main.

## Anomalies et réserves observées

- Dans **SAV > Caisse de transit > Factures internes SAV–Magasin > Détails** de `FI-SAV-MAG-2`, les deux totaux de ligne affichaient `NaN FCFA`, alors que les quantités, prix unitaires et total de facture étaient lisibles.
- Dans les bilans des diagnostics, « Préconisations : Aucune » s'affichait malgré une recommandation saisie dans la conclusion. Aucun champ distinct de préconisation n'était présenté dans le formulaire utilisé.
- Après réception d'une pièce, tenter « Utiliser » alors que l'OR est encore en préparation renvoie « Action interdite au statut received ». L'opération a réussi après lancement des travaux de l'OR ; il s'agit d'une précondition du parcours observé, sans blocage persistant.
- L'ancien compte de transit Magasin supprimé logiquement apparaissait inactif alors qu'une nouvelle caisse Magasin était active. Un correctif d'affichage multicaisse distinct a ensuite été apporté au code ; il n'a pas été qualifié dans cette recette navigateur.

## Reprise de la recette — 4 décembre 2026

Les deux factures clients de la recette sont payées : `FAC-LCABZV-2026-000008` pour 95 714,50 FCFA TTC (95 715 FCFA affichés) et `FAC-LCABZV-2026-000009` pour 160 515 FCFA TTC. Le responsable du projet a validé les encaissements depuis l'interface ; Codex a vérifié ensuite les statuts « Payée » et les soldes nuls. La caisse SAV est passée de 200 515 à 296 230 FCFA après l'encaissement individuel. Le Magasin présentait déjà un encaissement confirmé de vente directe `REG-LCABZV-2026-000002` de 101 065 FCFA.

Les quatre factures internes `FI-SAV-MAG-2` à `FI-SAV-MAG-5` sont payées, respectivement pour 45 500, 7 500, 12 500 et 10 000 FCFA HT, soit 75 500 FCFA sans TVA sur ces transactions internes. Les règlements effectués par le responsable ont ramené la caisse SAV de 296 230 à 220 730 FCFA et porté la caisse Magasin de 101 065 à 176 565 FCFA. Le détail de `FI-SAV-MAG-2` affiche 7 500 + 38 000 = 45 500 FCFA, sans montant `NaN`.

Le responsable a soumis puis confirmé deux transferts physiques en espèces vers le compte `CAISSE_ESPECE` (« Caisse en espece ») :

| Origine | Référence | Montant | Solde source avant → après | Statut final |
| --- | --- | ---: | ---: | --- |
| SAV | `TRS-1-41F31C3B` | 50 000 FCFA | 220 730 → 170 730 FCFA | Confirmé |
| Magasin | `TRM-42F7E513-3E1C-44F0-84D7-AE4DF3D39528` | 15 000 FCFA | 176 565 → 161 565 FCFA | Confirmé |

Le compte central affiche 65 000 FCFA après les deux réceptions. Le journal de trésorerie montre pour le transfert SAV un débit source de 50 000 FCFA et un crédit central de 50 000 FCFA ; aucun second débit source n'est visible. Les trois soldes finaux sont 170 730 FCFA en SAV, 161 565 FCFA au Magasin et 65 000 FCFA sur le compte central. Leur somme, 397 295 FCFA, correspond au total des fonds encaissés observés ; les transferts n'ont pas modifié ce total.

Codex a enregistré la restitution des quatre véhicules fictifs avec leurs kilométrages de sortie : `REC-OR-01` à 45 000 km, `REC-FLT-01` à 50 000 km, `REC-FLT-02` à 51 000 km et `REC-FLT-03` à 52 000 km. Les OR `OR-D5-1796400646642`, `OR-D6-1796401304429`, `OR-D7-1796401304628` et `OR-D8-1796401304645` apparaissent tous « Clôturé ».

### Réserves de preuve

- Le scénario exigeait un premier règlement **partiel** de la facture interne individuelle suivi du solde. Les quatre factures sont soldées, mais le fractionnement demandé n'a pas été attesté par le contrôle des règlements.
- Le transfert SAV a été observé « En attente de réception » après le débit source, puis « Confirmé » avec crédit central. Le solde central avant confirmation n'a pas été relevé directement. Le transfert Magasin a été contrôlé après confirmation uniquement.
- Les anomalies initiales du présent rapport restent des constats historiques ; leurs correctifs techniques ont été traités dans les missions de développement distinctes.

## Verdict documenté

**RECETTE VALIDÉE AVEC RÉSERVES.** Les deux parcours métier, les encaissements, les règlements internes, les deux transferts confirmés, les soldes finaux et les quatre restitutions sont observés dans l'ERP. Les réserves ci-dessus concernent le fractionnement du règlement interne individuel et la preuve directe de l'absence de crédit central avant chaque réception.
