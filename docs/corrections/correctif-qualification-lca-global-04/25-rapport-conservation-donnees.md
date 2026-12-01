# Conservation des données

La source historique de recette a été sauvegardée puis restaurée avant l’application de la migration 143. La comparaison des résultats SQL ordonnés par identifiant a donné la même empreinte par table pour 52 documents GED, 29 catégories instanciées et 14 éléments instanciés. La migration agit sur les codes des référentiels liés à ces enregistrements. [Empreintes](preuves/migration143-historique-empreintes.log)

La mise à jour d’un fournisseur conserve le contact enregistré quand le formulaire ne le transmet plus. La mise à jour d’un intitulé de contrat conserve le code initial. Les scénarios HTTP couvrent la conservation des deux valeurs. [Fournisseurs](preuves/http-mysql.log) · [Contrats](preuves/http-contrats.log)

La remise supplémentaire d’un OR modifie ses lignes facturables. La comparaison SQL des lignes du devis avant et après cette remise et la facturation retourne les mêmes données. [Facturation SAV](preuves/http-remises-sav-final.log)
