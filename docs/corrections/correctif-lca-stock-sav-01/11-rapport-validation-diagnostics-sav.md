# Rapport validation des diagnostics SAV

Véhicule extérieur : marque, modèle, VIN et immatriculation obligatoires ; version facultative. Véhicule interne : VIN obligatoire avant diagnostic. Le VIN suit `^[A-HJ-NPR-Z0-9]{17}$`, donc 17 caractères majuscules et exclusion de I, O et Q.

Les contrôles sont appliqués dans l'interface, la création de véhicule extérieur et la création du diagnostic. Les tests ciblés backend/frontend et le parcours Chromium réussissent : marque, modèle, immatriculation et VIN requis, version facultative, avertissement pour I/O/Q. Les parcours bout en bout MySQL sont inclus dans les partitions conditionnelles.
