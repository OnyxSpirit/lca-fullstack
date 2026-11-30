# Rapport documents PDF et GED

Le devis Magasin est rendu par le service documentaire officiel et archivé à l’émission avec une clé `part-quotation:<id>:issued:v1`. La consultation exige un état émis, accepté ou refusé et sert le binaire historique. Le nom de fichier exposé est français : `devis-magasin-<numéro>.pdf`.

La facture diagnostic utilise l’archive de facture existante. Les montants, la fiscalité, l’origine et les lignes sont conservés dans les tables autoritaires avant génération.

La preuve ciblée a vérifié l’en-tête `%PDF`, le type MIME, le nom de fichier et une empreinte SHA-256 de 64 caractères en GED. La suite globale initiale a signalé seize `ENOENT` pour Poppler ; après installation isolée de `pdfinfo`, `pdfimages` et `pdftotext`, les 27 contrôles documentaires concernés ont tous réussi.

Les PDF finaux de diagnostic, devis SAV et devis Magasin doivent encore être associés aux scénarios individualisés et inspectés quant à leur contenu métier avant verdict final.

## Reprise du 30 novembre 2026

Trois documents archivés de l’agence fictive 59 ont été extraits et rendus avec Poppler. Le devis affiche quatre pièces et 118 900 XAF TTC. Le bon de réception affiche deux pièces. La facture affiche 29 500 XAF TTC au récapitulatif, contre 25 000 XAF dans la colonne TTC de la ligne. Les empreintes et extraits sont joints aux preuves de reprise. La correction porte sur la projection PDF des futures éditions.

Après correction, le rejeu HTTP/MySQL a généré une nouvelle facture en GED. Le PDF relu affiche 29 500 XAF dans la colonne TTC de la ligne et dans le récapitulatif. Le prix HT de 25 000 XAF et la TVA de 4 500 XAF sont préservés. La mise en page et les libellés accentués ont été vérifiés sur le rendu. [PDF](preuves/reprise-2026-11-30/facture-diagnostic-apres.pdf) · [Extraction et empreinte](preuves/reprise-2026-11-30/facture-diagnostic-apres.txt)

## Seconde reprise du 30 novembre 2026

Les devis Magasin des parcours 14 à 16 ont généré de nouveaux PDF de qualification. Les fichiers et extraits sont conservés avec les captures. Le PDF autonome historique et son rejeu corrigé sont préservés. [PDF réels](preuves/cloture-tls-2026-11-30/chromium/).
