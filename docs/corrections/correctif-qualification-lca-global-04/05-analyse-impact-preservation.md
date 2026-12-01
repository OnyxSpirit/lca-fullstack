# Impact et préservation

| Surface | Impact attendu et vérification |
| --- | --- |
| Facturation SAV et Magasin | Les montants sont calculés en amont de TVA. L’acceptation et la facture déjà émise gardent leurs protections. Les factures de recette et la conservation des lignes acceptées ont été relues. [Finance](24-rapport-integrite-financiere.md) |
| Référentiels | Les codes GED et Checklist changent par migration. Les identifiants et les relations sont préservés. Les empreintes des documents et des instances historiques ont été comparées. [Migration](23-rapport-mysql-migrations.md) |
| Commerce | Le stock peut fournir l’identité propre du véhicule à la pro forma. Le parcours des devis historiques reste disponible. Les protections de périmètre, de disponibilité et d’affectation demeurent côté serveur. [Commerce](19-rapport-workflow-crm-ventes.md) |
| Contrats et fournisseurs | Le code du type de contrat reste stable après renommage. Le contact historique du fournisseur reste enregistré quand il est omis du formulaire. [Contrats](11-rapport-contrats-pagination.md) · [Fournisseurs](09-rapport-fournisseurs.md) |
| Éditions | Les PDF prospect et véhicules ont été générés et relus. Les contrôles d’agence et de propriétaire ont été éprouvés par HTTP. [Documents](26-rapport-documents-pdf-ged.md) |
