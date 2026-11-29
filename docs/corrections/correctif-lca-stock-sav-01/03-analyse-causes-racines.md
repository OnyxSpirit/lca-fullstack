# Analyse des causes racines

1. La projection SQL de stock ignorait `vehicle_orders.illustration_path`.
2. Le composant d'importation utilisait une présentation générique non adaptée à la modale.
3. La navigation conservait des filtres de vue incompatibles avec `vehicleOrderId`.
4. Le tri historique était toujours rendu bien qu'il ne fasse plus partie du besoin.
5. Les options de filtre partaient des seules marques/modèles matérialisés sur le véhicule.
6. La route PDF n'acceptait pas tout le contrat de filtrage de la liste.
7. `window.open(..., noopener)` renvoyait une cible nulle, déclenchant le téléchargement de secours.
8. La requête PDF ne joignait pas correctement les véhicules encore en commande.
9. Le bouton Transferts restait exposé malgré le retrait fonctionnel demandé.
10. Les validations SAV divergeaient entre interface, création de véhicule et diagnostic.
11. Le type de nouvelle relation acceptait encore `FLEET`.

La qualification précédente contrôlait surtout la présence des données et des réponses HTTP ; elle ne prouvait pas l'affichage dans Chromium, le nombre d'onglets ni la combinaison exacte des filtres utilisateur.

La clôture a aussi détecté une cause de test : plusieurs VIN de fixture devenaient identiques après troncature à 17 caractères. La séquence distinctive est désormais placée dans les quatre derniers caractères, ce qui isole réellement les cas VIN et ambiguïté d'immatriculation.
