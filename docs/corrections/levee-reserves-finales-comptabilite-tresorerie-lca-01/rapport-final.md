# Rapport final — LEVEE-RESERVES-FINALES-COMPTABILITE-TRESORERIE-LCA-01

## A. Synthèse exécutive

**Verdict : STABILISATION TECHNIQUE NON VALIDÉE — RÉSERVES TECHNIQUES RÉSIDUELLES.** Les dix exigences ont été examinées dans le périmètre demandé ; aucune ne peut être déclarée entièrement levée sur les preuves disponibles. Deux suites MySQL ciblées ont réussi en mode dédié, sans test ignoré. Six scénarios T-STAB prioritaires ont reçu une nouvelle preuve, dix n'ont pas été rejoués dans ce lot. Les validations antérieures restent conservées sans réexécution inutile. Les cinq échecs intermédiaires de préparation des fixtures et assertions ont été corrigés ou isolés ; les deux exécutions finales ont réussi. Aucune recette manuelle, aucun commit, push ou déploiement.

| Indicateur final | Nombre |
|---|---:|
| Exigences FIN-RES examinées | 10/10 |
| Exigences complètement corrigées et qualifiées | 0 |
| Exigences déjà conformes, démontrées dans leur entier | 0 |
| Exigences partielles ou non levées | 10 |
| Réserves R-STAB encore ouvertes ou partielles | 5 |
| Suites ciblées réussies au dernier passage | 2 |
| Suites ciblées en échec au dernier passage | 0 |
| Scénarios T-STAB prioritaires sans nouvelle exécution | 10 |

Les données historiques ne photographient pas la nature VN/VO sur la facture ; les avoirs ne portent pas la ventilation des lignes corrigées ; les règlements fournisseurs et RH ne relient pas encore de façon démontrée chaque dette constatée à son apurement. Ces lacunes empêchent un verdict positif. La recette utilisateur et visuelle reste du ressort du responsable du projet.

## B. Matrice des dix exigences

| Référence | Constat et cause confirmée | Intervention et fichiers | Qualification et résultat | Statut / réserve |
|---|---|---|---|---|
| FIN-RES-01 | Transfert/retour Magasin auparavant qualifiés séparément ; rapprochement comptable manquant. | Extension de `backend-node/test/parts-transit-mysql.integration.test.ts` avec les mouvements et événements réels, quatre schémas, liaisons caisse/centre/transit et soldes. | MySQL 8.4 : 100 FCFA départ, réception, retour en deux jambes ; quatre écritures équilibrées, net nul sur trois comptes, rejeu idempotent. | Partiel : cas SAV équivalent et grand livre à rapprocher dans la même suite. |
| FIN-RES-02 | `vehicles.vehicle_type` distingue neuf/occasion, mais la facture ne photographie pas cette valeur ; `DELIVERY_SERVICE` identifie les lignes de livraison. | Analyse ciblée des sources et précision du guide. Aucune migration non qualifiée introduite. | Livraison : composante `DELIVERY_HT` existante ; aucune preuve de critère de schéma VN/VO figé. | Non levée : snapshot fiable et sélection à développer/qualifier. |
| FIN-RES-03 | Avoirs clients et fournisseurs découverts avec montant agrégé, sans ventilation de lignes corrigées. | Analyse du producteur `accounting-integration.service.ts` et du guide. | Aucun nouveau test de ventilation partielle/totale ; ne pas imputer forfaitairement. | Non levée : données de correction d'origine et tests requis. |
| FIN-RES-04 | Facture fournisseur validée et décaissement budgétaire ont des événements distincts ; le second n'identifie pas systématiquement la dette fournisseur à éteindre. | Analyse ciblée du producteur et des références existantes. | Scénario 500 000 / 200 000 / 300 000 non exécuté. | Non levée : liaison dette–règlement à implémenter et qualifier. |
| FIN-RES-05 | La rémunération RH validée et ses cotisations sont snapshotées, sans producteur comptable distinct de constatation et d'apurement démontré. | Analyse ciblée des tables et du moteur d'intégration ; guide maintenu conforme. | Scénario 475 000 / 430 000 / 45 000 non exécuté. | Non levée : événements/données minimaux, confidentialité et tests requis. |
| FIN-RES-06 | Les factures internes SAV–Magasin utilisent une table distincte des factures clients, mais le rapprochement avec la facture finale restait absent. | Extension de `backend-node/test/sav-magasin-03-internal-payment.integration.test.ts` : découverte comptable dans une transaction annulée, sans vente externe issue de la facture interne ; guide précisé. | MySQL 8.4 : facture interne 186,67 FCFA, deux paiements atomiques ; zéro événement de facture client correspondant. | Partiel : scénario final 100 000 + 50 000 = 150 000 de chiffre d'affaires externe non rapproché. |
| FIN-RES-07 | Acquisitions/amortissements disposent de services dédiés antérieurement qualifiés ; rapprochement facture/règlement/acquisition restant. | Préservation des services et des résultats antérieurs ; aucune seconde automatisation. | Aucune nouvelle preuve transversale dans ce lot. | Partiel : rapprochement et absence de double constatation à qualifier. |
| FIN-RES-08 | Une assertion ancienne attendait 409 pour une ressource Magasin d'une autre agence ; le service masque correctement la ressource avec 404. | Attente corrigée dans la suite Magasin ; contrôles de liaison transit de la mission précédente conservés. | Refus inter-agences 404 et scénario Magasin complet réussis ; pas de changement d'attribution ni de scope. | Partiel : matrice exhaustive des routes comptables non rejouée. |
| FIN-RES-09 | Six qualifications TRV transversales restent ouvertes dans le bilan des 88. | Recherche ciblée des formats anglais et sélecteurs ; maintien du véritable `datetime-local` Showroom ; aucune substitution de calendrier. | Les usages `en-CA` trouvés servent au calcul technique de dates, sans libellé utilisateur démontré. Les PDF/CSV/XLSX de la précédente mission restent qualifiés sur leur échantillon. | Non levée : couverture de tous les rendus et artefacts insuffisante. |
| FIN-RES-10 | Seize scénarios T-STAB étaient explicitement prioritaires. | Nouvelle preuve intégrée sur T-STAB-13/14/15/26/34/35 ; matrice C mise à jour. | Deux suites MySQL dédiées réussies, backend TypeScript Node 22 et `git diff --check` réussis. | Partiel : dix scénarios prioritaires sans nouvelle exécution et plusieurs scénarios encore partiels. |

## C. Matrice actualisée des quarante scénarios T-STAB

**Lecture :** « antérieur » reprend la preuve du [rapport précédent](../correctif-stabilisation-finale-comptabilite-tresorerie-lca-01/rapport-final.md) sans la requalifier ; « nouveau » désigne une exécution de ce lot. La limite indiquée empêche de convertir une preuve partielle en réussite complète.

| Référence | Preuve conservée ou nouvelle | Résultat actuel |
|---|---|---|
| T-STAB-01 | Antérieur : Recherche ciblée des libellés ; lint/build frontend. | Passé techniquement ; recette visuelle interdite. |
| T-STAB-02 | Antérieur : Pagination commune 10/20/50/100 vérifiée dans le code ; lint/build. | Partiel : pas de test d'interaction filtre/compteur. |
| T-STAB-03 | Antérieur : `recette-accounting-draft-mysql`, brouillon exercice DRAFT. | Passé. |
| T-STAB-04 | Antérieur : Même suite, refus de poste en DRAFT. | Passé. |
| T-STAB-05 | Antérieur : Même suite, poste en exercice et période OPEN. | Passé. |
| T-STAB-06 | Antérieur : Même suite, période CLOSED. | Passé. |
| T-STAB-07 | Antérieur : `recette-accounting-integration-reference-mysql`, événement conservé en régularisation puis posté après ouverture. | Passé. |
| T-STAB-08 | Antérieur : Brouillons et contrepassations testés ; aucune écriture historique réelle modifiée. | Partiel : copie fictive sans écritures historiques postées. |
| T-STAB-09 | Antérieur : `operational-finance-mysql`, PDF réel relu. | Passé : « Synthétique ». |
| T-STAB-10 | Antérieur : Même suite, CSV/XLSX/PDF générés puis relus. | Passé pour les exports financiers ciblés. |
| T-STAB-11 | Antérieur : `recette-accounting-schemes-mysql`, liaison et écriture SAV. | Passé après 180. |
| T-STAB-12 | Antérieur : Même suite, liaison et écriture Magasin distinctes. | Passé après 180. |
| T-STAB-13 | Nouveau : suite `parts-transit-mysql` sur transfert réel Magasin, événement départ et réception | Passé sur 100 FCFA ; transit soldé à la réception, puis après retour. |
| T-STAB-14 | Nouveau : suite `parts-transit-mysql`, refus et restitution réels avant réception | Passé pour le refus/restitution Magasin ; variante SAV non rejouée. |
| T-STAB-15 | Nouveau : suite `parts-transit-mysql`, retour financier réel centre→Magasin et deux écritures associées | Passé pour Magasin : quatre jambes comptables au total, net nul ; SAV non intégré. |
| T-STAB-16 | Antérieur : Circuits centraux existants et absence de transit dans le chemin central. | Passé sur cas ciblé. |
| T-STAB-17 | Antérieur : MySQL service SAV/Magasin et type véhicule/atelier. | Passé sur critères disponibles ; VN/VO non distingué. |
| T-STAB-18 | Antérieur : `recette-accounting-schemes-mysql`, chevauchement refusé. | Passé après 180. |
| T-STAB-19 | Antérieur : Date prospective, agence et bornes des schémas testées. | Partiel : matrice inter-agences exhaustive non exécutée. |
| T-STAB-20 | Antérieur : `recette-accounting-schemes-mysql`, facture mixte pièces/main-d'œuvre/diagnostic. | Passé après 180. |
| T-STAB-21 | Antérieur : Même suite, remise et TVA ; égalité débits/crédits. | Passé après 180 ; arrondis extrêmes non couverts. |
| T-STAB-22 | Antérieur : Même suite, TVA nulle sans ligne de taxe. | Passé après 180. |
| T-STAB-23 | Antérieur : Suites de référence et fournisseur, événements d'annulation et avoir. | Partiel : ventilation de l'avoir d'origine non établie. |
| T-STAB-24 | Antérieur : `recette-accounting-supplier-integration-mysql` existant. | Partiel : règlement/dette source distincts non prouvés intégralement. |
| T-STAB-25 | Antérieur : Analyse des événements disponibles. | Non exécuté : constatation RH/cotisation distincte absente. |
| T-STAB-26 | Nouveau : suite `sav-magasin-03-internal-payment`, facture et paiements internes réels, découverte sans événement de vente externe | Partiel : aucune double recette pour la facture interne ; facture finale client non rapprochée. |
| T-STAB-27 | Antérieur : Circuit d'acquisition dédié conservé ; qualification précédente reprise. | Partiel : pas de nouveau cas transversal acquisition/paiement. |
| T-STAB-28 | Antérieur : `recette-accounting-depreciation-mysql`, échéancier et VNC. | Passé. |
| T-STAB-29 | Antérieur : Même suite, deuxième dotation refusée. | Passé. |
| T-STAB-30 | Antérieur : `recette-accounting-schemes-mysql`, statut DRAFT à création. | Passé après 180. |
| T-STAB-31 | Antérieur : Même suite, date d'activation prospective ; événement antérieur en régularisation. | Passé après 180. |
| T-STAB-32 | Antérieur : Même suite, `historicalPreview` en lecture seule. | Passé après 180, aperçu plafonné. |
| T-STAB-33 | Antérieur : Même suite : original et inverse sans écriture neutralisés avec tentatives `IGNORED` ; original déjà posté conservé, inverse posté, solde net nul ; rejeu idempotent. | Passé sur deux cas fictifs. |
| T-STAB-34 | Nouveau : suite `parts-transit-mysql`, accès à une ressource étrangère refusé 404 | Passé pour cette route ; autres routes à qualifier. |
| T-STAB-35 | Nouveau : suite `parts-transit-mysql`, permissions et refus inter-agences du circuit | Partiel : matrice complète OWN/AGENCY des nouvelles routes non exécutée. |
| T-STAB-36 | Antérieur : Deux traitements simultanés d'un événement ; une seule écriture. | Passé après 180. |
| T-STAB-37 | Antérieur : Date de test remplacée par `CURRENT_DATE`/lendemain ; suite financière. | Passé. |
| T-STAB-38 | Antérieur : `operational-finance-mysql`, transferts et fonds conservés. | Passé sur les circuits ciblés. |
| T-STAB-39 | Antérieur : Même suite, budget/réservation/décaissement. | Passé sur les cas ciblés ; pas de recette UI. |
| T-STAB-40 | Antérieur : `recette-accounting-draft-mysql` et suites financières antérieures, écritures et balances. | Partiel : grand livre et tous exports non rejoués après 180. |

## D. Statut des réserves R-STAB

| Réserve | Statut final | Preuve et travail restant |
|---|---|---|
| R-STAB-02 | Partiellement levée | Magasin : retour financier réel, événements et écritures rapprochés. SAV et grand livre du même circuit restent à qualifier. |
| R-STAB-03 | Ouverte, bloquante | VN/VO non figé sur la facture, avoirs sans lignes d'allocation, dette fournisseur et salariale non apurée par un événement identifié, final SAV–Magasin non rapproché. Les règles validées dans le prompt ne suffisent pas sans ces adaptations techniques. |
| R-STAB-04 | Partiellement levée | Refus 404 inter-agences confirmé sur le transfert Magasin ; la matrice des nouvelles routes comptables reste incomplète. |
| R-STAB-05 | Ouverte | Les six références TRV-01 à TRV-06 conservent leur qualification partielle antérieure ; le contrôle ciblé n'établit pas une couverture exhaustive des rendus et artefacts. |
| R-STAB-06 | Réservée à Work et au responsable du projet | Pagination et rendu visuel nécessitent la recette utilisateur. Aucun contrôle manuel n'a été effectué par Codex. |

## E. Preuves financières et comptables

| Scénario fictif | Preuve chiffrée | Limite |
|---|---|---|
| Transfert Magasin puis retour | Départ 100 FCFA : débit transit 100, crédit caisse Magasin 100. Réception : débit centre 100, crédit transit 100. Retour : débit transit 100, crédit centre 100, puis débit caisse Magasin 100, crédit transit 100. Chaque événement est posté une fois ; la somme nette des trois comptes est zéro. | Circuit SAV équivalent et grand livre détaillé non rejoués. |
| Facture interne SAV–Magasin | Total interne 186,67 FCFA ; paiements 100 + 86,67 ; caisse source 500 → 313,33, caisse destination 0 → 186,67 ; total financier conservé à 500. Aucun événement `INVOICE_ISSUED` externe découvert pour cette facture interne. | Chiffre d'affaires externe de la facture finale client non mesuré dans la même suite. |
| Facture fournisseur | Référence validée : achat 500 000, règlements 200 000 + 300 000, dette cible zéro. | Non exécuté : la référence dette–règlement manque au producteur comptable. |
| Rémunération | Référence validée : charges 450 000 + 25 000, dettes 430 000 + 45 000, paiements séparés. | Non exécuté : producteurs comptables distincts non établis. |
| Immobilisation | Preuve antérieure conservée : base 120 000, dotation 10 000, amortissement cumulé 10 000, VNC 110 000 ; seconde dotation refusée. | Rapprochement transversal acquisition/facture/règlement non rejoué. |

## F. Préservation et sécurité

La nouvelle base `lca_int_sm_finres_20261209` a été créée sur l'instance MySQL 8.4 déjà étiquetée `environment=isolated` ; le runner officiel l'a installée de zéro jusqu'à la version 180 avec zéro avertissement. La suite interne a utilisé une autre copie fictive isolée pour éviter une collision de politique documentaire. Les migrations 176 à 180 et leurs journaux n'ont pas été modifiés. Les modifications du dépôt se limitent aux deux tests ciblés, au guide et au présent rapport ; les corrections antérieures sont conservées. Le refus inter-agences 404 a été qualifié, sans modifier les permissions. Les deux suites finales ont réussi sous Node 22, aucun test n'a été ignoré ; TypeScript/backend build et `git diff --check` ont réussi. Les vérifications frontend déjà valides restent conservées, sans réexécution après une absence de changement frontend dans ce lot. Aucun Docker existant n'a été arrêté ni supprimé, aucune donnée réelle n'a été modifiée, aucun commit, push ou déploiement n'a été effectué.

## G. Décisions de paramétrage comptable

Le comptable LCA doit choisir les comptes, la méthode de valorisation des stocks, le régime d'inventaire, les durées et méthodes réelles d'amortissement, les politiques fiscales particulières, ainsi que les règles de résultat et report à nouveau. Ce sont des décisions de paramétrage. La capture de la nature VN/VO au moment de la facturation, l'allocation fiable des avoirs partiels et le lien entre dette et règlement sont des travaux logiciels et de qualification encore ouverts ; ils ne sont pas présentés comme de simples choix de comptes. Le [guide de paramétrage](../../qualifications/qualification-parametrage-comptable-lca-01/guide-parametrage-comptable-work.md) distingue ces limites des événements disponibles.

## H. Verdict final

**STABILISATION TECHNIQUE NON VALIDÉE — RÉSERVES TECHNIQUES RÉSIDUELLES.** Les tests nouveaux renforcent la preuve sur le transit Magasin, la confidentialité inter-agences et l'absence d'événement de vente externe pour une facture interne. Les réserves R-STAB-02 à R-STAB-05 restent au moins partiellement ouvertes. La validation fonctionnelle, visuelle, comptable et la décision de mise en production appartiennent au responsable du projet.
