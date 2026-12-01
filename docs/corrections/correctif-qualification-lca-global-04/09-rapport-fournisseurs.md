# Contact fournisseur

Le formulaire fournisseur présente un seul champ Téléphone. Le serveur conserve le contact historique lorsqu'une mise à jour omet `contactName`. La valeur explicite reste traitée pour les anciens consommateurs de l'API.

Le scénario HTTP a créé un fournisseur de test portant un contact historique, puis modifié son téléphone avec un PATCH qui omettait le champ contact. La lecture MySQL a retrouvé le contact initial et le téléphone modifié. Un nouveau fournisseur sans contact a aussi été accepté avec HTTP 201. La trace figure dans `preuves/http-mysql.log`.
