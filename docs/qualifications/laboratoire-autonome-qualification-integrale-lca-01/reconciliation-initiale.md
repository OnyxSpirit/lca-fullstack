# Réconciliation initiale des tests conditionnels

Le rapport FIN-01 mentionnait **195 cas inventoriés**. Le code actuel en contient **196** selon `scripts/inventory-conditional-integrations.ts` : le cas supplémentaire est `FIN vente : facture soldée et historique paginé des règlements réels` dans `test/finalisation-sale-payments-mysql.integration.test.ts` (indicateur `FINALISATION_SALE_PAYMENTS_MYSQL_TEST`). Le script de campagne a été aligné sur 196 et active maintenant cet indicateur.

La campagne antérieure `integrations-sans-wss.log` a produit **225 résultats individuels** : **140 réussites, 85 ignorés, zéro échec**. La borne TAP `1..199` représente les entrées de premier niveau et ne constitue pas le total des tests individuels lorsque des sous-tests existent. Les 195 ou 196 cas de l'inventaire source ne sont donc pas directement additionnables aux 225 résultats d'exécution.

Les **85 ignorés** de cette campagne ont été extraits du journal et chacun a été rattaché à un unique fichier source dans `85-ignores-historiques.tsv`. Les colonnes de conditions sont un repérage statique initial ; elles ne prouvent ni applicabilité ni réussite. Leur traitement final nécessite l'exécution des modes dédiés et la qualification de chaque prérequis dans le laboratoire.

Le fichier `inventaire-conditions-source.tsv` recense **196 emplacements** comportant une condition `skip` dans les fichiers de test actuels. Il ne remplace pas l'inventaire AST, car certaines variables de condition sont déclarées hors de la ligne du test. Les deux inventaires seront rapprochés dans la matrice finale.
