# Guide de recette Work — vente multivéhicule LCA-01

> Mise à jour du 10 décembre 2026 : le devis automobile mentionné ci-dessous correspond à l'ancien parcours. Il est désactivé par `CORRECTIF-URGENT-PRESENTATION-ERP-LCA-01`. Pour les nouvelles opérations, utiliser la vente directe ou la facture pro forma. Les devis SAV et Magasin restent actifs. Consulter le guide de vérification VPS du correctif urgent pour le parcours actuel.

Ce guide décrit le parcours local préparé dans le code. Les migrations 184 et 185, les ventes de un et trois VIN, la conversion d'une pro forma indépendante, la facture unique, deux règlements, un avoir et un remboursement partiels, trois livraisons individuelles, une facture complémentaire, une autorisation de solde, les restitutions et leurs documents ont été qualifiés sur MySQL 8.4 et Node 22. La qualification technique est validée sur l'environnement isolé ; la recette Work peut commencer dans un environnement doté de schémas comptables actifs pour ses dates de test. Utiliser des clients, véhicules et règlements fictifs. Ne pas modifier un document déjà émis.

## Préparer une vente depuis la prospection

1. Dans **CRM** (`/crm`), ouvrir un prospect et son opportunité. Renseigner les besoins automobiles et, dans le devis existant, les modèles et quantités entières positives. Vérifier le client, le commercial et l'agence active.
2. Ouvrir **Ventes** (`/sales`), puis **Créer une vente automobile** depuis le parcours de l'opportunité ou la liste. Le formulaire reprend le client et les véhicules associés disponibles lorsqu'ils existent. Le formulaire présélectionne les VIN disponibles correspondant aux besoins du prospect ou du devis ; vérifier les modèles et quantités affichés, puis confirmer les VIN physiques. Si le prospect n’a pas encore de client et que le commercial possède `customers.create`, son identité sert à créer le client dans la transaction de vente.
3. À l'étape **Véhicules**, cliquer sur **Ajouter ce modèle** pour chaque modèle/version/nature voulu. Modifier **Quantité** ; la valeur initiale est 1. La quantité correspond au nombre de VIN physiques disponibles, distincts. Les cases VIN permettent de choisir ou remplacer un exemplaire. Un VIN indisponible ne doit pas être forcé dans la vente.
4. À l'étape **Conditions**, contrôler la remise et la garantie pour chaque VIN. Vérifier le total à l'étape **Validation** et enregistrer. Une seule vente doit apparaître avec tous les VIN sélectionnés.

## Pro forma et ajustement avant facturation

- Depuis le **détail de la vente** (`/sales/:id`), utiliser **Créer une pro forma**. Un brouillon reprenant les véhicules, prix, remises et taxes est créé dans **Proformas** (`/proformas`). Vérifier le brouillon avant émission ; une pro forma émise reste historique.
- Pour partir d'une pro forma indépendante déjà émise, ouvrir **Créer une vente automobile** et choisir **Reprendre une pro forma émise**. Vérifier le client, les lignes, les modèles et leurs quantités, puis choisir les VIN disponibles correspondants. Les prix et remises proviennent de la pro forma ; saisir la décision de garantie pour chaque VIN. La conversion d'une même pro forma ne doit créer qu'une vente. Une pro forma créée depuis une vente ne peut être reconvertie en vente.
- Avant facture et livraison, **Ajuster les véhicules** dans le détail de vente permet d'ajouter, retirer ou remplacer des VIN disponibles et de recalculer les montants. Une pro forma émise précédemment n'est pas réécrite. Le schéma actuel ne porte pas de ligne de pro forma non automobile : une telle ligne ne peut pas être convertie par ce parcours.

## Facture principale et règlements

1. Depuis le détail de vente, cliquer **Créer la facture de vente**. Dans **Facturation** (`/billing`), vérifier le client, la vente, tous les VIN et le total. Créer et émettre une seule facture principale pour cette vente. Les données physiques gardent une ligne par VIN ; les documents commerciaux regroupent les VIN de mêmes conditions sous modèle × quantité, avec les VIN indiqués.
2. Dans le détail de facture (`/billing/:id`), enregistrer les règlements au moyen du rôle financier habilité. Vérifier plusieurs règlements, le total encaissé et le solde global. Les livraisons ne créent pas une nouvelle créance automobile ; les services complémentaires éventuels suivent leur facture distincte.
3. Vérifier les autorisations de solde selon le processus existant avant toute préparation ou remise. Une livraison partielle ne réduit pas automatiquement le solde exigé au prorata.

## Préparer et livrer individuellement ou par sélection

1. Après passage de la vente à l'état prêt selon les contrôles existants, ouvrir **Livraisons** (`/deliveries`) puis **Planifier**. Choisir la vente ; la liste montre aussi les VIN non éligibles et leur état, avec action désactivée. Cocher un ou plusieurs VIN, ou **Sélectionner tous les éligibles**. Choisir le responsable et la date, puis **Planifier N véhicule(s)**. Une fiche et une checklist distinctes sont créées pour chaque VIN sélectionné. En cas d'arrêt au milieu d'une sélection, vérifier le nombre réellement enregistré avant toute nouvelle tentative.
2. Dans chaque fiche (`/deliveries/:id`), effectuer la préparation, les contrôles qualité, la checklist et la remise des documents de ce VIN. Les services complémentaires restent sur la fiche concernée. Un véhicule déjà livré ne doit pas être sélectionnable à nouveau.
3. Pour une livraison partielle, finaliser uniquement les fiches des VIN effectivement remis. Chaque fiche exige son réceptionnaire et son kilométrage ainsi que ses propres contrôles. L'action **Finalisation groupée** permet de sélectionner plusieurs fiches prêtes puis appelle leur signature individuelle ; vérifier le résultat par VIN et reprendre uniquement les échecs. La finalisation individuelle demeure disponible. Chaque PV reste propre à un VIN et suit la politique de signature existante.
4. Dans le détail de vente, vérifier **N/M livrés** et **Partiellement livrée**. Reprendre plus tard les fiches restantes et les finaliser séparément. La vente ne doit passer à **Entièrement livrée** qu'après le dernier VIN.

## Contrôler les documents, le client et la comptabilité

- Comparer la pro forma, la commande de vente, la facture et les PV : client, agence, références, quantités, prix HT/TVA/TTC, VIN et dates. Chaque PV doit porter uniquement le VIN de sa livraison. Préserver les fichiers émis et archivés.
- Dans **Clients** (`/customers/:id`), vérifier que chaque véhicule acquis figure séparément, avec VIN et historique. Dans **Reporting** (`/reports`), distinguer une transaction de plusieurs véhicules vendus, livrés et restant à livrer. Les livraisons sont comptées à leur date effective.
- Dans **Comptabilité** (`/treasury/accounting`), contrôler la facture unique, la créance globale, les écritures de produit VN/VO, TVA et remises, les règlements et les éventuels avoirs. La facture principale, deux règlements (solde partiel puis nul), un avoir alloué à un seul VIN, un remboursement, une facture complémentaire de livraison, une autorisation de solde et les écritures ciblées correspondantes ont été observés en API/MySQL isolés. La combinaison avec TVA 18 %, avoir et remboursement a été qualifiée sur des schémas comptables fictifs ajoutés uniquement au clone ; vérifier le paramétrage actif de l'environnement de recette.

Se référer au `rapport-final.md` du même dossier pour la matrice des exigences, les 38 scénarios et les réserves. Aucune validation métier ou visuelle n'a été réalisée dans cette mission.
