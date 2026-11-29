# Audit initial des anomalies

| Axe | Comportement observé dans les sources initiales | Attendu |
|---|---|---|
| Photo de commande | La liste ne sélectionnait que l'image individuelle | Repli sur l'illustration de commande |
| Import | Champ fichier brut et disproportionné | Zone compacte, accessible et responsive |
| Voir les véhicules | Le paramètre de commande coexistait avec des filtres implicites | Filtre explicite et dix véhicules conservés |
| Tri | Sélecteur Marque/Modèle/Prix encore rendu | Suppression |
| Options | Marques/modèles dépendants des seules fiches reçues | Inclure les références de commande |
| Filtres | PDF et liste n'avaient pas le même contrat | Contrat exhaustif commun |
| PDF | Ouverture puis téléchargement de secours | Un seul onglet, aucun téléchargement automatique |
| PDF en commande | Requête documentaire incomplète | Respect de tous les filtres |
| Transferts | Point d'entrée visible | Masquage réversible du seul point d'entrée |
| SAV | VIN/immatriculation insuffisamment imposés | Contrôles stricts selon origine |
| Qualité | Ancienne valeur `FLEET` proposée | Propriétaire, Conducteur, Responsable flotte |

Les onze anomalies ont ensuite été reproduites ou contrôlées dans Chromium réel sur une instance isolée. Les captures `preuves/chromium/01-*.png` à `09-sav-vehicule-exterieur.png` et les trois résultats JSON enregistrent l'état corrigé, y compris les dix illustrations, le responsive, le PDF et le formulaire SAV.
