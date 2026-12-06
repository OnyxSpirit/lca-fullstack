# Rapport final — correctif de recette rapprochement bancaire LCA-04

## Causes et corrections

Le PDF original est une image sans couche de texte. Le moteur OCR lisait ses mots, mais la conversion TSV en texte linéaire perdait les cellules vides et la position des colonnes. Les bornes calculées au milieu des en-têtes coupaient les montants espacés ; les tirets étaient parfois placés 15 pixels plus bas que les autres cellules. L'ancien parseur demandait alors un solde précédent pour déterminer un sens pourtant explicite dans la colonne Débit ou Crédit. La prévisualisation exigeait en outre une sauvegarde locale préalable, même pour des lignes déjà exploitables.

La couche d'interprétation utilise maintenant les coordonnées des mots OCR, les débuts des colonnes et une tolérance verticale contrôlée. Elle conserve séparément date, référence, libellé, débit/crédit et solde. Une ligne incertaine reste candidate ; le parseur antérieur reste disponible lorsqu'une interprétation spatiale est incomplète. Une lecture OCR complémentaire en mode texte clairsemé reconnaît le titre et les informations générales. La période explicite prime sur les dates des opérations. Le solde initial et final sont préremplis lorsqu'ils sont lus. Les titres, soldes d'ouverture, totaux et pied de page identifié ne deviennent pas des opérations.

L'aperçu affiche les motifs de blocage près des actions fixes et accepte une validation directe dès que les données sont exploitables. Les corrections restent facultativement enregistrables en mémoire avant confirmation ; aucune analyse ne crée de relevé métier. La fenêtre utilise environ 90 % de la largeur disponible, garde sa pagination 10/20/50/100 et replie les correspondances et les avertissements. Une différence entre la banque source et le compte LCA est signalée sans changer le compte.

JPEG, PNG, TIFF et WebP sont acceptés directement par le même moteur OCR, sous le format technique `IMAGE_OCR`. Le serveur contrôle extension, MIME déclaré, signature, décodage réel, taille de 10 Mo, dimensions de 300 à 10 000 pixels, 40 millions de pixels au plus, cinq pages au plus et délai de 30 secondes par commande OCR. L'image originale et son empreinte sont conservées ; les conversions PNG temporaires ne servent qu'à l'OCR. Le frontend vérifie aussi extension, taille, MIME déclaré, signature et, lorsque le navigateur le permet, dimensions avant envoi ; le serveur reste l’autorité pour TIFF et les contrôles complets. Les formats CSV, XLSX et PDF restent pris en charge.

## Exigences RB-REC

| Exigence | Résultat |
|---|---|
| 01 | Corrigée : 10 opérations interprétées sur le PDF original. |
| 02 | Corrigée : coordonnées des en-têtes, valeurs, lignes et cellules vides exploitées. |
| 03 | Corrigée : milliers espacés, décimales et signes normalisés ; test du document original. |
| 04 | Corrigée : tirets isolés traités comme cellules vides. |
| 05 | Corrigée : dix références et dix libellés exacts sur le document original. |
| 06 | Corrigée : banque, titulaire, compte, devise, période et totaux lus avec variantes normalisées. |
| 07 | Corrigée : soldes initial, final et par opération reconnus ; totaux contrôlés. |
| 08 | Corrigée : période du 01/11 au 30/11/2026 reconnue, malgré la première opération du 02/11. |
| 09 | Corrigée : solde initial, totaux et pied de page exclus des dix transactions. |
| 10 | Corrigée : validation fondée sur les lignes, dates, période, montants, anomalies et contrôles serveur, sans sauvegarde locale imposée. |
| 11 | Corrigée : encadré dynamique de blocage ou de préparation près des actions. |
| 12 | Corrigée : correction de lignes/candidats et recalcul des totaux ; exclusion explicite tracée. |
| 13 | Corrigée : fenêtre bancaire élargie et défilement interne. |
| 14 | Corrigée : sections compactes, compteurs, anomalies et correspondances repliables. |
| 15 | Corrigée : actions et motifs maintenus dans le pied de fenêtre. |
| 16 | Corrigée : JPEG, PNG, TIFF et WebP directs, sans conversion demandée à l'utilisateur. |
| 17 | Corrigée : Tesseract et le circuit bancaire existants réutilisés pour les images. |
| 18 | Corrigée : original, format réel et empreinte restitués après validation ; test API/MySQL. |
| 19 | Corrigée : contrôles de format, signature, dimensions, pages, taille et temps côté serveur ; extension et taille annoncées côté interface. |
| 20 | Corrigée et vérifiée sur `Releve_bancaire_test_OCR-1.pdf` inchangé et sur son image intégrée extraite sans retouche. |

## Résultat du document original

`pdftotext` ne trouve aucune couche texte ; `pdfimages` montre une image de 2 481 × 3 508 pixels. Le document a été monté en lecture seule. L'extraction OCR réelle reconnaît **10 opérations sur 10**, **0 ligne non interprétée**, aucune date de valeur inventée, Banque Horizon - Fictive, titulaire Société Démonstration Automobile, compte TEST-OCR-0002, devise XAF, période du 01/11 au 30/11/2026 et solde initial de **2 500 000 FCFA**.

| Référence | Débit obtenu | Crédit obtenu | Solde obtenu |
|---|---:|---:|---:|
| VIR-001 | — | 750 000 | 3 250 000 |
| CHQ-002 | 325 000 | — | 2 925 000 |
| DEP-003 | — | 150 000 | 3 075 000 |
| VIR-004 | 250 000 | — | 2 825 000 |
| DEP-005 | — | 95 000 | 2 920 000 |
| VIR-006 | — | 1 200 000 | 4 120 000 |
| FRA-007 | 12 500 | — | 4 107 500 |
| VIR-008 | 480 000 | — | 3 627 500 |
| VIR-009 | 600 000 | — | 3 027 500 |
| VIR-010 | — | 210 000 | 3 237 500 |

Les valeurs obtenues correspondent aux attentes : **5 débits totalisant 1 667 500 FCFA**, **5 crédits totalisant 2 405 000 FCFA**, solde final **3 237 500 FCFA**, écart arithmétique **0 FCFA**. L'image extraite du PDF donne les mêmes dix opérations et totaux par import image direct.

## Vérifications ciblées et migration

Sous Node.js 22, les deux tests du document original (PDF et image), les trois tests d'interprétation/métadonnées et les trois tests comportementaux de l'aperçu réussissent. Le test OCR réel JPEG/PNG/TIFF/WebP réussit. Le test API/MySQL 8.4 d'import image confirme un aperçu sans écriture, la validation, le format `IMAGE_OCR`, l'empreinte et la restitution des octets originaux. Le contrôle de non-régression ciblé PDF textuel/PDF numérisé réussit après un repli corrigé. TypeScript frontend/backend et `git diff --check` réussissent.

La migration additive `161_bank_image_ocr.sql` étend les trois énumérations bancaires de format, sans modifier de valeur historique. Elle a été appliquée par le runner officiel sur la base de qualification existante puis sur un schéma MySQL 8.4 vierge jusqu'au niveau 161, sans avertissement ; les définitions des trois colonnes ont été vérifiées. Aucun runner, journal ou fichier de migration historique n'a été modifié.

Ces contrôles sont ciblés ; ils ne constituent pas une campagne exhaustive ni une recette au navigateur. Aucun commit, push, déploiement ou changement de données métier existantes n'a été effectué.

**CORRECTIF RAPPROCHEMENT BANCAIRE LCA-04 — DÉVELOPPEMENT TERMINÉ — PRÊT POUR RECETTE UTILISATEUR.**
