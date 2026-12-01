# Référentiel des types de contrats

Le code est dérivé de l’intitulé par le générateur commun du backend, avec un maximum de 50 caractères. Les codes en base sont conservés lors d’un renommage. L’unicité existante par concession accepte une seule création lorsque deux demandes portent le même nom. Une collision retourne 409. Le formulaire conserve la nature et la durée standard.

Sur MySQL isolé, deux créations simultanées ont renvoyé 201 et 409. « Contrat à durée indéterminée » a produit `CONTRAT_A_DUREE_INDETERMINEE`, conservé après renommage. Une tentative de changer ce code via PATCH a renvoyé 409. « CDD — six mois » a produit `CDD_SIX_MOIS` avec une durée de six mois.

Chromium a montré que l’onglet chargeait sans émettre la requête de contrats. La page lisait `id` alors que l’API d’identité renvoie `concessionId`. Ce branchement a été corrigé. Le tableau de Paramètres Concession emploie la pagination serveur commune. Il affiche le code, le statut, la durée et les actions de modification, désactivation et réactivation. Les filtres nom ou code, statut et durée interviennent dans le décompte et la sélection. Le tri utilise l’intitulé puis l’identifiant, et la réponse paginée est activée par les paramètres de page. Les consommateurs RH qui chargent le catalogue sans paramètres de page continuent de recevoir un tableau.

La recette HTTP a créé treize contrats de durée déterminée dont un désactivé dans une concession fictive. La recherche combinée aux filtres d’activité et de durée a donné 12 résultats, dans l’ordre attendu, sur deux pages de 10 et 2. La recherche sans résultat a retourné zéro, la taille 25 a été refusée et l’ancienne réponse sans pagination est restée un tableau. Chromium a confirmé le tableau, le filtre, la deuxième page et le rendu à 1440, 1024 et 390 px. La valeur MySQL de l’indicateur historique est convertie explicitement, ce qui évite d’afficher « Historique protégé » sur une ligne inutilisée.

La recette HTTP a également obtenu 403 avec un identifiant de concession hors périmètre et 403 pour un accès au catalogue collectif avec le scope OWN. Le code généré à partir d’un nom long a exactement 50 caractères.
