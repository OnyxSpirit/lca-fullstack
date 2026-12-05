# CORRECTIF-OCR-RAPPROCHEMENT-BANCAIRE-LCA-02 — rapport final

## Verdict

**Correction technique partiellement qualifiée — réserve bloquante sur le PDF original.** Le fichier `Releve_bancaire_test_OCR.pdf` n'a pas été trouvé parmi les pièces jointes et ressources locales accessibles. Le nombre de ses 11 lignes réellement bancaires, le texte OCR de ce fichier et la cause exacte de l'échec observé en recette ne peuvent pas être établis. La mission ne remplit donc pas le critère de réussite intégrale fixé par le demandeur.

## Diagnostic et correction

La chaîne existante utilise `pdftotext` pour les PDF textuels, puis `pdftoppm` et Tesseract local (`fra+eng`, mode de segmentation 6) pour les PDF sans couche texte. L'analyseur précédent ne retenait qu'une date en début de ligne et des montants contigus en fin de ligne. Il abandonnait les lignes datées ambiguës avant l'aperçu et bloquait lorsque toutes l'étaient. Cela explique le **mécanisme** du message signalé, sans prouver ce qui a échoué sur le document original.

L'analyseur existant prend désormais en compte la date de valeur, les montants avec séparateurs et signe explicite, les colonnes débit/crédit, les soldes et certains libellés prolongés sur la ligne suivante. Il écarte les lignes de solde ou de total des opérations. Un sens impossible à déterminer reste incertain : aucune somme n'est inventée. L'OCR utilise des images à 300 dpi ; un PDF de plus de 20 pages est refusé explicitement au lieu d'être tronqué silencieusement.

Les lignes incertaines et leur texte OCR sont conservés dans le brouillon et présentés dans le tableau paginé standard, avec le nombre de pages, les lignes candidates, les opérations reconnues et les totaux partiels. L'utilisateur peut corriger ou exclure chaque ligne ; la validation exige une opération complète et une décision explicite pour chacune. Les données initiales et corrections restent liées dans les métadonnées du relevé et des lignes. Le fichier d'origine n'est pas réécrit. Son empreinte SHA-256 sert de garde contre les réimportations concurrentes du même PDF. Le contrôle RBAC et l'isolation par agence restent ceux du service existant. Aucun mouvement de trésorerie ni écriture comptable n'est créé par l'analyse ou l'importation.

Le profil choisi est comparé au format réellement détecté ; une incompatibilité renvoie une erreur française. Les erreurs de moteur, de conversion, de PDF invalide, d'absence de texte et de lignes non interprétées restent distinctes. Tesseract fournit aussi coordonnées et confiances au format TSV, vérifiées sur le document fictif ; l'application continue d'utiliser sa sortie texte, sans exploiter ces coordonnées pour reconstruire les colonnes.

## Vérifications techniques

| Scénario | Résultat |
|---|---|
| 1. PDF original de recette | **Non vérifié : fichier indisponible.** Répartition des 11 lignes inconnue. |
| 2. PDF image seul | Réussi sur un PDF fictif de deux pages, sans couche texte : 3 opérations, dates, références, débits, crédits et soldes concordants ; Poppler et Tesseract réels. TSV de Tesseract vérifié. |
| 3. Reconnaissance partielle | Réussi : une opération reconnue et une ligne incertaine conservée ; aucun montant ou sens inventé. |
| 4. Correction manuelle | Test frontend : pagination et conservation des saisies ; test MySQL : correction/exclusion explicite et totaux recalculés. |
| 5. Validation sécurisée | Test MySQL : refus du brouillon vide ou incertain, validation après correction, absence de mouvement financier ; garde d'unicité du fichier déjà testée. |
| 6. Non-régression | Tests ciblés CSV, XLSX et PDF textuel réussis ; moteur de rapprochement non modifié. |
| 7. Sécurité | Contrôles d'agence et permissions du service conservés ; limites CSV/XLSX/PDF préservées, limite de 20 pages OCR explicite. Pas de test HTTP inter-agences nouveau dans cette intervention. |

TypeScript et build backend : réussis. TypeScript et build frontend : réussis, ce dernier vers un dossier temporaire car l'ancien `frontend/dist` n'est pas accessible en écriture. Tests backend ciblés : 3/3 fichiers réussis ; OCR réel : 1/1 ; intégration MySQL 8.4 isolée : 1/1 ; test frontend ciblé : 1/1 fichier réussi ; `git diff --check` : réussi. Aucune recette au navigateur, aucun commit, push ou déploiement.

## Fichiers concernés

Correctif OCR-02 : `backend-node/src/modules/treasury/bank-file-extraction.service.ts`, `backend-node/src/modules/treasury/bank-reconciliation.service.ts`, `backend-node/src/modules/treasury/bank-reconciliation.routes.ts`, `frontend/src/modules/treasury/BankStatementPreview.tsx`, et les tests ciblés `bank-ocr-partial-lca-02.test.ts`, `bank-ocr-real-lca-01.test.ts`, `bank-reconciliation-correction-lca-01-mysql.integration.test.ts`, `bank-statement-preview-lca-01.behavior.test.ts`. Les autres fichiers de rapprochement déjà modifiés dans le répertoire de travail proviennent du correctif précédent ; ils n'ont pas été réinitialisés.

## Réserve restante

Le PDF original doit être fourni puis traité dans un environnement de test isolé pour établir le texte brut réellement extrait, les confiances et positions de ses mots, les 11 lignes candidates, la part d'opérations réelles et la qualité de l'aperçu. Le verdict de réussite intégrale reste interdit jusque-là.
