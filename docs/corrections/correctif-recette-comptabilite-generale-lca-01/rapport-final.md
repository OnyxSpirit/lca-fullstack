# Rapport final — CORRECTIF-RECETTE-COMPTABILITE-GENERALE-LCA-01

**État final de la qualification technique : partielle sur les formats transversaux.** Le périmètre définitif comprend 84 exigences initiales et 4 exigences ergonomiques, soit 88 références distinctes. Les 41 exigences précédemment ouvertes ont été traitées; leurs descriptions, restrictions et décisions métier restent dans la matrice.

## A. Synthèse générale

| Indicateur | Nombre |
|---|---:|
| Exigences initiales confirmées | 84 |
| Références initiales effectivement énumérées | 84 |
| Références ergonomiques | 4 |
| Références distinctes présentes dans la matrice | 88 |
| Conformes sans modification | 1 |
| Corrigées et techniquement qualifiées | 79 |
| Analysées selon le périmètre | 2 |
| En attente d’arbitrage | 0 |
| Qualification restante | 6 |
| Exigences précédemment ouvertes prises en charge | 41/41 |
| Développements autorisés incomplets identifiés hors formats transversaux | 0 |
| Corrections techniques évitables restantes | Non établi : six qualifications transversales ouvertes |
| Régressions introduites dans les tests exécutés | 0 |
| Anomalies critiques ouvertes démontrées | 0 |
| Exigences ignorées | 0 |

## B. Matrice individuelle des exigences

Les descriptions ci-dessous sont reprises sans reformulation substantielle de l’annexe de mission.
### TRV-01 — Dates simples

**Description originale**

Uniformiser l'affichage des dates simples au format français JJ/MM/AAAA dans l'ensemble de l'ERP.

Éliminer les affichages techniques AAAA-MM-JJ et les formats américains MM/JJ/AAAA dans les interfaces utilisateur.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Dates ISO visibles dans plusieurs écrans | Formats français étendus aux vues client, facturation, RH, atelier, véhicules et tableau de bord; utilitaire commun conservé | utils.ts; CustomerDetailPage.tsx; InvoiceDetailPage.tsx; VehicleDetailPage.tsx; DashboardPage.tsx; autres vues ciblées | Recherche statique ciblée; TypeScript et build frontend Node 22 | Qualification restante | Autres rendus ERP hors échantillon non qualifiés exhaustivement |

### TRV-02 — Dates et heures

**Description originale**

Uniformiser les dates et heures au format français sur 24 heures.

Exemple : 07/12/2026 à 10:32.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Dates/heures techniques dans les historiques | Historiques et décisions ciblés en date et heure françaises 24 h | utils.ts; AccountingReferenceManagement.tsx; WarrantyCard.tsx; CrmPage.tsx | TypeScript et build frontend Node 22; historique MySQL | Qualification restante | Couverture de tous les horodatages ERP non démontrée |

### TRV-03 — Champs de saisie des dates

**Description originale**

Franciser les champs de saisie des dates, les calendriers et les sélecteurs de périodes.

Garantir la cohérence entre les dates saisies, affichées, enregistrées et transmises aux API.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Dates de formulaires sans intitulé explicite | Dates comptables libellées; valeurs ISO réservées aux champs et API; langue de page française | AccountingPage.tsx; AccountingEntriesPanel.tsx; AccountingAdvancedPanels.tsx; index.html | Test comportemental du formulaire fiscal Node 22; TypeScript | Qualification restante | Localisation des calendriers natifs dépend du navigateur; autres saisies ERP non qualifiées exhaustivement |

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
| Formats d’export hétérogènes | Dates des exports comptables PDF, CSV, XLSX et types Excel conservés; aucun historique réécrit | financial-workbook.ts; accounting-document.ts; recette-accounting-export-artifacts.mjs | PDF, CSV et XLSX comptables générés puis relus; HTTP exports | Qualification restante | Tous les générateurs et impressions ERP ne sont pas qualifiés |

### TRV-05 — Affichage monétaire

**Description originale**

Uniformiser l'affichage des montants en FCFA dans l'ensemble de l'ERP, à la place de XAF dans les interfaces destinées aux utilisateurs.

Conserver XAF comme code monétaire technique dans la base de données et les échanges qui le nécessitent.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Code XAF exposé dans plusieurs vues | FCFA dans les montants et libellés ciblés; code XAF conservé dans les données et clés | utils.ts; TreasuryPage.tsx; AccountingPage.tsx; BonusesAdministration.tsx; NewVehicleModal.tsx | Intl fr-CG; TypeScript et build frontend Node 22; XLSX relu | Qualification restante | Inventaire de toutes les vues monétaires ERP non démontré |

### TRV-06 — Formatage des montants

**Description originale**

Respecter les séparateurs français des milliers et des décimales.

Supprimer les caractères parasites et les formats monétaires incohérents.

Ne modifier ni les montants enregistrés ni les calculs financiers.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Séparateurs et montants incohérents dans des exports | Séparateurs français et valeurs Excel numériques préservés dans les vues et exports ciblés | utils.ts; financial-workbook.ts; accounting-document.ts; BudgetExpenseDisbursement.tsx | PDF, CSV, XLSX générés et relus; TypeScript frontend | Qualification restante | Couverture de tous les documents et montants ERP non exhaustive |

### UI-01 — Libellés permanents

**Description originale**

Ajouter des libellés permanents à tous les champs qui en sont dépourvus dans les formulaires de la Comptabilité générale.

Un placeholder ne doit pas constituer le seul moyen d'identifier un champ.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Champs comptables identifiés seulement par placeholder | Libellés permanents ajoutés aux formulaires comptables, filtres et motifs de réouverture | AccountingPage.tsx; AccountingEntriesPanel.tsx; AccountingAutomationPanels.tsx; AccountingAdvancedPanels.tsx; AcquisitionAccountingActions.tsx | Inspection ciblée des champs; TypeScript et build frontend Node 22 | Corrigée et qualifiée | Recette visuelle réservée au responsable |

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
| Dates de début, fin, effet ou comptables ambiguës | Dates de début, fin, effet, échéance et comptabilisation identifiées explicitement | AccountingPage.tsx; AccountingEntriesPanel.tsx; AccountingReferenceManagement.tsx | Test comportemental fiscal Node 22; TypeScript frontend | Corrigée et qualifiée | Calendrier natif dépend du navigateur |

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
| Saisie conservée après succès dans des formulaires | Formulaires de création contrôlés et remis à zéro seulement après réussite; édition et amortissement traités | AccountingPage.tsx; AccountingEntriesPanel.tsx; AcquisitionAccountingActions.tsx | Test comportemental fiscal succès Node 22; TypeScript et build | Corrigée et qualifiée | Recette utilisateur réservée au responsable |

### UI-07 — Conservation après échec

**Description originale**

Conserver les informations saisies lorsqu'un enregistrement échoue afin d'éviter que l'utilisateur doive recommencer toute sa saisie.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Saisie perdue ou incertaine après échec | Saisie conservée lors d’un échec de mutation; formulaire d’écriture et créations comptables restent ouverts | AccountingPage.tsx; AccountingEntriesPanel.tsx; AccountingAutomationPanels.tsx | Test comportemental fiscal échec Node 22; tests MySQL brouillon | Corrigée et qualifiée | Recette utilisateur réservée au responsable |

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
| Retours utilisateur hétérogènes | Notifications françaises liées au résultat réel des mutations | AccountingPage.tsx; AccountingAutomationPanels.tsx; accountingHooks.ts | Tests comportementaux fiscal et schémas Node 22, succès et échec | Corrigée et qualifiée | Recette utilisateur réservée au responsable |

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
| Historique de journal absent ou limité | Historique de création et modification avec dates, auteurs et valeurs restituées | accounting.service.ts; AccountingReferenceManagement.tsx | recette-accounting-reference-history-mysql.integration.test.ts réussi Node 22/MySQL 8.4 | Corrigée et qualifiée | Événements antérieurs à l’audit disponible non fabriqués |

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
| Historique de liaison peu lisible | Ancienne et nouvelle liaison restituées avec date d’effet et auteur; agence et concession contrôlées | accounting.service.ts; AccountingReferenceManagement.tsx | recette-accounting-reference-history-mysql.integration.test.ts réussi; cloisonnement vérifié | Corrigée et qualifiée | Aucun historique antérieur aux audits existants inventé |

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
| Désactivation sans retour clair | Notification de désactivation conservée et vérifiée selon réponse réelle | AccountingAutomationPanels.tsx; accountingIntegrationHooks.ts | accounting-scheme-notifications.behavior.test.tsx réussi Node 22 | Corrigée et qualifiée | — |

### SCH-05 — Notification de réactivation

**Description originale**

Afficher une notification explicite après la réactivation réussie d'un schéma comptable.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Réactivation sans retour clair | Notification de réactivation conservée et vérifiée selon réponse réelle | AccountingAutomationPanels.tsx; accountingIntegrationHooks.ts | accounting-scheme-notifications.behavior.test.tsx réussi Node 22 | Corrigée et qualifiée | — |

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
| Facture client de référence en échec | Facture fictive 30 M moins 0,5 M, règlements 9,5 M et 0,5 M, créance 19,5 M; relance idempotente | accounting-integration.service.ts; recette-accounting-integration-reference-mysql.integration.test.ts | MySQL 8.4/Node 22 : facture, événements, écritures, grand livre, balances et solde vérifiés | Corrigée et qualifiée | Aucune facture réelle ni historique de production modifié |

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
| Événement avant ouverture d’exercice à régulariser | Événement initialement bloqué puis intégré après ouverture exercice et période | accounting-integration.service.ts; recette-accounting-integration-reference-mysql.integration.test.ts | MySQL 8.4/Node 22 : échec initial, ouverture, relance et absence de doublon | Corrigée et qualifiée | — |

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
| Modification des brouillons demandée dans le bilan | Édition transactionnelle du brouillon manuel avec version et validations comptables existantes | accounting-entry.service.ts; accounting-entry.routes.ts; AccountingEntriesPanel.tsx | recette-accounting-draft-mysql.integration.test.ts réussi Node 22/MySQL 8.4 | Corrigée et qualifiée | Écritures validées, comptabilisées et automatiques protégées |

### ECR-02 — Suppression ou abandon des brouillons

**Description originale**

Permettre la suppression ou l'abandon contrôlé d'un brouillon, sans affecter les écritures définitives ni compromettre la traçabilité nécessaire.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Abandon ou suppression des brouillons proposé | Abandon logique du brouillon manuel, audit, motif, version et conservation des lignes | accounting-entry.service.ts; accounting-entry.routes.ts; AccountingEntriesPanel.tsx | recette-accounting-draft-mysql.integration.test.ts réussi Node 22/MySQL 8.4 | Corrigée et qualifiée | Écritures définitives et automatiques protégées |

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
| Écriture fournisseur sans tiers | Tiers fournisseur issu de la facture source sur les lignes concernées; dette auxiliaire conservée | accounting-integration.service.ts; recette-accounting-supplier-integration-mysql.integration.test.ts | MySQL 8.4/Node 22 : tiers, balance auxiliaire, agence et contrepassation | Corrigée et qualifiée | — |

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
| Écritures historiques sans tiers | Prévisualisation des tiers certains, refus des sources ambiguës; application unitaire auditée et idempotente | accounting-third-party-backfill.service.ts; accounting-advanced.routes.ts; AccountingAnalysisPanel.tsx | MySQL 8.4/Node 22 : sources client et fournisseur, agence, audit, répétition et montants historiques | Corrigée et qualifiée | Aucune régularisation des données réelles exécutée; tiers incertains restent signalés |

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
| Anomalies comptables insuffisamment détectées | Six familles d’anomalies couvertes par les contrôles existants | accounting-advanced.service.ts; recette-accounting-controls-families-mysql.integration.test.ts | MySQL 8.4/Node 22 : déséquilibre, événement, numéro, tiers, période, contrepassation | Corrigée et qualifiée | — |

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
| Périodes difficiles à consulter | Tableau des périodes et pagination standard opérationnels | AccountingAdvancedPanels.tsx; accountingFiscalSelection.ts | accounting-periods.behavior.test.tsx réussi Node 22 : 10 et 20 lignes | Corrigée et qualifiée | — |

### CCL-05 — Filtre par exercice

**Description originale**

Ajouter un filtre par exercice comptable dans la liste des périodes.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Filtre par exercice absent | Filtre par exercice comptable appliqué au tableau | AccountingAdvancedPanels.tsx; accountingFiscalSelection.ts | accounting-periods.behavior.test.tsx réussi Node 22 | Corrigée et qualifiée | — |

### CCL-06 — Filtre par état

**Description originale**

Ajouter un filtre par état de période.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Filtre par état absent | Filtre par état appliqué au tableau | AccountingAdvancedPanels.tsx | accounting-periods.behavior.test.tsx réussi Node 22 | Corrigée et qualifiée | — |

### CCL-07 — Exercice courant

**Description originale**

Présenter prioritairement l'exercice courant.

Éviter de présenter par défaut les périodes d'exercices futurs lorsque l'utilisateur travaille sur l'exercice courant.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Exercice courant peu visible | Exercice courant prioritaire, limites inclusives et absence de correspondance gérées | accountingFiscalSelection.ts; AccountingAdvancedPanels.tsx | accounting-periods.behavior.test.tsx réussi Node 22 : dates limites | Corrigée et qualifiée | — |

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
| Report à nouveau à préserver | Préparation du report à nouveau contrôlée chronologiquement, sans comptabilisation automatique | accounting-advanced.service.ts; recette-accounting-controls-families-mysql.integration.test.ts | MySQL 8.4/Node 22 : exercice source/destination, protections et relance bloquée | Corrigée et qualifiée | Journal d’ouverture et affectation du résultat restent à définir par le comptable |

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
| Préparation des écritures à faciliter | Préremplissage depuis acquisition RH, comptes sélectionnables et association interne vérifiée | AcquisitionAccountingActions.tsx; AccountingEntriesPanel.tsx; accounting-acquisition.service.ts | recette-accounting-acquisitions-mysql.integration.test.ts réussi Node 22/MySQL 8.4 | Corrigée et qualifiée | Choix comptable des montants conservé |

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
| Risque de comptabilisation double | Liaison multiple rejetée, références externes et écritures automatiques protégées; écart affiché | accounting-acquisition.service.ts; AcquisitionAccountingActions.tsx | recette-accounting-acquisitions-mysql.integration.test.ts réussi; concurrence et liaison unique vérifiées | Corrigée et qualifiée | Écart de montant soumis à appréciation comptable sans réécriture |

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
| Comptes d’actif et d’amortissement à renseigner | Comptes actifs et imputables, classes 2/2/6 vérifiées au backend et recherche ciblée au frontend | accounting-acquisition.service.ts; accounting-depreciation.service.ts; AcquisitionAccountingActions.tsx | MySQL 8.4 acquisitions/amortissement; TypeScript frontend | Corrigée et qualifiée | Numéros de compte choisis par le comptable |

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
| Durée d’amortissement à renseigner | Durée en mois validée, persistée et utilisée dans le nombre d’échéances | accounting-acquisition.service.ts; accounting-depreciation.service.ts | 36 mois/36 échéances et périodicités testés; MySQL 8.4 | Corrigée et qualifiée | Durée de chaque actif fournie par le comptable |

### AMO-02 — Méthode d'amortissement

**Description originale**

Permettre la configuration de la méthode d'amortissement selon les règles comptables validées.

Ne pas inventer de méthode ou de règle réglementaire non approuvée.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Méthode à renseigner | Méthode linéaire seule activée et réellement calculée | accounting-depreciation.service.ts | recette-accounting-depreciation-plan.test.ts et test MySQL réussis | Corrigée et qualifiée | Autres méthodes hors périmètre |

### AMO-03 — Périodicité

**Description originale**

Permettre la configuration de la périodicité des amortissements.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Périodicité à renseigner | Mensuelle, trimestrielle et annuelle validées; durée compatible exigée | accounting-depreciation.service.ts | Tests de planification et MySQL 8.4 réussis | Corrigée et qualifiée | Périodicité de chaque actif fournie par le comptable |

### AMO-04 — Valeur résiduelle

**Description originale**

Prendre en compte la valeur résiduelle lorsqu'elle est applicable.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Valeur résiduelle à renseigner | Valeur résiduelle non négative prise dans la base et la VNC prévisionnelle | accounting-depreciation.service.ts; 173_accounting_depreciation_schedule.sql | Tests de calcul et contraintes MySQL 8.4 réussis | Corrigée et qualifiée | Valeur de chaque actif fournie par le comptable |

### AMO-05 — Échéancier prévisionnel

**Description originale**

Générer un échéancier prévisionnel d'amortissement à partir des paramètres définis par le comptable.

Garantir la cohérence des montants et des arrondis sur l'ensemble de la durée.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Échéancier prévisionnel demandé | Échéancier explicite, daté, arrondi au centime et total égal à la base; convention de départ choisie | accounting-depreciation.service.ts; 173_accounting_depreciation_schedule.sql; AcquisitionAccountingActions.tsx | 36×600 000 FCFA, mensualités, total, VNC et fréquence testés | Corrigée et qualifiée | Convention de première période à sélectionner par le comptable |

### AMO-06 — Préparation des écritures périodiques

**Description originale**

Faciliter la préparation des écritures périodiques à partir de l'échéancier.

Réutiliser le moteur comptable existant.

Le comptable doit conserver la maîtrise de la préparation, de la validation et de la comptabilisation.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Écritures périodiques demandées | Brouillon périodique débit dotation/crédit amortissement via le moteur existant, période ouverte | accounting-depreciation.service.ts; accounting-acquisition.routes.ts | MySQL 8.4/Node 22 : préparation, validation, comptabilisation et période | Corrigée et qualifiée | Aucune comptabilisation automatique |

### AMO-07 — Association des échéances aux écritures

**Description originale**

Associer chaque échéance effectivement comptabilisée à son écriture comptable.

Distinguer une échéance prévisionnelle d'une échéance réellement comptabilisée.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Association échéance-écriture demandée | Échéance reliée à une écriture unique, états prévision, préparation, comptabilisation, contrepassation | accounting-depreciation.service.ts; 173_accounting_depreciation_schedule.sql; AcquisitionAccountingActions.tsx | MySQL 8.4/Node 22 : consultation des états et lien | Corrigée et qualifiée | — |

### AMO-08 — Prévention des doublons

**Description originale**

Empêcher la double comptabilisation d'une même échéance d'amortissement.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Doublons d’amortissement à prévenir | Verrouillage transactionnel et unicité empêchent deux écritures actives; contrepassation traçable | accounting-depreciation.service.ts; 173_accounting_depreciation_schedule.sql | MySQL 8.4/Node 22 : deux préparations concurrentes, un seul brouillon, rejeu | Corrigée et qualifiée | — |

### AMO-09 — Amortissements cumulés

**Description originale**

Calculer les amortissements cumulés.

Distinguer les montants prévisionnels des montants effectivement comptabilisés.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Amortissements cumulés demandés | Cumul prévu et cumul comptabilisé distincts; brouillon exclu et contrepassation neutralisée | accounting-depreciation.service.ts | MySQL 8.4/Node 22 : cumul après post et après contrepassation | Corrigée et qualifiée | — |

### AMO-10 — Valeur nette comptable

**Description originale**

Calculer la valeur nette comptable de l'immobilisation à partir des données comptables pertinentes.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Valeur nette comptable demandée | VNC réelle calculée sur les écritures comptabilisées; prévision séparée | accounting-depreciation.service.ts; AcquisitionAccountingActions.tsx | MySQL 8.4/Node 22 : 583 333,33 puis 600 000 FCFA après contrepassation | Corrigée et qualifiée | Autres ajustements comptables non spécifiés hors calcul automatique |

### AMO-11 — Historique des amortissements

**Description originale**

Conserver l'historique des traitements et des écritures d'amortissement.

Assurer une traçabilité cohérente avec le moteur comptable existant.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Historique d’amortissements demandé | Paramètres figés par échéancier, historique d’audit et liens écriture/échéance | accounting-depreciation.service.ts; 173_accounting_depreciation_schedule.sql | MySQL 8.4/Node 22 : audit génération/préparation, écriture et contrepassation | Corrigée et qualifiée | Aucune écriture définitive historique réécrite |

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

## D. Résultats de qualification technique finale

### Reprise ciblée

La reprise a commencé par `git status --short`, `git diff --check` et une recherche de marqueurs de conflit ou de modification inachevée dans les fichiers concernés. Le dernier point d’avancement était l’intégration des corrections des 41 exigences ouvertes, avant la vérification finale du branchement de la régularisation historique, des formats transversaux et des builds. L’interruption n’avait laissé aucun conflit ni diff invalide. Un branchement UI manquant vers la prévisualisation des tiers historiques et des champs fiscaux non contrôlés empêchant la remise à zéro ont été corrigés de manière ciblée. Les 47 références antérieurement traitées n’ont pas été réimplémentées. `git diff --check` est propre.

### Développements et tests ciblés

- **Brouillons ECR-01/02** : édition d’un brouillon manuel avec contrôle de version, abandon logique audité et protection des écritures définitives; test MySQL dédié réussi sous Node 22. Aucune validation obligatoire à quatre yeux ajoutée.
- **Régularisation GLB-06** : prévisualisation des candidats certains et bloqués, application explicite entrée par entrée, relecture sous verrou, audit et idempotence. Le test MySQL dédié a réussi pour une source client et une source fournisseur, un refus inter-agences, un tiers erroné et le rejeu. Aucune donnée réelle ou de production n’a été régularisée.
- **Amortissements AMO-01 à AMO-11** : migration additive 173, échéancier linéaire à convention de première période explicite, périodicités mensuelle/trimestrielle/annuelle, arrondis au centime, brouillon de dotation, lien unique à l’échéance, cumul réel et VNC selon les écritures comptabilisées, contrepassation et audit. Les tests de calcul et MySQL ont réussi, dont le cas fictif de deux ordinateurs à 300 000 FCFA, 36 mensualités et 600 000 FCFA au total. Deux préparations concurrentes ont produit un seul brouillon. Aucun mouvement de trésorerie d’amortissement n’a été constaté.
- **INT-02/04, GLB-02, JRN-02, LIA-01, CCL-03/09, ACQ-05/07 et IMM-05** : les tests MySQL dédiés ont réussi sous Node 22 avec zéro test ignoré dans ces exécutions. Ils couvrent la facture de 29 500 000 FCFA, les deux règlements totalisant 10 000 000 FCFA, la créance de 19 500 000 FCFA, la relance après ouverture d’exercice, la dette fournisseur et sa balance auxiliaire, les audits des référentiels, les six familles d’anomalies, la préparation non définitive du report à nouveau et les protections des acquisitions.
- **CCL-04 à CCL-07, SCH-04/05 et UI-06 à UI-08** : les tests de composants ont réussi sous Node 22. Ils vérifient les dates limites de l’exercice courant, filtres, pagination 10/20, notifications de schéma en réussite/échec et conservation des champs fiscaux après échec puis remise à zéro et notification après succès. Les formulaires comptables concernés ont été vérifiés statiquement; TypeScript et build frontend réussis.
- Les tests comptables précédemment validés et non touchés restent fondés sur leurs preuves consignées dans cette matrice : écritures et contrepassations, automatisation, schémas, contrôles, clôtures, acquisitions, exports HTTP et annulation de règlement. Ils n’ont pas été relancés sans dépendance directe.

### MySQL 8.4, migration et démarrage

L’instance `lca-accounting-qual-20261207` a été réinspectée avant usage : image `mysql:8.4`, état `running`, réseau `bridge` (`172.17.0.6`), labels `environment=isolated` et `purpose=correctif-recette-comptabilite-generale-lca-01`. Les bases utilisées sont fictives et dédiées à la mission. La migration 173 a été vérifiée sur une installation fraîche jusqu’au niveau 173, lors d’une montée depuis le niveau 172 et au rejeu sans divergence. La simulation d’interruption après le premier DDL, avant inscription au journal, a vérifié les états `RUNNING` puis `RECOVERED`/`APPLIED` et les postconditions réelles. Le runner, le bootstrap, les checksums et les journaux existants n’ont pas été modifiés. Le serveur ERP complet a démarré sur la base fraîche 173 sous Node 22 et `/api/health` a répondu `HTTP 200` avec `status=ok`.

Complément de qualification du 07/12/2026 — `CORRECTIF-DEMARRAGE-MIGRATIONS-LCA-01` : la base locale historique `concession_erp` a été sauvegardée puis réellement restaurée dans une base MySQL 8.4 isolée. Son doublon de journaux a été régularisé selon l’arbitrage explicite du responsable, sans fusion ni suppression. Le bootstrap officiel a appliqué 170 à 173, puis a été rejoué; les volumes, agrégats financiers et relations contrôlés ont été conservés. Une seconde copie a validé la reprise de 170 après interruption entre DDL et journal. La réserve de montée sur une copie historique **pour l’environnement local concerné** est levée; aucune qualification d’une autre base de production n’est déduite. Les preuves détaillées figurent dans `docs/corrections/correctif-demarrage-migrations-lca-01/rapport-final.md`.

### Builds, documents et formats

- `frontend: npm run lint` et `npm run build` sous Node 22 : réussis; le build a transformé 2 576 modules. Les deux premières tentatives locales ont échoué sur des répertoires d’artefacts préexistants non accessibles; la tentative en conteneur en lecture seule a échoué car Vite devait écrire son cache temporaire. Le build final a réussi dans un conteneur isolé avec sortie `/tmp`; ces échecs d’environnement ne sont pas assimilés à une régression du code.
- `backend-node: npm run lint` et `npm run build` sous Node 22 : réussis. `git diff --check` : réussi.
- Les preuves antérieures d’exports comptables sont conservées : véritables PDF, CSV et XLSX générés puis relus, montants Excel numériques, cellule date Excel typée, signe négatif CSV et protection contre les formules, texte PDF complet, six exports auxiliaire/journaux servis par HTTP avec RBAC. Aucun document historique signé, cacheté, archivé ou doté d’une empreinte n’a été réécrit.
- Les formats de date et les libellés FCFA ont été étendus aux vues client, facturation, RH, atelier, trésorerie et véhicules repérées par la recherche ciblée. Les valeurs ISO des API, le code technique XAF, les clés de liste et les calculs n’ont pas été altérés.

### Tests non exécutés ou limites de preuve

La suite standard comporte des intégrations MySQL conditionnelles ignorées sans leurs variables de mode; seules les exécutions dédiées avec `RUN_ACCOUNTING_RECETTE_MYSQL=1`, réussies et sans test ignoré, servent de preuve. Aucune campagne globale de l’ERP et de ses intégrations conditionnelles non comptables HTTP, WebSocket/WSS ou TLS n’a été menée; ce rapport ne prétend pas à une qualification globale de l’ERP. Aucun test de production, aucune recette fonctionnelle ou visuelle manuelle et aucun flux réglementaire SYSCOHADA ou connecteur Sage non spécifié n’ont été exécutés.

## E. Intégrité, sécurité et préservation

Les mutations comptables utilisent les permissions RBAC et le périmètre d’agence actifs, sans contrôle sur un nom de rôle ni scope supplémentaire. Les liaisons de trésorerie et les intégrations ont été resserrées sur la concession de l’agence active. Les écritures comptabilisées, les dates et montants historiques, les signatures et les documents archivés sont préservés. Les échéanciers figent leurs paramètres et n’ouvrent aucune comptabilisation automatique définitive. Les tiers historiques incertains restent signalés.

Aucun commit, push, déploiement, nettoyage Docker, suppression de ressource ou réinitialisation de base persistante n’a été effectué. Les nouveaux conteneurs de qualification sont conservés conformément aux règles du projet.

## F. Réserves et arbitrages

### Qualification technique restante

Les six références TRV-01 à TRV-06 restent en **qualification partielle**. Les recherches et corrections ciblées, les builds et les artefacts comptables relus démontrent les zones citées dans la matrice; ils ne prouvent pas tous les rendus, saisies, impressions et générateurs documentaires de l’ensemble de l’ERP. Des affichages ou exports hors échantillon peuvent encore exiger une correction. La réserve de migration historique locale a été levée par le correctif de démarrage cité ci-dessus. Le résultat global ne peut toujours pas être déclaré sans réserve au sens de l’objectif transversal demandé.

### Paramètres comptables à renseigner

La durée, la périodicité, les trois comptes, la base et la valeur résiduelle de chaque immobilisation, ainsi que la convention explicite de première période, relèvent du comptable habilité. Le système fonctionne lorsque ces valeurs sont fournies. Aucune politique de prorata, d’affectation du résultat ou de clôture définitive n’a été imposée. ETE-01 et ETE-02 restent les analyses déjà terminées selon leur périmètre; aucun nouveau modèle SYSCOHADA ni connecteur Sage n’a été inventé.

### Recette réservée au responsable du projet

La recette fonctionnelle et visuelle des parcours, formulaires, sous-onglets ERG-01 à ERG-04, documents et exports reste à effectuer par le responsable du projet. Elle n’a pas été réalisée par Codex.

## Verdict final

**COMPTABILITÉ GÉNÉRALE LCA — DÉVELOPPEMENTS COMPTABLES FINALISÉS — QUALIFICATION TECHNIQUE PARTIELLE AVEC SIX RÉSERVES TRANSVERSALES.** Les 88 références sont conservées, les 41 précédemment ouvertes sont prises en charge et 79 sont corrigées et techniquement qualifiées. La migration historique de la base locale est qualifiée; la qualification globale sans réserve et la déclaration « prête pour recette utilisateur » restent ouvertes sur TRV-01 à TRV-06.
