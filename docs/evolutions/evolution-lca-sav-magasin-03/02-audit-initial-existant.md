# Audit initial de l’existant

## SAV et Atelier

Le diagnostic existant possédait les étapes D02 à D05, l’affectation de techniciens RH, les lignes de prestations et de pièces, l’émission du devis, la décision client et la création transactionnelle d’un ordre de réparation. Le workflow, les gardes RBAC et l’objet `service_diagnostics` ont donc été étendus sans créer un second module.

L’écart réel était l’absence de conditions tarifaires propres au diagnostic. La facturation dépendait du parcours de réparation et ne permettait pas de représenter proprement un diagnostic payant réalisé sans OR. L’ajout minimal consiste en snapshots tarifaires sur le diagnostic et en une origine nullable et unique sur la facture existante.

## Pièces et Magasin

Le catalogue `parts`, le stock par agence et emplacement, les réservations SAV, les ventes comptoir, achats directs, commandes fournisseur, réceptions partielles, mouvements et retours existaient. Ils sont préservés.

Le chiffrage SAV pouvait référencer une pièce mais l’interface demandait encore son identifiant technique. Le nouveau sélecteur utilise le catalogue réel et affiche le disponible sans bloquer la ligne. Il ne réserve rien.

Le Magasin ne disposait pas d’un devis de pièces indépendant d’une vente physique. Les ventes comptoir ne pouvaient pas servir de devis car elles matérialisent une sortie et une facturation. Un objet commercial léger est donc nécessaire pour porter brouillon, émission, décision, PDF immuable et commande client, sans dupliquer le stock ni les achats.

## Facturation, comptabilité et GED

Les tables `invoices`, `invoice_items`, les paiements, les journaux et le service documentaire officiel sont réutilisés. Une facture de diagnostic conserve les mêmes conventions monétaires et son solde reste ouvert jusqu’à encaissement. Aucun paiement préalable n’est exigé pour réaliser le diagnostic.

Le PDF du devis Magasin est produit par le moteur documentaire existant, archivé en GED avec une clé source stable puis relu depuis l’archive. Les tests documentaires utilisent `pdfinfo`, `pdfimages` et `pdftotext` lorsque Poppler est présent.

## Architecture et protections

Les migrations 140 et 141 sont additives. La 141 a été créée parce que la 140 avait déjà été exécutée dans l’environnement isolé : le snapshot de déduction ne pouvait donc pas être ajouté en réécrivant silencieusement la migration exécutée. Les données historiques restent en mode `UNKNOWN` et ne sont pas requalifiées.

Les mutations sensibles utilisent transactions, verrous `FOR UPDATE`, contraintes uniques et idempotence. Les émissions temps réel restent postérieures aux transactions. Aucun conteneur ni aucune base métier n’a été supprimé, arrêté ou réinitialisé.

## Reprise du 30 novembre 2026

Point de départ Git `5dbce76686aabe404d8eee11528ed79352c73fb6`. Le guide était présent sous forme de fichiers utilisateur non suivis. Les inventaires et contrôles complémentaires sont versés à [la reprise](preuves/reprise-2026-11-30/).

## Seconde reprise du 30 novembre 2026

Au début de cette reprise, HEAD était `83ccaa06b343e4ebdab1930142c69e623bc023dd`. Le commit ajouté depuis `5dbce76` porte sur le guide. Les quatre corrections de la première reprise étaient présentes dans le répertoire de travail et les preuves ont été reprises. Les inventaires Docker, calculs et sessions concernent le seul environnement de qualification.

Le contrôle après interruption retrouve le commit 9721ccc7, le proxy HTTPS et MySQL actifs sans redémarrage, et les quatre bases de recette au niveau 142. Toutes les étapes de migration sont appliquées. [Journal](preuves/cloture-tls-2026-11-30/reprise-apres-interruption.log)
