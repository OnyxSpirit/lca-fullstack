# Remises SAV et Magasin

Le chiffrage diagnostic et les devis Magasin utilisaient un montant de remise par ligne. L’ancienne route de chiffrage pouvait accepter une remise supérieure à la ligne. Le calcul partagé contrôle désormais l’exclusivité des modes, les limites HT et la conversion d’un pourcentage. Le chiffrage diagnostic, les lignes d’estimation de l’OR et le devis Magasin exploitent ce calcul. Le formulaire de pièces du diagnostic et le devis Magasin proposent les deux modes.

Le test ciblé vérifie les quatre montants du cahier de recette, la TVA appliquée après remise, une remise à 100 %, les valeurs hors bornes et la présence simultanée des deux modes. Les résultats sont archivés dans `preuves/remises-tests.tap`.

Les pièces et prestations sont remisées avant TVA. La remise globale est répartie au prorata du net après remise de ligne. Une remise supplémentaire sur le réel facturable de l’OR est tracée avec son motif et sa clé de requête. Le devis accepté est conservé.

La recette MySQL Magasin a rapproché le devis et la facture sur 279 000 FCFA net HT, 52 731 FCFA de TVA et 331 731 FCFA TTC. La facture applique 71 000 FCFA de remise sur 350 000 FCFA de brut. Le rejet d’un cumul invalide de modes a conservé les réservations.

La recette SAV a rapproché le devis accepté et son OR. Deux demandes simultanées avec la même clé ont appliqué une seule remise supplémentaire de 27 900 FCFA. Le PDF final affiche 123 900 FCFA de réductions, dont 25 000 FCFA de frais de diagnostic déduits sur une ligne distincte, et 271 320 FCFA TTC. Une nouvelle remise après facturation est refusée. Les scripts HTTP, les lectures SQL et les deux factures sont archivés dans les preuves.
