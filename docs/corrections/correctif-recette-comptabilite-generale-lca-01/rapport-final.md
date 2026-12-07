# Rapport final — CORRECTIF-RECETTE-COMPTABILITE-GENERALE-LCA-01

**État final de la qualification technique : avec réserves.** Le responsable du projet a confirmé le périmètre définitif : 84 exigences initiales et 4 exigences ergonomiques, soit 88 références distinctes. La matrice conserve chaque référence et sa description initiale.

## A. Synthèse générale

| Indicateur | Nombre |
|---|---:|
| Exigences initiales confirmées | 84 |
| Références initiales effectivement énumérées | 84 |
| Références ergonomiques | 4 |
| Références distinctes présentes dans la matrice | 88 |
| Conformes sans modification | 1 |
| Corrigées et techniquement qualifiées | 44 |
| Analysées selon le périmètre | 2 |
| En attente d’arbitrage | 9 |
| Qualification restante ou non validées | 32 |

## B. Matrice individuelle des exigences

Les descriptions ci-dessous sont reprises sans reformulation substantielle de l’annexe de mission.
### TRV-01 — Dates simples

**Description originale**

Uniformiser l'affichage des dates simples au format français JJ/MM/AAAA dans l'ensemble de l'ERP.

Éliminer les affichages techniques AAAA-MM-JJ et les formats américains MM/JJ/AAAA dans les interfaces utilisateur.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Dates ISO visibles dans plusieurs écrans | Formatage JJ/MM/AAAA centralisé et appliqué aux écrans comptables ciblés | utils.ts; AccountingPage.tsx; AccountingAdvancedPanels.tsx | TypeScript frontend et contrats ciblés réussis | Qualification restante | Inventaire exhaustif des écrans ERP non démontré |

### TRV-02 — Dates et heures

**Description originale**

Uniformiser les dates et heures au format français sur 24 heures.

Exemple : 07/12/2026 à 10:32.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Dates/heures techniques dans les historiques | Format 24 h « JJ/MM/AAAA à HH:MM » disponible et utilisé sur les historiques ciblés | utils.ts; AccountingReferenceManagement.tsx | TypeScript frontend réussi | Qualification restante | Couverture de tous les historiques ERP non démontrée |

### TRV-03 — Champs de saisie des dates

**Description originale**

Franciser les champs de saisie des dates, les calendriers et les sélecteurs de périodes.

Garantir la cohérence entre les dates saisies, affichées, enregistrées et transmises aux API.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Dates de formulaires sans intitulé explicite | Libellés permanents ajoutés aux dates comptables, d’exercice et de liaison; valeur API ISO conservée | AccountingPage.tsx; AccountingEntriesPanel.tsx; AccountingReferenceManagement.tsx | TypeScript frontend réussi | Qualification restante | Langue du calendrier natif et autres formulaires ERP non qualifiées |

### TRV-04 — Dates dans les documents et exports

**Description originale**

Uniformiser les dates dans :

- Les documents PDF.
- Les impressions.
- Les exports Excel.
- Les exports CSV.

Préserver les véritables types de dates dans les fichiers Excel lorsque cela est applicable.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Formats d’export hétérogènes | Format de date Excel configuré; artefact XLSX avec vraie date relu | financial-workbook.ts; recette-accounting-export-artifacts.mjs | Date Excel relue comme Date; PDF et CSV comptables générés | Qualification restante | Dates de tous les PDF, CSV et impressions ERP non qualifiées |

### TRV-05 — Affichage monétaire

**Description originale**

Uniformiser l'affichage des montants en FCFA dans l'ensemble de l'ERP, à la place de XAF dans les interfaces destinées aux utilisateurs.

Conserver XAF comme code monétaire technique dans la base de données et les échanges qui le nécessitent.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Code XAF exposé dans plusieurs vues | Format monétaire fr-CG affiche FCFA et conserve XAF dans les contrats techniques | utils.ts; financial-workbook.ts; AccountingAdvancedPanels.tsx | Intl 9 500 000 FCFA; XLSX relu avec format FCFA | Qualification restante | Inventaire exhaustif des affichages ERP non démontré |

### TRV-06 — Formatage des montants

**Description originale**

Respecter les séparateurs français des milliers et des décimales.

Supprimer les caractères parasites et les formats monétaires incohérents.

Ne modifier ni les montants enregistrés ni les calculs financiers.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Séparateurs et montants incohérents dans des exports | Formatage français et numérique Excel; CSV négatif préservé | utils.ts; accounting-document.ts; financial-workbook.ts | PDF, CSV, XLSX générés puis relus | Qualification restante | Tous les documents et vues ERP non couverts |

### UI-01 — Libellés permanents

**Description originale**

Ajouter des libellés permanents à tous les champs qui en sont dépourvus dans les formulaires de la Comptabilité générale.

Un placeholder ne doit pas constituer le seul moyen d'identifier un champ.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Champs comptables identifiés seulement par placeholder | Libellés permanents ajoutés aux formulaires principaux et modales de gestion | AccountingPage.tsx; AccountingEntriesPanel.tsx; AccountingReferenceManagement.tsx | TypeScript frontend réussi après ajout | Qualification restante | Exhaustivité des formulaires comptables non prouvée |

### UI-02 — Identification des champs numériques

**Description originale**

Identifier explicitement les champs numériques, notamment :

- Débit.
- Crédit.
- Montants.
- Unités monétaires.
- Autres valeurs numériques dont la signification n'est pas suffisamment explicite.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Débit et crédit peu explicites | Lignes d’écritures libellées Débit et Crédit en FCFA | AccountingEntriesPanel.tsx | TypeScript frontend réussi | Corrigée et qualifiée | — |

### UI-03 — Identification des dates

**Description originale**

Identifier clairement les champs correspondant aux dates de début, dates de fin, dates d'effet et dates comptables.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Dates de début, fin, effet ou comptables ambiguës | Libellés spécifiques ajoutés aux principaux formulaires comptables | AccountingPage.tsx; AccountingEntriesPanel.tsx; AccountingReferenceManagement.tsx | TypeScript frontend réussi | Qualification restante | Autres champs de date non exhaustivement inventoriés |

### UI-04 — Retrait des lignes de formulaire

**Description originale**

Permettre de retirer individuellement les lignes ajoutées dans les formulaires dynamiques, notamment dans les schémas comptables et les écritures.

Respecter les conditions minimales nécessaires à la validité des formulaires.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Lignes dynamiques non retirable individuellement | Retrait par ligne avec minimum de deux lignes dans écritures et schémas | AccountingEntriesPanel.tsx; AccountingAutomationPanels.tsx | Contrat frontend ciblé et TypeScript réussis | Corrigée et qualifiée | — |

### UI-05 — Recalcul des totaux

**Description originale**

Recalculer immédiatement les totaux et les écarts après l'ajout, la modification ou le retrait d'une ligne.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Totaux à recalculer après retrait | Totaux d’écriture dérivés de l’état des lignes | AccountingEntriesPanel.tsx | Contrat frontend ciblé et TypeScript réussis | Corrigée et qualifiée | — |

### UI-06 — Réinitialisation après succès

**Description originale**

Réinitialiser les formulaires après un enregistrement réussi.

Les anciennes informations saisies ne doivent pas rester inutilement dans les champs de création.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Saisie conservée après succès dans des formulaires | Remise à zéro ciblée après création du compte et du schéma | AccountingPage.tsx; AccountingAutomationPanels.tsx | TypeScript frontend réussi | Qualification restante | Autres mutations de formulaires non couvertes |

### UI-07 — Conservation après échec

**Description originale**

Conserver les informations saisies lorsqu'un enregistrement échoue afin d'éviter que l'utilisateur doive recommencer toute sa saisie.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Saisie perdue ou incertaine après échec | Création de schéma conserve la saisie en cas d’erreur | AccountingAutomationPanels.tsx | TypeScript frontend réussi | Qualification restante | Pas de preuve comportementale pour tous les formulaires |

### UI-08 — Notifications utilisateur

**Description originale**

Afficher des notifications explicites en français après les actions concernées :

- Création.
- Modification.
- Enregistrement.
- Activation.
- Désactivation.
- Échec d'une opération.

Ne pas afficher de notification de réussite si l'opération n'a pas réellement abouti.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Retours utilisateur hétérogènes | Notification de création et messages d’erreur ciblés maintenus | AccountingAutomationPanels.tsx; AccountingReferenceManagement.tsx | TypeScript frontend réussi | Qualification restante | Parcours de toutes les actions non qualifiés |

### JRN-01 — Unicité des intitulés

**Description originale**

Empêcher la création de plusieurs journaux portant le même intitulé dans le périmètre comptable concerné.

Assurer la protection au niveau backend, et pas uniquement dans le frontend.

Préserver les contrôles d'unicité du code déjà fonctionnels.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Intitulé de journal duplicable | Contrôle applicatif et index unique du nom normalisé par migration additive 170 | accounting.service.ts; 170_accounting_journal_unique_name.sql | Migration 170 fraîche, montée et rejeu MySQL 8.4 réussis | Corrigée et qualifiée | Blocage attendu si doublons historiques réels |

### JRN-02 — Historique des journaux

**Description originale**

Rendre accessible l'historique des créations et modifications des journaux.

Restituer les événements réellement enregistrés, notamment leurs dates et auteurs lorsque ces informations sont disponibles.

Ne pas inventer de données historiques.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Historique de journal absent ou limité | Historique d’audit exposé et consultable | accounting.service.ts; AccountingReferenceManagement.tsx | TypeScript et build backend réussis | Qualification restante | Requête d’historique non testée par scénario dédié |

### LIA-01 — Historique des liaisons

**Description originale**

Rendre accessible l'historique des liaisons entre les comptes de trésorerie et les comptes comptables.

L'historique doit permettre d'identifier, lorsque les informations sont disponibles :

- Les anciennes associations.
- Les nouvelles associations.
- Les dates d'effet.
- Les auteurs des modifications.

Préserver les liaisons existantes, les mouvements de trésorerie et les écritures déjà comptabilisées.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Historique de liaison peu lisible | Avant et après détaillés dans la modale d’historique | accounting.service.ts; AccountingReferenceManagement.tsx | TypeScript frontend et build backend réussis | Qualification restante | Historique historique réel non relu sur MySQL |

### SCH-01 — Unicité du code

**Description originale**

Contrôler l'unicité du code des schémas comptables.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Code de schéma non garanti unique | Code explicite et unicité contrôlée, migration 171 | accounting-integration.service.ts; 171_accounting_scheme_codes.sql | Recette schémas MySQL 8.4 réussie | Corrigée et qualifiée | — |

### SCH-02 — Unicité de l'intitulé

**Description originale**

Contrôler l'unicité de l'intitulé des schémas dans le périmètre pertinent.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Intitulé de schéma duplicable | Doublon de nom rejeté dans la portée applicable | accounting-integration.service.ts | Recette schémas MySQL 8.4 réussie | Corrigée et qualifiée | — |

### SCH-03 — Chevauchements incompatibles

**Description originale**

Empêcher les chevauchements incompatibles entre plusieurs schémas actifs couvrant un même événement.

Ne pas interdire des schémas distincts répondant légitimement à des conditions métier différentes.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Périodes de schémas incompatibles superposables | Chevauchement détecté avant enregistrement | accounting-integration.service.ts | Recette schémas MySQL 8.4 réussie | Corrigée et qualifiée | — |

### SCH-04 — Notification de désactivation

**Description originale**

Afficher une notification explicite après la désactivation réussie d'un schéma comptable.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Désactivation sans retour clair | Action de désactivation et notification prévues dans l’interface | AccountingAutomationPanels.tsx | TypeScript frontend réussi | Qualification restante | Interaction UI non testée automatiquement |

### SCH-05 — Notification de réactivation

**Description originale**

Afficher une notification explicite après la réactivation réussie d'un schéma comptable.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Réactivation sans retour clair | Action de réactivation et notification prévues dans l’interface | AccountingAutomationPanels.tsx | TypeScript frontend réussi | Qualification restante | Interaction UI non testée automatiquement |

### SCH-06 — Consultation détaillée

**Description originale**

Permettre la consultation détaillée d'un schéma comptable.

Présenter notamment :

- Le code.
- L'intitulé.
- L'événement déclencheur.
- Le journal.
- Les dates d'effet.
- Les lignes d'imputation.
- Les sources des montants.
- Les comptes associés.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Détail de schéma insuffisant | Détail, lignes et état accessibles via service et interface | accounting-integration.service.ts; AccountingAutomationPanels.tsx | Recette schémas MySQL 8.4 réussie | Corrigée et qualifiée | — |

### SCH-07 — Historique des schémas

**Description originale**

Rendre accessible l'historique des schémas comptables.

Assurer la traçabilité des créations, modifications, activations et désactivations effectivement enregistrées.

Préserver les fonctionnalités déjà validées : création, recherche, filtrage, pagination, désactivation, réactivation et persistance après actualisation.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Historique des modifications non consultable | Audit et historique des schémas exposés | accounting-integration.service.ts; AccountingAutomationPanels.tsx | Recette schémas MySQL 8.4 réussie | Corrigée et qualifiée | — |

### INT-01 — Recherche des nouveaux événements

**Description originale**

Identifier et corriger l'erreur interne du serveur constatée lors de l'utilisation du bouton « Rechercher les nouveaux événements ».

Garantir un comportement fiable lors de recherches successives.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Nouveaux événements non recherchés à la demande | Découverte réutilise le service existant et action de recherche | accounting-integration.service.ts; AccountingAutomationPanels.tsx | LOT4 MySQL: découverte puis zéro doublon | Corrigée et qualifiée | — |

### INT-02 — Échec d'intégration d'une facture client

**Description originale**

Identifier et corriger la cause de l'échec de comptabilisation de la facture :

FAC-LCABZV-2026-000010

Ne pas présumer de la cause technique.

Vérifier notamment les schémas comptables, les sources de montants, les remises, les montants nuls, les taxes, les exercices et les périodes comptables.

Ne pas coder de traitement particulier dépendant de cette référence de facture.

Corriger la cause générique du problème.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Facture client de référence en échec | Payload de facture échouée rafraîchi et remises prises en compte | accounting-integration.service.ts | LOT4 MySQL: variantes remises/TVA et écritures équilibrées | Qualification restante | Cas utilisateur exact et régularisation de son historique non reproduits |

### INT-03 — Variantes de facturation

**Description originale**

Vérifier le traitement comptable des factures :

- Avec TVA.
- Sans TVA.
- Avec remise.
- Sans remise.

Préserver les montants réels de facturation et l'équilibre des écritures.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Variantes de facturation à intégrer | Composants remises/TVA corrigés sans changer les montants source | accounting-integration.service.ts | LOT4 MySQL: remises et TVA testées | Corrigée et qualifiée | — |

### INT-04 — Régularisation après ouverture d'un exercice

**Description originale**

Vérifier et corriger, si nécessaire, le traitement des événements initialement bloqués par l'absence d'un exercice comptable ouvert.

Permettre leur régularisation lorsque les conditions comptables deviennent conformes.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Événement avant ouverture d’exercice à régulariser | Mécanisme existant de relance conservé et payload rafraîchi | accounting-integration.service.ts | Build backend réussi | Qualification restante | Scénario daté de réouverture non testé |

### INT-05 — Idempotence des intégrations

**Description originale**

Garantir qu'une relance d'événement ou une recherche répétée ne génère aucune écriture comptable en double.

Préserver les événements déjà intégrés et leurs écritures.

### Cas de référence de la recette utilisateur

- Prix initial du véhicule : 30 000 000 FCFA.
- Remise commerciale : 500 000 FCFA.
- TVA : 0 FCFA.
- Montant facturé : 29 500 000 FCFA.
- Premier encaissement : 9 500 000 FCFA.
- Deuxième encaissement : 500 000 FCFA.
- Total encaissé : 10 000 000 FCFA.
- Créance restante attendue : 19 500 000 FCFA.

Les encaissements ont correctement alimenté les écritures et le grand livre.

La facture client, en revanche, n'a pas été correctement intégrée.

Le comptable doit pouvoir retrouver la créance réelle après comptabilisation correcte de la facture et de ses règlements.

Reproduire ce scénario avec des données fictives dans un environnement technique isolé.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Risque de double intégration | Clé source et rejeu idempotent conservés | accounting-integration.service.ts | LOT4 MySQL: un seul événement et une seule écriture après rejeu | Corrigée et qualifiée | — |

### ECR-01 — Modification des brouillons

**Description originale**

Permettre la modification d'une écriture manuelle au brouillon par un utilisateur habilité.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Modification des brouillons demandée dans le bilan | Service existant inspecté; aucune nouvelle édition UI introduite | accounting-entry.service.ts | Analyse du code existant | En attente d’arbitrage | Approbation métier spécifique requise par annexe §19 |

### ECR-02 — Suppression ou abandon des brouillons

**Description originale**

Permettre la suppression ou l'abandon contrôlé d'un brouillon, sans affecter les écritures définitives ni compromettre la traçabilité nécessaire.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Abandon ou suppression des brouillons proposé | Aucun nouveau comportement de suppression introduit | accounting-entry.service.ts | Analyse du code existant | En attente d’arbitrage | Approbation métier spécifique requise par annexe §19 |

### ECR-03 — Numéro des écritures non numérotées

**Description originale**

Remplacer la mention « Brouillon » dans la colonne Numéro lorsqu'une écriture est validée mais ne possède pas encore de numéro comptable définitif.

Utiliser une indication appropriée, par exemple « Non numérotée ».

Ne pas confondre le statut d'une écriture et son numéro de pièce.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Numéro avant comptabilisation ambigu | Référence de brouillon et numéro définitif distingués | AccountingEntriesPanel.tsx; accounting-entry.service.ts | LOT3 MySQL: numérotation à la comptabilisation | Corrigée et qualifiée | — |

### ECR-04 — Format monétaire des pièces PDF

**Description originale**

Corriger le format monétaire des pièces comptables PDF.

Respecter les formats français et supprimer les caractères parasites.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Montants de pièce PDF peu lisibles | Pièce officielle et archive future formatées en FCFA | official-document.routes.ts; business-document.service.ts | Pièce réelle servie par HTTP et relue avec pdftotext: 1 000 FCFA | Corrigée et qualifiée | Pièces historiques archivées préservées |

### ECR-05 — Totaux des pièces PDF

**Description originale**

Afficher les totaux des débits et des crédits dans les pièces comptables PDF.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Totaux de pièce PDF à fiabiliser | Total des débits et des crédits calculé sur les lignes réelles | official-document.routes.ts; business-document.service.ts | Pièce réelle HTTP relue: 1 000 FCFA de chaque côté | Corrigée et qualifiée | — |

### ECR-06 — Écart comptable

**Description originale**

Afficher l'écart comptable dans les pièces PDF.

Les valeurs affichées doivent correspondre aux données réelles de l'écriture.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Écart comptable peu explicite | Écart calculé sur les débits et crédits de la pièce | AccountingEntriesPanel.tsx; official-document.routes.ts | Pièce réelle HTTP relue: écart 0 FCFA | Corrigée et qualifiée | — |

### ECR-07 — Informations de traçabilité

**Description originale**

Restituer correctement les informations disponibles concernant :

- La préparation de l'écriture.
- Sa validation.
- Sa comptabilisation.
- Sa génération automatique, lorsque applicable.

Ne pas inventer d'auteur ou d'événement historique.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Traçabilité de pièce incomplète | Auteurs et dates disponibles, statut et source automatique restitués sans invention | official-document.routes.ts; business-document.service.ts | Pièce réelle HTTP relue: trois auteurs, trois dates et clé source brute | Corrigée et qualifiée | Identifiants utilisateurs affichés si aucun nom n’est disponible |

### ECR-08 — Contrepassation des écritures automatiques

**Description originale**

Vérifier la cohérence de la contrepassation des écritures automatiques avec leurs opérations métier sources.

Préserver la distinction entre une correction comptable et une correction financière ou commerciale.

Ne pas générer artificiellement un encaissement, un décaissement ou une annulation métier.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Contrepassation automatique à préserver | Contrepassation existante conservée; tiers propagé dans la source | accounting-integration.service.ts | LOT3 et annulation de paiement MySQL avec tiers vérifiées | Corrigée et qualifiée | Autres sources automatiques non exercées |

### GLB-01 — Rattachement des clients

**Description originale**

Assurer le rattachement des écritures comptables automatiques aux clients concernés lorsque les opérations métier sources permettent de les identifier.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Écriture client sans tiers | Client rattaché aux lignes de classe 4 de facture | accounting-integration.service.ts | LOT4 MySQL: client et balance auxiliaire vérifiés | Corrigée et qualifiée | — |

### GLB-02 — Rattachement des fournisseurs

**Description originale**

Assurer le rattachement des écritures comptables automatiques aux fournisseurs concernés lorsque les opérations métier sources permettent de les identifier.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Écriture fournisseur sans tiers | Fournisseur rattaché aux lignes de classe 4 | accounting-integration.service.ts | Build backend réussi | Qualification restante | Scénario fournisseur MySQL dédié non exécuté |

### GLB-03 — Tiers dans les écritures manuelles

**Description originale**

Permettre la sélection d'un tiers lors de la création d'une écriture manuelle concernant un compte de tiers.

Adapter la sélection au type de compte concerné.

Réutiliser les référentiels clients et fournisseurs existants.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Écriture manuelle sans sélection de tiers | Sélection du tiers et vérification de son agence ajoutées | accounting-entry.service.ts; AccountingEntriesPanel.tsx | LOT3 MySQL: tiers manuel et reprise vérifiés | Corrigée et qualifiée | — |

### GLB-04 — Tiers et contrepassations

**Description originale**

Conserver le rattachement au tiers lors de la contrepassation d'une écriture comptable.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Tiers perdu à la contrepassation | Tiers propagé à l’écriture de contrepassation | accounting-entry.service.ts; accounting-integration.service.ts | LOT3 et annulation de paiement MySQL avec tiers vérifiées | Corrigée et qualifiée | Autres sources automatiques non exercées |

### GLB-05 — Alimentation de la balance auxiliaire

**Description originale**

Garantir l'alimentation correcte de la balance auxiliaire à partir des écritures comptables.

Permettre l'identification des créances et dettes individuelles derrière les comptes collectifs.

Les soldes auxiliaires doivent être cohérents avec les écritures correspondantes.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Balance auxiliaire incomplète | Lignes de tiers agrégées sur comptes de classe 4 | accounting-advanced.service.ts; accounting-integration.service.ts | LOT4 MySQL: solde auxiliaire 60 801 000 sur trois factures | Corrigée et qualifiée | — |

### GLB-06 — Régularisation historique

**Description originale**

Régulariser de manière sécurisée et traçable les rattachements historiques lorsque le tiers peut être identifié avec certitude.

Ne pas attribuer arbitrairement un client ou un fournisseur à une écriture.

Ne pas modifier les montants, les numéros ou les imputations historiques.

Ne pas intervenir directement sur les données réelles ou de production pendant cette mission.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Écritures historiques sans tiers | Aucune réécriture historique effectuée | accounting-advanced.service.ts | Compteur des écritures sans tiers exposé | Non validée | Régularisation historique exige source fiable et sauvegarde isolée |

### GLB-07 — Caractères parasites dans les PDF

**Description originale**

Corriger les caractères parasites constatés dans les montants des PDF comptables.

Exemple constaté :

9 /500 /000,00

Présentation attendue :

9 500 000 FCFA

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Caractères parasites dans le PDF | Rendu des montants et libellés amélioré | accounting-document.ts | PDF généré; pdftotext relu sans parasite constaté | Corrigée et qualifiée | Vérification limitée à l’artefact généré |

### GLB-08 — Libellés PDF

**Description originale**

Afficher intégralement les libellés comptables dans les PDF.

Adapter la mise en page pour éviter les troncatures injustifiées.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Libellés tronqués dans le PDF | Largeurs et retour à la ligne améliorés | accounting-document.ts | Libellé long de l’artefact PDF relu intégralement | Corrigée et qualifiée | Vérification limitée à l’artefact généré |

### GLB-09 — Typage numérique Excel

**Description originale**

Enregistrer les montants comptables dans les fichiers Excel sous forme de véritables valeurs numériques.

Ils doivent pouvoir être utilisés pour les sommes, calculs et analyses.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Montants Excel en texte | Colonnes numériques et formats FCFA appliqués | financial-workbook.ts | XLSX généré et relu: 9 500 000 et -10 000 000 numériques | Corrigée et qualifiée | — |

### GLB-10 — Montants négatifs dans les CSV

**Description originale**

Corriger les apostrophes ajoutées devant les véritables valeurs numériques négatives.

Exemple incorrect :

'-10000000.00

Exemple attendu :

-10000000.00

Conserver les protections contre les injections de formules pour les champs textuels concernés.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Négatifs CSV erronés | Signe négatif préservé et injection de formule neutralisée | report.csv.ts; recette-accounting-export-artifacts.mjs | CSV réel relu avec -10000000 | Corrigée et qualifiée | — |

### GLB-11 — Exports des auxiliaires

**Description originale**

Ajouter les possibilités d'export PDF, Excel et CSV dans la vue Auxiliaires.

Réutiliser les mécanismes d'export existants.

Respecter les filtres, la période et le périmètre sélectionnés.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Export auxiliaire manquant | CSV, XLSX et PDF accessibles via route comptable montée avec RBAC | app.ts; accounting-advanced.routes.ts | Trois réponses HTTP réussies; CSV et XLSX relus; texte PDF relu | Corrigée et qualifiée | Filtres de période et agence utilisés; combinaisons avancées non exhaustives |

### GLB-12 — Exports des journaux

**Description originale**

Ajouter les possibilités d'export PDF, Excel et CSV dans la vue Journaux de la section Grand livre & balances.

Réutiliser les mécanismes existants.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Export journal manquant | CSV, XLSX et PDF accessibles via route comptable montée avec RBAC | app.ts; accounting-advanced.routes.ts | Trois réponses HTTP réussies; CSV et XLSX relus; texte PDF relu | Corrigée et qualifiée | Filtres avancés non exhaustivement combinés |

### CCL-01 — Historique des contrôles

**Description originale**

Corriger l'absence d'historique après l'exécution des contrôles comptables.

Anomalie confirmée :

- L'utilisateur clique sur « Exécuter les contrôles ».
- Une notification « Contrôles exécutés » apparaît.
- Le tableau historique reste vide.
- Une actualisation complète de la page ne résout pas le problème.

Chaque exécution réussie doit produire un résultat persistant, y compris lorsqu'aucune anomalie n'est détectée.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Contrôles non historisés | Chaque exécution et son résultat conservés | accounting-advanced.service.ts | Recette contrôles MySQL 8.4 réussie | Corrigée et qualifiée | — |

### CCL-02 — Consultation détaillée des contrôles

**Description originale**

Permettre la consultation détaillée des résultats d'une exécution.

Présenter notamment :

- La date et l'heure.
- Le périmètre.
- Le résultat.
- Le nombre d'anomalies.
- Le détail des anomalies détectées.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Détail de contrôle inaccessible | Résultat détaillé exposé et filtré par agence | accounting-advanced.service.ts; AccountingAdvancedPanels.tsx | Recette contrôles MySQL 8.4 et cloisonnement réussis | Corrigée et qualifiée | — |

### CCL-03 — Détection des anomalies comptables

**Description originale**

Vérifier la capacité des contrôles existants à détecter les anomalies comptables pertinentes :

- Écritures déséquilibrées.
- Événements non intégrés.
- Anomalies de numérotation.
- Rattachements manquants aux tiers.
- Incohérences de périodes.
- Incohérences de contrepassations.

Corriger les mécanismes existants lorsque leur défaillance est démontrée.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Anomalies comptables insuffisamment détectées | Événements non intégrés ajoutés aux anomalies | accounting-advanced.service.ts | Recette contrôles MySQL 8.4 réussie sur cet écart | Qualification restante | Autres familles d’anomalies non couvertes par ce test |

### CCL-04 — Tableau des périodes comptables

**Description originale**

Présenter les périodes comptables sous forme de tableau structuré.

Colonnes attendues :

- Exercice.
- Période.
- Date de début.
- Date de fin.
- État.
- Actions.

Conserver les actions Préparer et Clôturer.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Périodes difficiles à consulter | Tableau de périodes ajouté | AccountingAdvancedPanels.tsx | TypeScript frontend réussi | Qualification restante | Interactions et pagination non testées automatiquement |

### CCL-05 — Filtre par exercice

**Description originale**

Ajouter un filtre par exercice comptable dans la liste des périodes.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Filtre par exercice absent | Filtre par exercice ajouté | AccountingAdvancedPanels.tsx | TypeScript frontend réussi | Qualification restante | Interaction non testée automatiquement |

### CCL-06 — Filtre par état

**Description originale**

Ajouter un filtre par état de période.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Filtre par état absent | Filtre par état ajouté | AccountingAdvancedPanels.tsx | TypeScript frontend réussi | Qualification restante | Interaction non testée automatiquement |

### CCL-07 — Exercice courant

**Description originale**

Présenter prioritairement l'exercice courant.

Éviter de présenter par défaut les périodes d'exercices futurs lorsque l'utilisateur travaille sur l'exercice courant.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Exercice courant peu visible | Sélection de l’exercice courant ajoutée | AccountingAdvancedPanels.tsx | TypeScript frontend réussi | Qualification restante | Comportement aux dates limites non testé |

### CCL-08 — Protection des clôtures

**Description originale**

Vérifier les protections contre les clôtures prématurées ou non conformes.

La présence d'un bouton Clôturer sur une période future ne prouve pas à elle seule une défaillance backend.

Identifier le comportement réel avant toute correction.

Ne pas contourner les protections comptables existantes.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Clôture future possible | Garde sur période future avant clôture définitive | accounting-advanced.service.ts | Recette clôtures MySQL 8.4 réussie | Corrigée et qualifiée | — |

### CCL-09 — Cohérence du report à nouveau

**Description originale**

Vérifier la cohérence chronologique des exercices source et destination lors de la préparation du report à nouveau.

Préserver les protections relatives aux journaux d'ouverture, aux contreparties et à l'affectation du résultat.

Ne pas activer de comptabilisation définitive du report à nouveau sur la base de règles comptables non validées.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Report à nouveau à préserver | Protections existantes conservées sans modification métier | accounting-advanced.service.ts | Build backend réussi | Qualification restante | Scénario de report à nouveau non rejoué |

### ETE-01 — États financiers préparatoires

**Description originale**

Examiner de manière ciblée les mécanismes existants de configuration et de génération des états financiers préparatoires.

Identifier précisément :

- Les fonctionnalités implémentées.
- Les fonctionnalités partiellement développées.
- Les fonctionnalités absentes.
- Les paramètres et références réglementaires nécessaires.

Ne pas inventer une nomenclature SYSCOHADA ou des règles de construction des états financiers.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Besoin d’états SYSCOHADA préparatoires | Analyse du périmètre; aucun état réglementaire inventé | AccountingAdvancedPanels.tsx; annexe §19 | Analyse ciblée effectuée | Analysée selon périmètre | Décision du comptable sur normes et présentation |

### ETE-02 — Profils d'échange comptable

**Description originale**

Examiner de manière ciblée les mécanismes existants de configuration des profils d'échange et d'export comptable.

Identifier les fonctionnalités disponibles et les éléments nécessaires pour une future exploitation.

Ne pas développer un adaptateur Sage sur la base d'hypothèses concernant le produit, sa version ou son format d'importation.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Besoin de profils d’échange comptable | Analyse du périmètre; aucun adaptateur Sage supposé | accounting-advanced.routes.ts; annexe §19 | Analyse ciblée effectuée | Analysée selon périmètre | Format et système cible à arbitrer |

### ACQ-01 — Préservation de la remontée RH

**Description originale**

Conserver la remontée automatique des acquisitions administratives depuis la RH.

Ne pas recréer ce mécanisme.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Remontée RH à préserver | Acquisitions valorisées reprises par jointure sans changer le flux RH | accounting-acquisition.service.ts; InternalStockValuation.tsx | Recette acquisitions MySQL 8.4 réussie | Corrigée et qualifiée | — |

### ACQ-02 — Qualification comptable

**Description originale**

Permettre au comptable de qualifier une acquisition :

- Charge.
- Stock.
- Immobilisation.

La qualification doit résulter d'une décision comptable explicite.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Traitement comptable non qualifié | Décision charge, stock ou immobilisation persistée et auditée | 172_accounting_acquisition_qualification.sql; accounting-acquisition.service.ts | Recette acquisitions MySQL 8.4 réussie | Corrigée et qualifiée | — |

### ACQ-03 — Association à une écriture interne

**Description originale**

Permettre l'association d'une acquisition à une véritable écriture comptable existante dans l'ERP.

Présenter les informations permettant au comptable d'identifier l'écriture correspondante.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Lien à une écriture interne absent | Lien unique à une écriture manuelle d’agence et garde de doublon | accounting-acquisition.service.ts | Recette acquisitions MySQL 8.4 réussie | Corrigée et qualifiée | — |

### ACQ-04 — Référence comptable externe

**Description originale**

Conserver la possibilité d'associer une référence comptable externe.

Cette possibilité doit notamment permettre le traitement des acquisitions déjà comptabilisées dans un autre système.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Référence externe historiquement possible | Champ RH conservé; liaison interne refuse la coexistence | accounting-acquisition.service.ts | Recette acquisitions MySQL 8.4: conflit refusé | Conforme sans modification | Référence externe historique non altérée |

### ACQ-05 — Préparation des écritures

**Description originale**

Faciliter la préparation d'une écriture comptable à partir des informations d'une acquisition.

Réutiliser le moteur de création et de validation des écritures existant.

Ne pas générer automatiquement une écriture définitive.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Préparation des écritures à faciliter | Préremplissage contextuel, choix des comptes et association manuelle | AcquisitionAccountingActions.tsx; AccountingEntriesPanel.tsx | TypeScript frontend et recette d’association MySQL réussis | Qualification restante | Chemin UI complet non testé automatiquement |

### ACQ-06 — Traçabilité comptable

**Description originale**

Assurer la traçabilité entre :

- L'acquisition.
- Le matériel.
- Sa valorisation.
- Ses justificatifs.
- Son traitement comptable.
- Ses écritures associées.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Traçabilité de décision insuffisante | Audit création et liaison, liens source conservés | accounting-acquisition.service.ts | Recette acquisitions MySQL 8.4 réussie | Corrigée et qualifiée | — |

### ACQ-07 — Prévention des doubles comptabilisations

**Description originale**

Empêcher la double comptabilisation d'une même acquisition.

Préserver les acquisitions historiques déjà traitées.

Une association à une écriture existante ne doit pas générer une nouvelle écriture.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Risque de comptabilisation double | Liaison unique, conflit référence externe et source automatique refusés | accounting-acquisition.service.ts | Recette acquisitions MySQL 8.4 réussie | Qualification restante | Montant de l’écriture associée laissé à la vérification comptable |

### IMM-01 — Qualification en immobilisation

**Description originale**

Permettre au comptable de qualifier explicitement une acquisition en immobilisation.

Ne pas transformer automatiquement toutes les acquisitions RH en immobilisations.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Qualification en immobilisation absente | Traitement FIXED_ASSET requis avant création | accounting-acquisition.service.ts | Recette acquisitions MySQL 8.4 réussie | Corrigée et qualifiée | — |

### IMM-02 — Identification des immobilisations

**Description originale**

Permettre l'identification individuelle des immobilisations ou leur regroupement lorsque leur traitement comptable le permet.

Préserver le rattachement aux matériels et acquisitions d'origine.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Inventaire des immobilisations absent | Code unique par agence et rattachement à l’acquisition | 172_accounting_acquisition_qualification.sql; accounting-acquisition.service.ts | Recette acquisitions MySQL 8.4 réussie | Corrigée et qualifiée | — |

### IMM-03 — Valeur d'acquisition et base amortissable

**Description originale**

Conserver la valeur d'acquisition et la base amortissable de l'immobilisation.

Ne pas modifier arbitrairement la valorisation provenant de la RH.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Valeurs patrimoniales à encadrer | Quantité, valeur et base contrôlées contre acquisition RH | accounting-acquisition.service.ts | Recette acquisitions MySQL 8.4 réussie | Corrigée et qualifiée | — |

### IMM-04 — Date de mise en service

**Description originale**

Permettre au comptable de renseigner la date de mise en service.

Cette date doit être distinguée de la date d'acquisition lorsque cela est nécessaire.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Date de mise en service à enregistrer | Date civile validée et persistée | accounting-acquisition.service.ts | Recette acquisitions MySQL 8.4 réussie | Corrigée et qualifiée | — |

### IMM-05 — Comptes comptables

**Description originale**

Permettre la sélection des comptes comptables appropriés :

- Compte d'immobilisation.
- Compte d'amortissement.
- Compte de dotation aux amortissements.

Réutiliser le plan comptable existant.

Ne pas imposer de numéros de comptes codés en dur.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Comptes d’actif et d’amortissement à renseigner | Champs de comptes proposés, actifs et imputables exigés | accounting-acquisition.service.ts; AcquisitionAccountingActions.tsx | Recette acquisitions MySQL et TypeScript frontend réussis | Qualification restante | Politique des comptes laissée au comptable |

### IMM-06 — Consultation et traçabilité

**Description originale**

Assurer la consultation et la traçabilité des informations comptables de l'immobilisation.

Préserver les liens avec les acquisitions, les matériels et les écritures comptables.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Traçabilité et consultation des actifs absentes | Liste liée à acquisition, comptes et décision; audit conservé | accounting-acquisition.service.ts | Recette acquisitions MySQL 8.4 réussie | Corrigée et qualifiée | — |

### AMO-01 — Durée d'amortissement

**Description originale**

Permettre au comptable de configurer la durée d'amortissement d'une immobilisation.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Durée d’amortissement à renseigner | Durée facultative en mois validée et persistée | accounting-acquisition.service.ts; 172_accounting_acquisition_qualification.sql | Recette acquisitions MySQL 8.4 réussie | Qualification restante | Valeur métier à confirmer par le comptable |

### AMO-02 — Méthode d'amortissement

**Description originale**

Permettre la configuration de la méthode d'amortissement selon les règles comptables validées.

Ne pas inventer de méthode ou de règle réglementaire non approuvée.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Méthode à renseigner | Champ stocké; LINEAR seul accepté comme valeur de configuration | accounting-acquisition.service.ts | Recette acquisitions MySQL 8.4 réussie | Qualification restante | Méthode applicable non arbitrée; aucun calcul exécuté |

### AMO-03 — Périodicité

**Description originale**

Permettre la configuration de la périodicité des amortissements.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Périodicité à renseigner | Champ mensuel, trimestriel ou annuel stocké | accounting-acquisition.service.ts | Recette acquisitions MySQL 8.4 réussie | Qualification restante | Périodicité applicable non arbitrée |

### AMO-04 — Valeur résiduelle

**Description originale**

Prendre en compte la valeur résiduelle lorsqu'elle est applicable.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Valeur résiduelle à renseigner | Montant stocké et contrôlé avec la base amortissable | accounting-acquisition.service.ts | Recette acquisitions MySQL 8.4 réussie | Qualification restante | Valeur comptable à confirmer |

### AMO-05 — Échéancier prévisionnel

**Description originale**

Générer un échéancier prévisionnel d'amortissement à partir des paramètres définis par le comptable.

Garantir la cohérence des montants et des arrondis sur l'ensemble de la durée.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Échéancier prévisionnel demandé | Aucun échéancier généré sans paramètres de politique | annexe §19 | Limite métier identifiée | En attente d’arbitrage | Règle de départ, prorata, durée et arrondis à décider |

### AMO-06 — Préparation des écritures périodiques

**Description originale**

Faciliter la préparation des écritures périodiques à partir de l'échéancier.

Réutiliser le moteur comptable existant.

Le comptable doit conserver la maîtrise de la préparation, de la validation et de la comptabilisation.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Écritures périodiques demandées | Aucune écriture générée sans politique validée | annexe §19 | Limite métier identifiée | En attente d’arbitrage | Comptes, périodes et procédure de validation à décider |

### AMO-07 — Association des échéances aux écritures

**Description originale**

Associer chaque échéance effectivement comptabilisée à son écriture comptable.

Distinguer une échéance prévisionnelle d'une échéance réellement comptabilisée.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Association échéance-écriture demandée | Association différée avec l’échéancier | annexe §19 | Limite métier identifiée | En attente d’arbitrage | Modèle d’échéance à valider |

### AMO-08 — Prévention des doublons

**Description originale**

Empêcher la double comptabilisation d'une même échéance d'amortissement.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Doublons d’amortissement à prévenir | Aucun moteur d’amortissement activé | annexe §19 | Limite métier identifiée | En attente d’arbitrage | Idempotence à qualifier après arbitrage de la politique |

### AMO-09 — Amortissements cumulés

**Description originale**

Calculer les amortissements cumulés.

Distinguer les montants prévisionnels des montants effectivement comptabilisés.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Amortissements cumulés demandés | Calcul différé faute d’échéances validées | annexe §19 | Limite métier identifiée | En attente d’arbitrage | Politique de calcul et régularisations à décider |

### AMO-10 — Valeur nette comptable

**Description originale**

Calculer la valeur nette comptable de l'immobilisation à partir des données comptables pertinentes.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Valeur nette comptable demandée | Calcul différé faute d’amortissements validés | annexe §19 | Limite métier identifiée | En attente d’arbitrage | Valeurs de départ et ajustements à décider |

### AMO-11 — Historique des amortissements

**Description originale**

Conserver l'historique des traitements et des écritures d'amortissement.

Assurer une traçabilité cohérente avec le moteur comptable existant.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Historique d’amortissements demandé | Historique différé avec le moteur d’échéances | annexe §19 | Limite métier identifiée | En attente d’arbitrage | Événements et corrections à décider |

### ERG-01 — Plan comptable

**Description originale**

Créer deux sous-onglets :

### Plan des comptes

Sous-onglet affiché par défaut.

Regrouper les composants existants :

- Recherche.
- Filtre par classe comptable.
- Export CSV.
- Export Excel.
- Import CSV.
- Création d'une subdivision.
- Tableau des comptes.
- Pagination.

### Gestion des comptes comptables

Déplacer le tableau de gestion existant, avec ses actions Historique et Modifier ainsi que sa pagination.

Ne recréer aucune fonctionnalité existante.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Plan et gestion des comptes confondus | Deux sous-onglets dédiés; état du formulaire conservé | AccountingPage.tsx; AccountingSubtabs.tsx | Contrat 11 sous-onglets et comportement React réussis | Corrigée et qualifiée | Recette visuelle réservée au responsable |

### ERG-02 — Journaux comptables

**Description originale**

Créer deux sous-onglets :

### Journaux comptables

Regrouper :

- Le formulaire de création.
- La liste des journaux.
- Les actions existantes.
- Les documents PDF.
- La pagination.

### Gestion des journaux

Déplacer le tableau de gestion existant, ses actions de modification et les fonctionnalités d'historisation prévues dans le présent bilan.

Franciser les types de journaux affichés sous forme de codes techniques.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Journaux et gestion confondus | Deux sous-onglets; types affichés en français | AccountingPage.tsx; AccountingSubtabs.tsx | Contrat et comportement React réussis | Corrigée et qualifiée | Recette visuelle réservée au responsable |

### ERG-03 — Liaisons comptables

**Description originale**

Créer deux sous-onglets :

### Liaisons comptables

Regrouper :

- Le formulaire Nouvelle liaison.
- La sélection des comptes.
- La date de prise d'effet.
- Le tableau des liaisons.
- La pagination.

### Gestion des liaisons

Déplacer le bloc existant « Gestion des liaisons Trésorerie ↔ Comptabilité ».

Conserver la recherche, les actions, l'historique prévu et la pagination.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Liaisons et gestion confondues | Deux sous-onglets; historique et pagination maintenus | AccountingPage.tsx; AccountingSubtabs.tsx | Contrat et comportement React réussis | Corrigée et qualifiée | Recette visuelle réservée au responsable |

### ERG-04 — Contrôles & clôtures

**Description originale**

Créer cinq sous-onglets :

### Contrôles comptables

- Exécuter les contrôles.
- Historique des contrôles.
- Consultation des résultats.

### Clôtures de périodes

- Tableau des périodes.
- Filtres.
- Actions Préparer et Clôturer.
- Pagination.

### Journal des clôtures

- Tableau historique des clôtures.
- Informations et actions existantes.

### Clôture annuelle et report à nouveau

- Liste des exercices.
- Actions de préparation.
- Avertissements et protections existants.

### Préparer le report à nouveau

- Exercice source.
- Exercice destination.
- Formulaire de préparation.
- Validations existantes.

Le sous-onglet Contrôles comptables doit être affiché par défaut.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Contrôles et clôtures entremêlés | Cinq sous-onglets; contrôles affichés par défaut | AccountingAdvancedPanels.tsx; AccountingSubtabs.tsx | Contrat et comportement React réussis | Corrigée et qualifiée | Recette visuelle réservée au responsable |

## C. Réorganisation ergonomique

| Référence | Résultat technique | Preuve | Limite |
|---|---|---|---|
| ERG-01 | « Plan des comptes » et « Gestion des comptes comptables » sont deux sous-onglets distincts. | Contrat des onze sous-onglets; test de comportement React. | Présentation visuelle à apprécier par le responsable. |
| ERG-02 | « Journaux comptables » et « Gestion des journaux » sont distincts; les types techniques sont traduits. | Même contrat et test de comportement; TypeScript. | Présentation visuelle à apprécier par le responsable. |
| ERG-03 | « Liaisons comptables » et « Gestion des liaisons » sont distincts; la gestion conserve son historique et sa pagination. | Même contrat et test de comportement. | Présentation visuelle à apprécier par le responsable. |
| ERG-04 | Cinq sous-onglets séparent contrôles, périodes, journal des clôtures, clôture annuelle et préparation du report; les contrôles sont ouverts par défaut. | Même contrat et test de comportement. | Présentation visuelle à apprécier par le responsable. |

`AccountingSubtabs.tsx` conserve les panneaux montés pendant la navigation. Le test de comportement vérifie qu’un seul panneau est affiché et que la saisie est préservée. Les permissions existantes des sections et leurs actions sont maintenues. Aucune recette fonctionnelle ou visuelle manuelle n’a été effectuée dans cette reprise.

## D. Résultats de qualification technique

### Reprise ciblée et vérifications statiques

- À la reprise, `git status --short` a montré les changements de mission et les changements préexistants des autres chantiers. Aucun fichier en cours de remplacement ni erreur de diff n’a été constaté. Les corrections déjà qualifiées n’ont pas été recommencées. `git diff --check` : réussi.
- Les derniers champs sans libellé permanent repérés dans les formulaires comptables principaux ont été corrigés. `frontend: npm run lint` (TypeScript `--noEmit`) : réussi après ces modifications. `frontend: npm run build -- --outDir /tmp/lca-accounting-final-build-v2` : réussi, 2 575 modules transformés.
- Build backend : réussi après le raccordement des routeurs comptables et la correction de la pièce PDF officielle. Le test MySQL d’annulation enrichi utilise des identifiants source uniques.
- Tests frontend ciblés réussis précédemment : `accounting-subtabs-lca-01.behavior.test.tsx`, `accounting-subtabs-lca-01.contract.test.ts`, `accounting-navigation-lca-01.test.ts`, `accounting-treasury-global-corrections.test.ts`. Les attentes de contrat des tests historiques ont été alignées sur la navigation et les exports explicitement demandés; leur exécution finale a réussi. Aucun test déjà valide n’a été relancé par principe pendant la reprise.

### MySQL 8.4.11 et Node.js 22

- Instance isolée `lca-accounting-qual-20261207`, étiquetée `environment=isolated` et `purpose=correctif-recette-comptabilite-generale-lca-01`. Réseau Docker `bridge`, base `lca_accounting_fresh_172`; aucune ressource existante du projet n’a été arrêtée ni supprimée. Le conteneur a été inspecté avant sa réutilisation.
- Migrations additives 170, 171 et 172 : installation fraîche, montée séquentielle, rejeu et démarrage complet de l’ERP vérifiés dans la phase précédente. Le point de santé HTTP de l’ERP a répondu correctement. Aucun checksum, journal de migration ou état partiel n’a été contourné.
- Tests MySQL dédiés exécutés en mode conditionnel, avec **zéro test ignoré dans leurs exécutions qualifiantes** : `lot3-accounting-mysql.integration.test.ts` (numérotation, écriture manuelle, tiers et contrepassation), `lot4-accounting-automation-mysql.integration.test.ts` (découverte, idempotence, remises/TVA, tiers client et balance auxiliaire), `recette-accounting-schemes-mysql.integration.test.ts`, `recette-accounting-controls-mysql.integration.test.ts`, `recette-accounting-closures-mysql.integration.test.ts`, `recette-accounting-acquisitions-mysql.integration.test.ts` et `recette-accounting-exports-http-mysql.integration.test.ts`. Tous ont réussi dans leur exécution qualifiante; l’export HTTP a été ajouté lors de la reprise.
- `recette-accounting-exports-http-mysql.integration.test.ts` : réussi sous Node.js 22 avec MySQL isolé. Le premier essai a révélé une vraie absence de montage des routeurs comptables (`404`), corrigée dans `app.ts`. Les six exports auxiliaire/journaux en CSV, XLSX et PDF, un refus sans authentification et une pièce PDF réelle ont ensuite répondu correctement. Les ajustements intermédiaires du test ont porté sur l’attente du serveur et le séparateur CSV français.
- `billing-payment-cancellation-accounting-mysql.integration.test.ts` : réussi sous Node.js 22 dans la présente reprise. La neutralisation avant comptabilisation, la contrepassation après comptabilisation et la conservation du type, de l’identifiant et du nom du tiers ont été vérifiées. Une première exécution enrichie a échoué sur une collision de clé source statique **dans la donnée de test**, sans erreur produit démontrée. Le test utilise maintenant des identifiants uniques; le rejeu final a réussi : 1 test réussi, 0 échec, 0 ignoré. Les conteneurs éphémères créés pour les tests sont laissés en place, conformément à l’interdiction de nettoyage.
- La montée depuis une **copie de production historique représentative**, la reprise après interruption réelle de migration et les vérifications de permissions SQL sur un historique complet n’ont pas été exécutées. La qualification MySQL ne doit donc pas être étendue à ces cas.

### Documents et exports

- `financial-workbook.test.ts` et `accounting-document-lca.test.ts` : réussis après adaptation de leurs attentes aux noms et formats français demandés.
- Le script `recette-accounting-export-artifacts.mjs` a généré puis relu un véritable PDF, un CSV et un XLSX dans `/tmp/lca-accounting-exports-20261207`. Le classeur relu conserve une cellule `Date`, les montants numériques 9 500 000 et -10 000 000 et un format FCFA. Le CSV relu conserve le négatif et neutralise une formule. Le texte extrait du PDF contient le long libellé complet et le montant `9 500 000 FCFA`.
- Ces preuves portent sur les générateurs et un jeu synthétique. Les exports auxiliaires et journaux ont aussi été servis par HTTP en CSV, XLSX et PDF sous RBAC; les fichiers et le texte des deux PDF ont été relus. Une pièce comptable réelle a été servie et relue : 1 000 FCFA au débit et au crédit, écart 0 FCFA, auteurs, dates et clé source non altérée. Les documents historiques signés ou archivés n’ont pas été réécrits ni relus.

### Tests non exécutés ou non assimilables à une preuve

- La suite standard contient des tests MySQL conditionnels ignorés lorsque leurs variables `RUN_*_MYSQL` sont absentes. Les huit fichiers comptables conditionnels inventoriés ci-dessus ont été exécutés en mode dédié; leur état « skipped » éventuel dans une suite standard n’est pas utilisé comme preuve.
- Aucune campagne globale des intégrations conditionnelles non comptables (HTTP, WebSocket/WSS, TLS, autres modules) n’a été menée. Le présent rapport **ne prétend pas** à une qualification globale de l’ERP au sens des règles permanentes du projet.
- Aucune recette manuelle fonctionnelle ou visuelle, aucun test de production et aucun test d’un flux comptable SYSCOHADA ou Sage n’ont été effectués.

## E. Intégrité, sécurité et préservation

- Les migrations de cette mission sont additives et portent des numéros uniques 170 à 172. Le runner, son bootstrap, sa numérotation et ses journaux n’ont pas été modifiés. Les migrations historiques sont restées intactes.
- Les données et écritures historiques n’ont pas été réinitialisées, recalculées ni réécrites. Le manque de tiers sur des écritures historiques est signalé dans la balance auxiliaire plutôt que comblé par déduction.
- La qualification des acquisitions vérifie l’agence active, exige le scope `AGENCY` pour les mutations et refuse la liaison à une autre agence, à une écriture automatique ou à une référence externe déjà associée. Les tests MySQL couvrent le cloisonnement des contrôles et les conflits de liaison. La confidentialité salariale et les habilitations dynamiques existantes n’ont pas été modifiées dans ce chantier.
- L’identifiant technique XAF demeure dans les échanges et les enregistrements; l’affichage comptable utilise FCFA. Les types numériques Excel et les signes négatifs CSV ont été vérifiés par relecture de fichiers réels.
- Aucun commit, push, déploiement, arrêt ou redémarrage de ressource Docker préexistante, ni suppression de ressource Docker n’a été effectué. Un processus de test créé pendant cette reprise a été interrompu après son échec; son conteneur est conservé. Aucun environnement de production n’a été utilisé.

## F. Réserves et arbitrages

### Anomalies techniques et qualifications restantes

La matrice recense **31 exigences avec qualification restante** et **une exigence non validée** (GLB-06). Les principaux points sont : couverture transversale de tous les modules ERP pour TRV-01 à TRV-06; exhaustivité et comportement de tous les formulaires pour UI-01, UI-03 et UI-06 à UI-08; scénarios MySQL fournisseur, facture utilisateur exacte, régularisation après ouverture d’exercice et report à nouveau; historique représentatif des migrations. Une preuve locale de compilation ou un artefact synthétique n’est pas présentée comme une validation de bout en bout.

GLB-06 ne peut pas être résolue par affectation automatique d’un tiers aux écritures historiques sans source fiable. Une sauvegarde et une restauration en instance isolée seraient nécessaires avant toute correction historique. Aucune action sur une base persistante n’a été tentée.

### Arbitrages métier et comptables ouverts

- **ECR-01 et ECR-02** : l’annexe §19 précise que l’approbation d’une nouvelle modification ou suppression de brouillon n’a pas été donnée. Le comportement déjà présent a été inspecté; aucune nouvelle action UI n’a été introduite.
- **AMO-05 à AMO-11** : l’orientation immobilisations/amortissements est approuvée, mais les règles de date de départ, prorata, méthode, périodicité, arrondis, comptes d’imputation, traitement des écarts et corrections historiques restent à définir par le comptable LCA. Les paramètres AMO-01 à AMO-04 sont stockés sans génération d’échéancier ni écriture. Aucun résultat théorique de l’exemple de l’annexe n’a été transformé en règle de production.
- **ETE-01 et ETE-02** : analyses ciblées terminées dans leur limite; présentation réglementaire SYSCOHADA et profil Sage nécessitent leurs spécifications, sans développement supposé.

### Recette réservée au responsable du projet

L’appréciation des parcours et de la présentation des quatre réorganisations ERG-01 à ERG-04, des formulaires, des notifications, des documents PDF et des exports relève de la recette utilisateur. Codex ne l’a pas exécutée.

## Verdict final

**COMPTABILITÉ GÉNÉRALE LCA — QUALIFICATION TECHNIQUE PARTIELLE AVEC RÉSERVES.** Les 88 références sont conservées et tracées. Les corrections qualifiées dans la matrice peuvent être examinées, mais le périmètre consolidé ne peut pas être déclaré intégralement validé ni prêt pour une recette utilisateur sans lever les qualifications techniques restantes et les arbitrages comptables indiqués ci-dessus.
