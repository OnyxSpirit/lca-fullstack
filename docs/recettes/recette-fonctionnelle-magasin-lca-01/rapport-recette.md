# RECETTE-FONCTIONNELLE-MAGASIN-LCA-01

## Verdict

**Catalogue et données fictives constitués. Recette Magasin partiellement validée.** Les commandes fournisseurs ont alimenté les dix références. Une vente a été facturée puis remise physiquement, deux autres restent réservées et facturées. La réception d’achat direct reste bloquée par une incompatibilité entre le type de mouvement écrit par l’application et le schéma MySQL. Les documents fictifs restent disponibles pour reprise.

## Environnement et périmètre

- ERP local à [127.0.0.1](http://127.0.0.1/parts), environnement persistant confirmé hors production par le responsable. Agence principale conservée pendant toute la recette.
- Chromium, rôle affiché **TEATING**. Actions constatées dans l’interface pour le catalogue, les catégories, les emplacements, les fournisseurs, les achats directs, les commandes et leur réception, les brouillons de factures fournisseur, les devis et les ventes. La liste exhaustive des droits du rôle n’a pas été extraite.
- MySQL 8.4.11, niveau 144, vérifié par lecture des métadonnées. Les écritures métier ont toutes été effectuées par l’interface. Les journaux et les métadonnées ont été consultés pour diagnostiquer l’échec de réception.
- Aucun règlement, envoi fournisseur externe, changement d’agence ou de rôle, changement de configuration, modification du code source, migration, déploiement, commit, push ou redémarrage. Le bouton **Envoyer** des commandes fictives a enregistré la transition interne vers **Envoyée**.

## Référentiels enregistrés

| Code catégorie | Catégorie, préfixée « RECETTE MAGASIN » |
| --- | --- |
| REC-MAG-FIL | Filtration |
| REC-MAG-FRE | Freinage |
| REC-MAG-MOT | Motorisation |
| REC-MAG-ELE | Électricité automobile |
| REC-MAG-SUS | Suspension et direction |
| REC-MAG-LUB | Lubrifiants et consommables |

Les emplacements actifs de l’Agence principale sont **REC-MAG-A01**, **REC-MAG-B01**, **REC-MAG-C01**, **REC-MAG-D01** et **REC-MAG-E01**, avec la mention « RECETTE MAGASIN » dans leurs libellés. Ils sont proposés dans la réception des commandes fournisseurs.

| Code fournisseur | Nom, préfixé « RECETTE MAGASIN » |
| --- | --- |
| RECETTE_MAGASIN_FOURNITURES_AUTOMOBILES | Fournitures automobiles |
| RECETTE_MAGASIN_EQUIPEMENTS_ET_FREINAGE | Équipements et freinage |
| RECETTE_MAGASIN_LUBRIFIANTS_ET_ELECTRICITE | Lubrifiants et électricité |

Le client fictif **CLI-000012** (« Client fictif RECETTE MAGASIN ») sert aux devis et ventes. Le référentiel des fournisseurs alimente les commandes et les factures. Le formulaire d’achat direct utilise un vendeur libre.

## Catalogue et rapprochement du stock

Prix unitaires en FCFA HT. Le stock initial était nul pour les dix articles. La colonne « Sortie » compte les remises physiques. Les deux ventes ouvertes totalisent quatre unités réservées.

| Référence | Désignation | Cat. | Empl. | Achat | Vente | Entrées | Sortie | Physique | Réservé | Disponible |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| REC-PDR-001 | Filtre à huile moteur | FIL | A01 | 4 500 | 7 500 | 6 | 1 | 5 | 0 | 5 |
| REC-PDR-002 | Filtre à air moteur | FIL | A01 | 8 000 | 12 500 | 25 | 0 | 25 | 2 | 23 |
| REC-PDR-003 | Filtre d’habitacle | FIL | A01 | 6 500 | 10 000 | 20 | 0 | 20 | 0 | 20 |
| REC-PDR-004 | Jeu de plaquettes de frein avant | FRE | B01 | 25 000 | 38 000 | 20 | 0 | 20 | 1 | 19 |
| REC-PDR-005 | Disque de frein avant | FRE | B01 | 35 000 | 52 000 | 16 | 0 | 16 | 0 | 16 |
| REC-PDR-006 | Bougie d’allumage | MOT | C01 | 3 500 | 6 000 | 40 | 0 | 40 | 0 | 40 |
| REC-PDR-007 | Batterie automobile 12 V — 60 Ah | ELE | D01 | 55 000 | 85 000 | 12 | 0 | 12 | 1 | 11 |
| REC-PDR-008 | Amortisseur avant | SUS | E01 | 45 000 | 68 000 | 16 | 0 | 16 | 0 | 16 |
| REC-PDR-009 | Huile moteur 5W-30 — 5 L | LUB | E01 | 18 000 | 28 000 | 30 | 0 | 30 | 0 | 30 |
| REC-PDR-010 | Balai d’essuie-glace | LUB | E01 | 5 000 | 8 500 | 24 | 0 | 24 | 0 | 24 |
| **Total** | | | | | | **209** | **1** | **208** | **4** | **204** |

L’historique de **REC-PDR-001**, consulté après actualisation, affiche l’entrée fournisseur **+6**, de 0 à 6, avec le bon **BR-20261202-8699B801**, puis la vente **−1**, de 6 à 5, au même emplacement. Les achats directs encore ouverts ne sont pas comptés comme des entrées. L’acceptation du devis Divers laisse les réservations à effectuer.

## Documents conservés

### Achats directs et commandes fournisseur

Les achats directs ci-dessous sont **ouverts à crédit**, sans réception validée. Leur formulaire propose une seule ligne de pièce par achat. Les commandes fournisseur constituent un circuit distinct, utilisé pour obtenir du stock sans ajustement manuel. Le responsable doit tenir compte des entrées déjà réalisées avant de réceptionner les achats directs lors d’une future recette.

| Pièce | Achat direct ouvert | Quantité / montant FCFA | Commande fournisseur | Reçu / reliquat |
| --- | --- | ---: | --- | ---: |
| 001 | ADP-35E883AD-3CA | 30 / 135 000 | BC-20261202-C1495C0D | 6 / 4 |
| 002 | ADP-2AFF2D89-663 | 25 / 200 000 | BC-20261202-516A0893 | 25 / 0 |
| 003 | ADP-947E1CDF-900 | 20 / 130 000 | BC-20261202-4AD2BE91 | 20 / 0 |
| 004 | ADP-92053D96-2CE | 20 / 500 000 | BC-20261202-098242C5 | 20 / 0 |
| 005 | ADP-EC6A6D10-DBE | 16 / 560 000 | BC-20261202-A4A43837 | 16 / 0 |
| 006 | ADP-1CEF775B-1F4 | 40 / 140 000 | BC-20261202-4E1AB9D7 | 40 / 0 |
| 007 | ADP-81159EE9-FAC | 12 / 660 000 | BC-20261202-B160EF70 | 12 / 0 |
| 008 | ADP-4C7FA953-1C1 | 16 / 720 000 | BC-20261202-AEF23E94 | 16 / 0 |
| 009 | ADP-2D1D4B86-EA3 | 30 / 540 000 | BC-20261202-A518E0E3 | 30 / 0 |
| 010 | ADP-85FB7870-F56 | 24 / 120 000 | BC-20261202-195CDA2B | 24 / 0 |

### Factures fournisseur, devis et ventes

| Référence | Document | Total FCFA | État et prochaine étape |
| --- | --- | ---: | --- |
| REC-MAG-FF-001 | Facture fournisseur | 135 000 | Brouillon, 0 payé. Ligne renvoyant à ADP-35E883AD-3CA. Association documentaire et soumission à contrôler. |
| REC-MAG-FF-002 | Facture fournisseur | 500 000 | Brouillon, 0 payé. Ligne renvoyant à ADP-92053D96-2CE. Association documentaire et soumission à contrôler. |
| DEV-PR-52F9F751-2A1 | Devis Entretien | 65 990 | Brouillon. Détail et émission disponibles. Action de modification absente du détail observé. |
| DEV-PR-55A74EDD-A27 | Devis Freinage | 168 244 | Émis. Remise fixe de 500 FCFA sur la ligne de plaquettes. Acceptation ou refus à tester. |
| DEV-PR-A6B38C2A-F66 | Devis Divers | 149 814 | Accepté. Actions de réservation par emplacement et section Commande client visibles. |
| VPR-84050EC9-6C0 | Vente simple, facture FAC-LCABZV-2026-000002 | 8 918 | Remise d’un filtre à huile effectuée. Facture non réglée. Sortie physique confirmée. |
| VPR-6C27A726-9BC | Vente multiligne, facture FAC-LCABZV-2026-000003 | 74 313 | Facturée, deux filtres à air et un jeu de plaquettes réservés. Remise physique à poursuivre. Remise fixe saisie de 500 FCFA. |
| VPR-A87E5F5B-6F3 | Vente intermédiaire, facture FAC-LCABZV-2026-000004 | 101 065 | Facturée, une batterie réservée. Remise physique à poursuivre, 0 payé. |

Les brouillons de facture ne comportent pas d’association structurée à l’achat direct. La référence a été indiquée dans le libellé de ligne pour faciliter la reprise. Aucun rapprochement financier n’a été réalisé.

## Registre détaillé des anomalies et limites

### MAG-AN-01 — Réception d’achat direct en HTTP 500

**Gravité bloquante pour la réception directe.** La commande fournisseur ordinaire reste utilisable.

1. Dans **Pièces de Rechange → Achats directs**, ouvrir **ADP-35E883AD-3CA**.
2. Cliquer sur **Réceptionner**. Après la réception standard du filtre à huile, le formulaire propose la ligne **11**, rattachée à **REC-MAG-A01**.
3. Confirmer la ligne, saisir **24** sur les **30** commandées et confirmer.
4. L’interface affiche **« Opération impossible »**, puis **« Erreur interne du serveur »**. Le dossier reste **Ouvert**, avec **0 reçu**. Les **6** unités d’entrée du filtre à huile proviennent de la commande fournisseur, comme l’indique son historique.

**Attendu** — Réception partielle, reliquat de six unités sur cet achat direct et entrée physique de 24 unités.  
**Preuve** — Nginx enregistre quatre réponses HTTP 500 de `POST /api/part-direct-purchases/1/receipts` pendant la recette. Le backend journalise MySQL **1265**, `WARN_DATA_TRUNCATED`, SQLSTATE `01000`, avec le message `Data truncated for column 'movement_type' at row 1`. Aucun identifiant de corrélation n’a été relevé.  
**Cause confirmée** — La route de réception directe écrit `purchase_receipt` dans `part_movements.movement_type`. La définition effective sous MySQL 8.4.11 et niveau 144 accepte `purchase` et les autres types listés, mais n’inclut pas `purchase_receipt`. L’échec est confirmé alors que la ligne de stock correcte est sélectionnée.  
**Impact** — Blocage des entrées et du reliquat d’achat direct, ouverture de dettes vendeur de recette à conserver sans rapprochement, absence de réception directe à relier à la suite du parcours. Aucun correctif appliqué durant cette mission.

### MAG-AN-02 — Premier approvisionnement direct sans ligne de stock

**Gravité majeure pour une référence neuve.** Sur le même achat, avant la création de la ligne de stock par une réception ordinaire, **Réceptionner** ouvre une zone libre intitulée **« Valeur »** et affiche **« Aucun emplacement disponible »**. Les cinq emplacements actifs sont pourtant sélectionnables dans la réception fournisseur standard. Le champ attend l’identifiant d’une **ligne de stock de la pièce**. L’identifiant d’un emplacement du référentiel relève d’une autre entité.

**Attendu** — Le parcours explique le prérequis et propose une voie métier pour le premier approvisionnement d’une pièce.  
**Constaté** — Aucun choix valide n’est présenté pour la référence neuve. La commande standard a ensuite créé la ligne de stock. Cette limite est distincte du HTTP 500 constaté avec la bonne ligne.

### MAG-AN-03 — Codes techniques affichés dans les statuts et la traçabilité

**Gravité mineure.** Les trois contextes suivants affichent un libellé de repli avec la valeur technique.

| Écran et étape | Affichage constaté | Attendu |
| --- | --- | --- |
| Ventes directes, ouvrir VPR-6C27A726-9BC ou VPR-A87E5F5B-6F3 | « Valeur Pièces non reconnu (INVOICED) » | État métier français, par exemple « Facturée » |
| Factures fournisseurs, afficher REC-MAG-FF-001 ou REC-MAG-FF-002 | « Brouillon · Valeur Pièces non reconnu (UNPAID) » | Situation de règlement lisible, par exemple « Non réglée » |
| Catalogue, détails de REC-PDR-001, Historique des mouvements | « Valeur Pièces non reconnu (part_sale) » et « Valeur Pièces non reconnu (purchase_order) » | Références et types d’origine métier, « Vente directe » et « Commande fournisseur » |

Les montants et quantités ont pu être lus. Le rapport distingue ce défaut de traduction d’une erreur comptable ou de stock.

### MAG-AN-04 — Inventaire consultatif reste fermé

**Gravité moyenne.** Dans **Pièces de Rechange**, activer **Inventaire quantitatif, financier et traçabilité** au pointeur ou au clavier. Le titre prend le focus, mais le volet reste fermé dans la session observée. Les exports CSV/XLSX du volet et leurs totaux n’ont donc pas été vérifiés.

Le module expose aussi une opération de comptage au niveau de la fiche pièce. Deux documents de comptage autonomes, dont un avec écarts gardé à l’état de préparation, n’ont pas été constatés. Aucun inventaire global ni régularisation d’écart n’a été déclenché.

### MAG-LIM-01 — Association de la facture à l’achat direct

Dans le formulaire **Nouvelle facture fournisseur**, les associations proposées sont **Commande associée** et **Réception associée**. Aucun sélecteur d’achat direct n’a été observé. Les deux brouillons ont été conservés avec référence d’achat dans la description. La validation et le rapprochement structurés n’ont pas été vérifiés. Cette observation représente une limite de couverture et ne démontre pas une défaillance de la validation d’une facture liée à une commande standard.

### MAG-LIM-02 — Modification du devis et lecture des PDF

Le détail du brouillon **DEV-PR-52F9F751-2A1** proposait **Émettre le devis**. Aucun contrôle de modification n’a été observé dans ce détail. Le brouillon reste disponible pour approfondir le test. Le devis Freinage a été émis et l’archivage est attesté par le journal GED. L’action **Consulter le PDF** a été déclenchée, mais l’ouverture et le contenu du PDF n’ont pas été confirmés dans le navigateur. La présence des marques, les autres PDF et les exports doivent rester hors du verdict de validation.

### Points métier à distinguer des anomalies

- **Protection de stock observée.** Une tentative de vente de **6** unités de REC-PDR-001 pour **5** disponibles a affiché **« Stock disponible insuffisant. »** Trois ventes de recette sont référencées. Le stock de la pièce est resté à 5.
- **Remise avec solde ouvert.** Sur VPR-84050EC9-6C0, la remise physique a réussi alors que la facture était encore à 0 payé et présentait un solde de 8 918 FCFA. Aucun encaissement n’a été déclenché. Ce résultat est à rapprocher de la règle commerciale attendue de la concession. La mission ne définit pas une obligation d’encaissement préalable.
- Des délais d’observation du navigateur sont survenus pendant certaines créations. Les données ont été contrôlées à nouveau avant de reprendre, afin d’éviter des doublons. Ces délais ne sont pas assimilés à des défauts applicatifs.

## Matrice de recette

| Exigence | Verdict | Vérification |
| --- | --- | --- |
| REC-MAG-01 | Validé partiellement | Six catégories créées avec codes saisis et vérifiées dans le sélecteur de pièces. Recherche propre au référentiel non exercée. |
| REC-MAG-02 | Validé | Cinq emplacements actifs vérifiés dans les commandes et le stock par emplacement. |
| REC-MAG-03 | Validé partiellement | Trois fournisseurs créés avec génération de code et vérifiés dans les commandes et factures. Achat direct à vendeur libre. |
| REC-MAG-04 | Validé | Dix références et prix créés. Catalogue retrouvé après actualisation. Les pièces sont accessibles dans les ventes et les achats. |
| REC-MAG-05 | Validé partiellement | Dix achats directs ouverts. Réception directe bloquée. Dix commandes créées et reçues dont une partiellement, avec reliquat de quatre unités. |
| REC-MAG-06 | Validé partiellement | Deux factures brouillon conservées. Association structurée, soumission, justificatifs et rapprochement non exercés. |
| REC-MAG-07 | Validé partiellement | Trois devis multiligne conservés aux états Brouillon, Émis et Accepté. Modification du brouillon et lecture du PDF non confirmées. |
| REC-MAG-08 | Validé partiellement | Trois ventes et factures, une remise physique et deux opérations à reprendre. Protection de disponibilité observée. Marques et documents PDF non contrôlés visuellement. |
| REC-MAG-09 | Validé partiellement | Rapprochement des dix stocks effectué. Traçabilité détaillée de l’entrée et de la sortie sur REC-PDR-001. Valorisation et consultation détaillée des dix historiques non vérifiées. |
| REC-MAG-10 | Non validé | Deux inventaires persistants conformes au périmètre attendu non créés. Aucun écart régularisé. |
| REC-MAG-11 | Validé partiellement | Navigation, formulaires, sélecteurs 10/20/50/100, recherche de pièce et actualisation observés. Exports et PDF non vérifiés. Défauts de libellés recensés. |

## Guide de reprise

1. **Devis à modifier ou émettre** — ouvrir **DEV-PR-52F9F751-2A1**. Vérifier d’abord si une action de modification est proposée au brouillon.
2. **Devis à convertir dans le circuit Magasin** — ouvrir **DEV-PR-A6B38C2A-F66**. Les actions de réservation par emplacement sont disponibles. Pour reprendre au stade précédent, ouvrir **DEV-PR-55A74EDD-A27**, resté émis.
3. **Vente directe à reprendre** — ouvrir **VPR-A87E5F5B-6F3** pour la remise d’une batterie ou **VPR-6C27A726-9BC** pour une remise multiligne. Consulter **VPR-84050EC9-6C0** comme exemple de vente déjà remise.
4. **Réception à poursuivre** — ouvrir **BC-20261202-C1495C0D** dans le catalogue. Il reste quatre filtres à huile à réceptionner. Utiliser **ADP-35E883AD-3CA** pour reproduire le défaut de réception directe. Ne pas compter les quantités des deux circuits comme une seule commande.
5. **Facture à consulter** — **REC-MAG-FF-001** ou **REC-MAG-FF-002**. Les deux sont en brouillon sans règlement.
6. **Inventaire avec écarts** — aucun document prêt à reprendre. Pour un essai futur de comptage ciblé, les emplacements **REC-MAG-A01** à **REC-MAG-E01** et les articles **REC-PDR-001** à **REC-PDR-010** identifient le lot fictif.
7. **Quantités pour de nouvelles opérations** — consulter la colonne Disponible du rapprochement. **REC-PDR-006** (40), **REC-PDR-009** (30) et **REC-PDR-010** (24) permettent des essais supplémentaires sans toucher aux réservations déjà constituées.
