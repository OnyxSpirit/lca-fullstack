# Rapport documents PDF et GED

Le devis Magasin est rendu par le service documentaire officiel et archivé à l’émission avec une clé `part-quotation:<id>:issued:v1`. La consultation exige un état émis, accepté ou refusé et sert le binaire historique. Le nom de fichier exposé est français : `devis-magasin-<numéro>.pdf`.

La facture diagnostic utilise l’archive de facture existante. Les montants, la fiscalité, l’origine et les lignes sont conservés dans les tables autoritaires avant génération.

La preuve ciblée a vérifié l’en-tête `%PDF`, le type MIME, le nom de fichier et une empreinte SHA-256 de 64 caractères en GED. La suite globale initiale a signalé seize `ENOENT` pour Poppler ; après installation isolée de `pdfinfo`, `pdfimages` et `pdftotext`, les 27 contrôles documentaires concernés ont tous réussi.

Les PDF finaux de diagnostic, devis SAV et devis Magasin doivent encore être associés aux scénarios individualisés et inspectés quant à leur contenu métier avant verdict final.
