# Rapport final — correctif rapprochement bancaire LCA-03

## Verdict

**DÉVELOPPEMENT TERMINÉ — PRÊT POUR RECETTE UTILISATEUR.**

Les 24 exigences de développement sont traitées. La recette fonctionnelle et visuelle appartient au responsable du projet. Selon le dernier cadrage, l'exécution exhaustive des 30 scénarios T01–T30 ne conditionne plus la clôture ; seules les vérifications ciblées effectivement réalisées sont citées ici.

## Causes et corrections

Le tableau initial masquait la date de valeur et le solde et réunissait débit et crédit en un montant signé. La prévisualisation conservait des valeurs non modifiables et créait auparavant un brouillon persistant dès l'analyse. L'action d'annulation apparaissait aussi pour un relevé refusé, que l'API rejette ; un refus pouvait n'apparaître que dans une notification. Les allocations groupées actives n'étaient pas contrôlées lors de l'annulation.

Le tableau et l'aperçu affichent désormais les deux dates, la référence, le libellé, le débit, le crédit, le solde et l'état. Le montant signé reste le stockage financier canonique. L'analyse et l'inspection des colonnes ne créent rien en base ; la confirmation explicite crée et valide le relevé, puis archive le document. Les corrections de lignes, de candidats OCR et de colonnes sont appliquées à la confirmation. Les octets du document source sont conservés.

L'annulation est proposée seulement pour DRAFT et VALIDATED. Le serveur refuse les autres statuts, les rapprochements simples actifs et les allocations groupées actives. Le motif et le résultat sont enregistrés ; l'erreur éventuelle reste visible dans la fenêtre. Une empreinte annulée ou refusée peut être réimportée, tandis que l'unicité active protège les doublons et les confirmations concurrentes.

Un dictionnaire commun reconnaît les intitulés français et anglais et normalise variantes et abréviations sans approximation susceptible d'inverser débit et crédit. Les deux dates restent distinctes ; une date de valeur seule n'invente pas de date d'opération. Les montants séparés, signés et DR/CR sont normalisés. L'ordre ambigu des dates demande un choix explicite ou un profil. Les colonnes facultatives restent absentes lorsqu'elles manquent. Les correspondances automatiques, manuelles et issues de profils validés sont réutilisées ; « Ignorer cette colonne » reste effectif jusqu'à la confirmation sans changer le profil. Le contrôle des soldes emploie les centimes et l'ordre chronologique déterminable. Les anomalies de lecture restent distinctes des écarts de rapprochement.

## Résultat individuel des exigences

| Exigence | Résultat et preuve principale |
|---|---|
| RB-COR-01 | Terminé : tableau normalisé ; test comportemental frontend. |
| RB-COR-02 | Terminé : débit et crédit dérivés du montant signé ; CSV, PDF et export contrôlés. |
| RB-COR-03 | Terminé : solde bancaire extrait, conservé et affiché, ou absent explicitement ; PDF/MySQL. |
| RB-COR-04 | Terminé : deux dates distinctes ; date de valeur seule validée sur MySQL. |
| RB-COR-05 | Terminé : source, OCR, aperçu, base, CSV et PDF comparés sur fixtures réelles. |
| RB-COR-06 | Terminé : prévisualisation normalisée et paginée ; test frontend. |
| RB-COR-07 | Terminé : lignes, candidats et colonnes corrigeables ; frontend et API/MySQL. |
| RB-COR-08 | Terminé : aperçu sans écriture, puis confirmation explicite ; comptages MySQL. |
| RB-COR-09 | Terminé : motif, résultat API, erreur visible et fermeture après succès ; MySQL. |
| RB-COR-10 | Terminé : action limitée aux statuts autorisés et garde serveur. |
| RB-COR-11 | Terminé : réimportation après annulation ou refus ; MySQL. |
| RB-COR-12 | Terminé : doublon actif bloqué ; deux confirmations concurrentes donnent 201/409. |
| RB-COR-13 | Terminé : détail, lignes, source, motif et historique selon RBAC ; MySQL. |
| RB-COR-14 | Terminé : allocation active bloquante, libération explicite et mouvement intact ; MySQL. |
| RB-COR-15 | Terminé : dictionnaire central français/anglais ; tests ciblés. |
| RB-COR-16 | Terminé : variantes typographiques et correction OCR sûre ; tests ciblés. |
| RB-COR-17 | Terminé : dates variées, valeur seule et ambiguïté signalée ; tests/MySQL. |
| RB-COR-18 | Terminé : séparé, signé, DR/CR, milliers et parenthèses ; tests ciblés. |
| RB-COR-19 | Terminé : référence, solde, devise et date de valeur facultatifs ; tests ciblés. |
| RB-COR-20 | Terminé : ordre inversé, positions OCR et en-têtes répétés ; tests ciblés. |
| RB-COR-21 | Terminé : correspondance ou exclusion explicite dans l'aperçu ; API/MySQL. |
| RB-COR-22 | Terminé : profil validé réutilisé sur des en-têtes non standard ; MySQL. |
| RB-COR-23 | Terminé : soldes contrôlés et incohérence bloquante ; tests/MySQL. |
| RB-COR-24 | Terminé : lecture OCR et écart bancaire ont des circuits distincts ; tests ciblés. |

## Vérifications et valeurs obtenues

L'environnement isolé Node.js 22 et MySQL 8.4 a été retrouvé actif après interruption. Les conteneurs OCR de test sont sortis normalement. Aucune ressource existante n'a été arrêtée, supprimée ou recréée ; aucun processus de migration interrompu n'a été constaté.

- Migration 160 : bootstrap frais sans avertissement, montée depuis 159 sur base isolée, 22 lignes bancaires antérieures conservées, nullabilité et contrainte vérifiées, rejeu propre. Le vérificateur officiel a accepté les 127 migrations.
- OCR réel : fixture fictive PDF de deux pages avec couche texte, puis conversion en PDF constitué uniquement d'images. `pdftotext` confirme l'absence de couche texte dans ce dernier. Les deux ont traversé l'extracteur réel, l'API, MySQL et la GED. Le PDF officiel restitue l'archive GED intacte.
- Pour chaque PDF, attentes et résultats concordent : crédits **1 250,50** et **300,00**, débit **50,00** ; montants signés **+1 250,50 / −50,00 / +300,00** ; soldes **6 250,50 / 6 200,50 / 6 500,50** ; références TRX111/TRX222/TRX333 et dates de valeur 02/10, 03/10 et 04/10/2026.
- Suite bancaire ciblée Node 22 : **33 réussis, 0 échec, 0 ignoré**. Intégration API/MySQL réussie, y compris une colonne reconnue puis explicitement ignorée. Test comportemental frontend : **3 réussis**. Test OCR réel API/MySQL : réussi.
- TypeScript backend/frontend, builds backend/frontend vers `/tmp` et `git diff --check` : réussis. Le dossier standard `frontend/dist` n'a pas été modifié faute de droits ; le build temporaire a réussi.

Le fichier utilisateur `Releve_bancaire_test_OCR.pdf` était inaccessible dans le dépôt et les pièces jointes disponibles ; la fixture image seule équivalente prévue par la mission a été utilisée. Il n'est pas affirmé que les 30 scénarios aient été exécutés comme 30 tests indépendants. Aucune recette au navigateur n'a été effectuée.

## Migration et périmètre

La migration additive `160_bank_value_date_only.sql` rend `operation_date` facultative et impose au moins une date réelle entre date d'opération et date de valeur. Elle ne modifie aucune valeur historique. Le runner, le bootstrap, les journaux et les migrations antérieures sont inchangés ; la convention est documentée dans `backend-node/database/migrations/README.md`.

Les modifications portent sur les services et routes bancaires Treasury, l'extraction, les profils, le PDF bancaire, l'interface et l'API frontend, les tests bancaires et la migration 160. Les mécanismes existants de rapprochement, permissions d'agence, GED et pagination sont réutilisés. Aucun commit, push, déploiement ou intervention sur les données métier existantes n'a été réalisé.
