# Rapport des devis Magasin

Le devis Magasin est distinct d’une vente physique. Il référence le client, l’agence et les pièces du catalogue, fige prix, remise, fiscalité et devise, puis suit `Brouillon → Émis → Accepté` ou `Refusé`.

La création possède une clé d’idempotence et ne lit pas le stock comme condition d’acceptation. Le détail calcule à la lecture stock physique, réservé, disponible et manquant. L’émission archive un PDF GED. L’acceptation est verrouillée et crée exactement une commande client ; deux acceptations concurrentes ont produit une seule commande et aucune commande fournisseur.

L’interface permet recherche par devis/client, recherche de pièces par référence/désignation, quantité entière positive, affichage du disponible, émission, consultation du PDF, acceptation et refus motivé. Le texte précise qu’aucune réservation n’est faite au chiffrage.

Le test HTTP/MySQL a validé une ligne de quantité quatre avec stock nul, émission, PDF, concurrence, unicité, absence d’achat automatique et rejet inter-agences.
