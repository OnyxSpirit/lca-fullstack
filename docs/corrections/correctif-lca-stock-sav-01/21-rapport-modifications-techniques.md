# Rapport des modifications techniques

- `vehicle.routes.ts` : priorité d'image, source d'image, options marque/modèle de commande.
- `official-document.routes.ts` : contrat complet des filtres d'inventaire.
- Routes atelier et normalisation : VIN strict, champs extérieurs obligatoires, qualités de nouvelle relation.
- `businessPdf.ts` : une seule ouverture, suppression du téléchargement de secours.
- `VehiclesListPage.tsx` : navigation commande, paramètres PDF, retrait du tri et masquage du transfert.
- `CommercialCatalogPage.tsx` : import photo compact.
- `NewRepairOrderModal.tsx` et `vehicleVin.ts` : validations SAV cohérentes.
- `repairOrderVehicleSelection.ts` : générique préservant les champs métier du véhicule.
- Tests ciblés ajoutés et tests historiques alignés sur le contrat corrigé, notamment des VIN distincts de 17 caractères dans la fixture Lot 14C.2 afin de préserver le scénario d'ambiguïté d'immatriculation.
- Scripts de qualification Chromium Stock/SAV/PDF et runner des 108 activations conditionnelles ajoutés ; WSS/TLS est exécuté dans sa suite dédiée.

Aucun moteur de migration, schéma, journal, permission ou workflow non concerné n'a été modifié.
