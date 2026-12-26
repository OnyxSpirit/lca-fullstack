# Guide de recette Work — finalisation fonctionnelle ERP LCA

Ce guide décrit les parcours disponibles dans l'interface. La recette fonctionnelle et visuelle reste à réaliser par Work ; les données et documents de production ne doivent pas être modifiés pour cette recette.

## Préconditions

- Utiliser une agence de recette et des utilisateurs disposant des permissions dynamiques utiles. Les portées autorisées sont `OWN` et `AGENCY` ; un même utilisateur peut cumuler les permissions SAV et Magasin.
- Renseigner l'identité documentaire de la concession, une signature personnelle active, un cachet actif autorisé pour l'agence et les types documentaires, ainsi que les politiques « Devis de diagnostic », « Rapport de diagnostic », « Devis SAV », « Facture » et « Reçu » dans **Paramètres Concession → Documents & GED**.
- Pour un diagnostic payant, configurer le tarif et la fiscalité. Pour un encaissement, activer une destination financière et les caisses opérationnelles nécessaires. Un paramétrage comptable absent doit être distingué d'un défaut applicatif.
- Préparer des véhicules et modèles de catalogue, dont un modèle non disponible en stock ; un client, un prospect, un technicien RH éligible et des pièces référencées, disponibles ou non.

## Facture pro forma et vente

1. Ouvrir **Factures pro forma** (`/proformas`), puis la création. Choisir **Client existant**, **Prospect existant** ou **Nouveau destinataire**. Pour ce dernier, saisir les coordonnées d'un particulier ou d'une entreprise dans la même modale.
2. Ajouter un véhicule ou plusieurs lignes : véhicules identifiés, modèles commerciaux, quantités, versions, remises et fiscalité selon le cas. Enregistrer le brouillon, actualiser, rouvrir et vérifier que les coordonnées du destinataire restent présentes.
3. Consulter le PDF brouillon puis émettre la pro forma. Vérifier l'absence du VIN dans la pro forma et ses annexes, y compris les téléchargements et impressions. Vérifier séparément la fiche A4 du véhicule. Le VIN reste visible dans la fiche interne autorisée.
4. Dans **Ventes**, reprendre la pro forma. Pour un destinataire direct, choisir un client existant ou créer explicitement le client avec la permission requise ; vérifier l'absence de doublon. Contrôler les liens des véhicules à la vente et le VIN sur la facture définitive.
5. Sur le détail de vente, comparer l'état Soldée, le total encaissé et l'historique paginé des règlements réellement validés.

## Diagnostic SAV

1. Ouvrir **SAV** (`/service`), puis **Diagnostics**, ou un dossier direct (`/service/diagnostics/:id`). D01 est la réception ; D02 rassemble l'équipe et les conditions tarifaires.
2. Choisir un diagnostic gratuit ou payant, saisir les conditions, puis **Émettre le devis de diagnostic**. Consulter et télécharger le PDF signé et cacheté. L'émission ne démarre pas le diagnostic.
3. Enregistrer l'acceptation ou le refus du client. Avant acceptation, l'ouverture du diagnostic est bloquée. Après refus, clôturer sans intervention et vérifier l'absence de facture du diagnostic refusé. Après acceptation, affecter le technicien et ouvrir D03.
4. Si le prix du diagnostic est refusé puis modifié, émettre une nouvelle révision et enregistrer une nouvelle décision. L'ancien devis reste archivé.
5. En D03, remplir le bilan technique, les causes et les préconisations, puis finaliser. Émettre et consulter le **Rapport officiel de diagnostic** avant tout chiffrage Magasin. Le dossier présente les documents officiels dans une même section.

## Réparation et Magasin

1. En D04, ajouter des prestations et, si nécessaire, des pièces du catalogue. Le SAV voit les références et la disponibilité ; les prix confidentiels du Magasin ne sont pas proposés dans le sélecteur SAV.
2. Pour un devis sans pièce, valider le chiffrage et émettre directement le devis. Pour un devis avec pièces, **Transmettre au Magasin pour chiffrage** ; suivre la demande dans **Magasin** (`/parts`), panneau des demandes SAV. Le Magasin saisit le prix spécifique et renvoie le chiffrage ; une pièce référencée mais indisponible peut aussi être chiffrée.
3. Si la quantité d'une pièce change, contrôler l'invalidation du prix et transmettre une nouvelle demande. Le devis définitif ne peut pas être émis tant qu'une pièce reste à chiffrer.
4. En D05, émettre le devis officiel signé, cacheté et archivé. Le consulter, le télécharger ou choisir **Imprimer** avant la décision du client. Il peut rester en attente. Le rapport et le devis sont accessibles ensemble dans **Documents officiels SAV**.
5. Enregistrer le refus : aucun OR n'est créé. Enregistrer l'acceptation : un seul OR est créé par diagnostic, ou un OR par véhicule d'une réception groupée. Les demandes internes de pièces interviennent ensuite dans le parcours OR.
6. Pour modifier un devis déjà émis, choisir **Réviser le devis**, motiver la révision, reprendre D04 et émettre une nouvelle version. Consulter l'archive antérieure depuis la section documentaire. Une nouvelle décision est requise. Ce parcours existe aussi pour le devis global multivéhicule.

## Contrôles documentaires et financiers

- Dans **Documents & GED** (`/documents`) et le dossier SAV, comparer les références, la signature, le cachet, l'agence, le VIN lorsqu'il est opérationnellement nécessaire, l'archive et la consultation ultérieure. L'ouverture d'un PDF ne doit créer ni nouvelle référence ni nouvelle archive.
- Pour un diagnostic payant accepté et réalisé, contrôler la facture distincte et sa déductibilité éventuelle sur la réparation. Le refus des réparations ne supprime pas les frais de diagnostic dus.
- Après OR et contrôle qualité, contrôler la facture SAV, les encaissements, la caisse destinataire, le transfert en transit, puis la confirmation de réception en trésorerie centrale. Vérifier l'absence de second débit et de doublon comptable.
- Dans une vente automobile, contrôler la facture et les règlements depuis le détail de vente. Le chiffrage SAV–Magasin et les documents préalables ne doivent créer ni encaissement ni écriture comptable.

Les scénarios marqués « PARTIELLEMENT QUALIFIÉ » dans le rapport technique nécessitent une preuve complémentaire avant un verdict technique sans réserve. Work réalise ensuite sa propre recette fonctionnelle et visuelle.
