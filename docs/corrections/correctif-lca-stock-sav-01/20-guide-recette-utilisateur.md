# Guide de recette utilisateur

1. **Stock → Modèles sur commande → Nouvelle commande** : saisir marque, modèle, quantité 10, importer une image puis valider.
2. **Stock → Véhicules en stock** : vérifier les dix cartes, actualiser, se reconnecter, puis contrôler après réception de 4 et de 10 véhicules.
3. Ajouter une image individuelle sur une fiche, vérifier sa priorité, la retirer et vérifier le retour à l'illustration commune.
4. Refaire l'import en JPEG, PNG et WebP ; essayer un fichier invalide ; tester Remplacer et Retirer ; réduire la largeur de fenêtre.
5. Depuis la commande, cliquer **Voir les véhicules** et vérifier la bannière et les dix résultats aux trois états de réception.
6. Vérifier l'absence du sélecteur de tri et la présence des marques/modèles commandés dans les filtres.
7. Combiner recherche, statut, présence, marque, modèle, type, carburant, localisation et affectation ; contrôler la pagination.
8. Générer l'inventaire : un seul onglet doit s'ouvrir, aucun téléchargement ne doit démarrer, et le PDF doit refléter chaque filtre.
9. Vérifier l'absence du bouton **Transferts inter-agences**.
10. **SAV → Nouveau diagnostic** : tester véhicule interne sans/avec VIN, puis extérieur avec marque, modèle, VIN et immatriculation ; vérifier les rejets de VIN contenant I/O/Q.
11. Vérifier que la qualité propose exactement Propriétaire, Conducteur et Responsable flotte, puis relire une association historique.

Ces étapes ont été exécutées lors de la clôture automatisée sur les instances isolées. Les captures et résultats structurés se trouvent dans `preuves/chromium/`; ce guide reste la procédure de recette manuelle reproductible.
