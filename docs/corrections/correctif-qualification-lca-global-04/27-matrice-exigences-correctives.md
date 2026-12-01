# État des 24 correctifs

| Exigence | État constaté |
| --- | --- |
| COR-01 | Montant et pourcentage, remises globales et factures SAV et Magasin vérifiés. Rejeu OR et séparation du diagnostic vérifiés |
| COR-02 | Catégories GED. [Preuves](23-rapport-mysql-migrations.md) |
| COR-03 | Types de documents GED. [Preuves](23-rapport-mysql-migrations.md) |
| COR-04 | Catégories de checklist. [Preuves](23-rapport-mysql-migrations.md) |
| COR-05 | Types de checklist. [Preuves](23-rapport-mysql-migrations.md) |
| COR-06 | Correction livrée et conservation SQL vérifiée via POST puis PATCH fournisseur |
| COR-07 | Placeholders Parc, Showroom et Garage vérifiés dans Chromium. [Matrice](28-matrice-tests-global-04.md) |
| COR-08 | Sélecteurs de création et de filtrage indépendants dans Chromium. [Matrice](28-matrice-tests-global-04.md) |
| COR-09 | Génération et immutabilité vérifiées sur MySQL via HTTP, voir le rapport 11 |
| COR-10 | Tableau livré et API paginée vérifiée sur MySQL via HTTP. Tableau et pagination vérifiés dans Chromium |
| COR-11 | Libellé contextuel corrigé et vérifié dans Chromium |
| COR-12 | Formulaire, double clic, coupure réseau, conservation de la saisie et réessai vérifiés dans Chromium et MySQL |
| COR-13 | Bouton vérifié sur brouillon vierge. Après un refus temporaire simulé, Chromium confirme la conservation de la saisie et la reprise. MySQL confirme un seul brouillon créé. [G04-197](28-matrice-tests-global-04.md) · [Journal](preuves/chromium-proforma-reprise-confirme.log) |
| COR-14 | 404 reproduit et corrigé dans Chromium. Création, rechargement et PDF vérifiés sur le même véhicule préexistant |
| COR-15 | WebP, JPEG, PNG et illustration héritée vérifiés sur PDF HTTP |
| COR-16 | Inventaire illustré et pagination vérifiés sur PDF HTTP. Refus hors agence et OWN vérifiés |
| COR-17 | Indications CRM et Showroom et refus du véhicule occupé vérifiés sur HTTP et MySQL. Propagation WSS intersession vérifiée dans G04-077 |
| COR-18 | Retour immédiat et horodatage MySQL vérifiés. Synchronisation CRM et Showroom vérifiée en Chromium sur WSS après la correction de l’horloge |
| COR-19 | Intitulé Budget du client. [Preuves](18-rapport-fiche-pdf-prospect.md) |
| COR-20 | Budget formaté en FCFA, avec distinction entre zéro et valeur absente. [Preuves](18-rapport-fiche-pdf-prospect.md) |
| COR-21 | Notes courantes, historiques, modifiées et effacées. [Preuves](18-rapport-fiche-pdf-prospect.md) |
| COR-22 | Probabilité en pourcentage, avec distinction entre zéro et valeur absente. [Preuves](18-rapport-fiche-pdf-prospect.md) |
| COR-23 | PDF complet, partiel et multipage comparé au CRM. Source et statut corrigés, notes historiques et périmètre OWN vérifiés. [Contrôle HTTPS](preuves/cor23-comparaison-recette-elargie.log) |
| COR-24 | Accès direct à la pro forma et à la vente. Vente sans devis et rejeu vérifiés via HTTP sur MySQL isolé. Chaîne pro forma, facture, règlement et remise vérifiée en HTTP/MySQL avec PV archivé |

Les références antérieures SAV/Magasin et Chromium restent à leur état d'origine. Les preuves produites ici ne modifient aucun résultat de ces matrices historiques.
