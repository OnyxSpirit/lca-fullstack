# Changements vérifiés dans le diff

- Fournisseurs. Le formulaire ne demande plus le contact redondant, et le numéro reste visible dans la fiche. Sur PATCH, l'absence de `contactName` préserve la valeur stockée après verrouillage de la ligne. L'écriture explicite reste disponible pour les anciens consommateurs de l'API.
- Emplacements. Le type du formulaire et celui du filtre ont leurs propres états. Le libellé de saisie est dérivé du type du formulaire. La valeur du nom reste en place lors d'un changement de type.
- Statut du véhicule. La boîte de dialogue du changement de statut reçoit le libellé « Motif » au point d'appel. Les autres dialogues continuent de recevoir leurs libellés existants.
- CRM et pro forma. Les contrôles de formulaire pilotent le bouton et le déclenchement de l'enregistrement. Le prospect gagné sans vente peut accéder à la pro forma par son identifiant d'opportunité. La commande historique depuis un devis éligible demeure disponible.
- Documents. Consulter le rapport 18 pour la provenance SQL, le rendu et les limites de la preuve.
