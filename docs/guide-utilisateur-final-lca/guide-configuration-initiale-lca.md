# Guide de configuration initiale de l’ERP LCA

**La Congolaise de l’Automobile — édition du 06/12/2026**

Ce guide décrit un ordre de préparation fonctionnelle. Il ne fixe aucune valeur propre à LCA : l’administrateur renseigne les données approuvées par son organisation. Les onglets et boutons visibles dépendent de ses permissions dans l’agence active. Vérifiez chaque paramètre dans une agence de qualification avant de commencer l’exploitation réelle. Les procédures détaillées figurent dans le [guide utilisateur](guide-utilisateur-erp-lca.md), notamment aux § 21–22 pour les droits et référentiels.

## 1. Préparer l’accès et le périmètre

1. Dans **Paramètres Concession → Identité & fiscalité**, contrôlez l’identité légale et les paramètres fiscaux autorisés. Une identité ou une fiscalité inexacte se répercute sur les documents et les calculs concernés.
2. Dans **Paramètres Concession → Agences**, créez ou vérifiez chaque agence nécessaire. L’agence active détermine les données affichées et les droits utilisables.
3. Dans **Utilisateurs et habilitations**, créez les rôles, attribuez les permissions utiles et leur périmètre **OWN** ou **AGENCY**, puis affectez les utilisateurs aux agences. Un menu absent signifie souvent que la permission n’est pas accordée dans l’agence active.
4. Configurez les paramètres de sécurité à deux facteurs correspondant à la politique validée. Effectuez ensuite une connexion avec un compte de qualification habilité et vérifiez le changement d’agence.

**Attention.** Le nom d’un rôle n’accorde aucun droit par lui-même. Les droits dépendent des permissions attribuées et de l’agence courante.

## 2. Préparer les référentiels commerciaux et les véhicules

| Paramètre | Chemin visible | Fonctionnalités qui en dépendent | Contrôle avant usage |
| --- | --- | --- | --- |
| Constructeurs | Paramètres Concession → Constructeurs | Fiches et catalogue véhicules | Un constructeur utilisable apparaît dans les sélecteurs concernés. |
| Parcs, showrooms et garages | Paramètres Concession → Parcs, Showrooms & Garages | Localisation et transferts des véhicules | L’emplacement correspond à l’agence et à l’usage voulu. |
| Services de livraison | Paramètres Concession → Services de livraison | Dossiers de livraison | Le service voulu est proposé dans le dossier. |
| Checklist livraison | Paramètres Concession → Checklist livraison | Contrôles avant remise | Les points à vérifier apparaissent sur la livraison. |

Avant de créer une vente, contrôlez la fiche client, le véhicule ou modèle, sa disponibilité, son prix et la configuration fiscale. Une facture pro forma sert à formaliser une proposition ; elle ne remplace pas la facture définitive issue du circuit de vente.

## 3. Préparer le SAV et le magasin

1. Dans **Paramètres Concession → Atelier & Ponts**, contrôlez les barèmes et ressources utilisés par la planification et le chiffrage.
2. Dans **Paramètres Concession → Fournisseurs**, renseignez les partenaires nécessaires aux commandes et aux achats directs.
3. Dans **Pièces de Rechange (PR)**, préparez les catégories, les emplacements et les références de pièces avant les entrées, demandes internes et ventes.
4. Vérifiez les comptes et moyens de paiement des caisses opérationnelles SAV et Magasin avant toute recette d’encaissement ou transfert. Une caisse opérationnelle et un compte de trésorerie central ont des rôles distincts ; vérifiez leurs liaisons plutôt que de supposer qu’un transfert crédite immédiatement le destinataire.

## 4. Préparer les documents

| Paramètre | Chemin | Dépendance |
| --- | --- | --- |
| Identité et documents de concession | Paramètres Concession → Identité & fiscalité ; Documents et GED | En-têtes et documents générés. |
| Catégories et documents | Documents & GED ; Paramètres Concession → Documents et GED | Classement et consultation des pièces. |
| Signatures et cachets | Paramètres Concession → Signatures & Cachets | Apposition autorisée sur les documents pris en charge. |
| Signature personnelle | Profil utilisateur | Signature propre au compte lorsque cette fonction est autorisée. |

Vérifiez les droits d’apposition et la prévisualisation sur un document fictif. Ne réécrivez pas un document historique signé, cacheté ou archivé.

## 5. Préparer la finance et la comptabilité

1. Dans **Comptabilité & Trésorerie → Paramètres → Comptes financiers**, créez ou vérifiez les comptes opérationnels nécessaires.
2. Configurez les **Catégories** et les **Flux automatiques** selon les opérations réellement utilisées. Contrôlez le compte source et le compte destinataire de chaque flux.
3. Préparez les moyens de paiement et les paramètres fiscaux applicables dans les écrans d’administration correspondants.
4. Dans l’espace comptable, vérifiez les exercices, journaux, comptes, schémas et liaisons nécessaires avant de demander une écriture automatique ou manuelle.
5. Préparez les profils d’importation bancaire et le compte de trésorerie à rapprocher avant d’importer un relevé. La validation d’un relevé intervient après contrôle de l’aperçu et des opérations interprétées.

**Contrôle.** Un mouvement de trésorerie décrit un flux de fonds ; une écriture comptable décrit ses effets sur les comptes. Consultez chacun dans son espace. Une catégorie ou liaison manquante peut empêcher une opération ou sa comptabilisation ; n’inventez pas de compte de substitution.

## 6. Préparer les ressources humaines

1. Dans **Paramètres Concession → Contrats**, puis **RH & Administration → Personnel**, préparez les référentiels contractuels avant les contrats individuels et leur activation.
2. Dans **RH & Administration → Congés & absences** et **Primes**, préparez les types et les habilitations nécessaires avant les demandes et validations.
3. Dans **RH & Administration → Configuration salariale → Cotisations**, définissez pour chaque cotisation le mode de calcul, le montant ou taux, l’assiette si proportionnelle, la périodicité et la répartition salariale et patronale.
4. Dans le dossier de l’employé, affectez les cotisations applicables. Une affectation suivant le défaut reprend la répartition actuelle du référentiel lors d’une nouvelle préparation ; une personnalisation individuelle conserve sa propre répartition.
5. Avant **Salaires et rémunérations → Salaires des employés**, vérifiez contrat actif, salaire applicable, primes approuvées, absences et affectations. La date sélectionnée dans **Rémunérations par période** est convertie en mois salarial ; une préparation ne recalcule pas les instantanés anciens.
6. Préparez séparément les données et contrats des prestataires avant leurs rémunérations et leur traitement financier.

**Attention.** Une affectation de cotisation annulée ne participe plus aux nouvelles préparations. Une affectation supprimée disparaît de la liste opérationnelle, mais les rémunérations déjà préparées restent conservées. Une affectation historique dont l’origine de la répartition est inconnue peut nécessiter une confirmation explicite avant une nouvelle paie.

## 7. Dépendances de configuration à contrôler

| Parcours à ouvrir | Configuration indispensable | Si elle manque ou est erronée |
| --- | --- | --- |
| Connexion et travail par agence | Agence active, utilisateur affecté, rôle et permissions OWN ou AGENCY ; politique 2FA applicable. | Menu absent, accès refusé ou périmètre inattendu ; corriger l’affectation sans partager un compte. |
| Vente de véhicule | Client identifié, unité disponible ou modèle sur commande, constructeur, prix et paramètres fiscaux. | Vente ou facture impossible, montant erroné ou véhicule inéligible. |
| Livraison | Vente admissible, responsable, services actifs, checklist configurée et conditions financières remplies. | Planification ou remise bloquée ; une modification ultérieure du référentiel ne réécrit pas la checklist figée. |
| SAV et diagnostic | Véhicule et client, technicien autorisé, barème horaire effectif, éventuels ponts et pièces disponibles. | Affectation, chiffrage ou exécution bloqués ; lire le tarif effectif de l’agence. |
| Magasin de pièces | Fournisseur actif, catégorie, référence, emplacement, caisse et moyens de règlement adaptés. | Achat, réception, vente ou règlement impossible ; une facture fournisseur ne prouve pas une entrée physique. |
| Facture et paiement | Identité et fiscalité, source métier, compte ou caisse de destination et flux automatiques actifs. | Émission ou encaissement bloqué ; mouvement financier absent ou non acheminé. |
| Comptabilité | Plan imputable, exercice et période ouverts, journal, schéma et liaison de trésorerie selon l’événement. | Écriture manuelle refusée ou événement automatique en échec ; ne pas doubler par une saisie de remplacement. |
| Rapprochement bancaire | Compte Banque actif, profil validé si utilisé, format et ordre des dates adaptés au fichier. | Import ou rapprochement bloqué ; corriger l’aperçu OCR avant confirmation. |
| Paie salariée | Employé et contrat actifs, salaire applicable, primes et absences décidées, cotisations individuelles et budget compatible. | Employé exclu de la préparation ou calcul inadapté ; le paiement reste séparé de la validation. |
| Prestataire | Identité et rattachement actifs, modèle et contrat de prestation, échéance et documents exigés. | Nouvelle constatation ou paiement impossible ; vérifier le dossier avant de créer une demande financière. |
| GED et document officiel | Catégorie, type, agence, permissions GED, règles de signature et cachet éventuels. | Dépôt ou émission refusé ; une archive déjà émise demeure inchangée après une nouvelle configuration. |

**Ordre pratique.** Préparez identité, agence et accès ; ensuite les référentiels de chaque métier ; enfin les comptes, catégories et schémas financiers avant les premières opérations. Configurez les documents et marques avant les premières émissions officielles. La recette de configuration et les contrôles de cloisonnement figurent dans `REC-TRV-001` et `REC-TRV-012` du [cahier de recette](cahier-recette-fonctionnelle-lca.md).

## 8. Vérification finale avant exploitation

1. Connectez-vous avec un utilisateur fictif de chaque profil de travail prévu.
2. Vérifiez l’agence active, les menus accessibles et les permissions de consultation et d’action.
3. Ouvrez les référentiels nécessaires et confirmez que les listes ne présentent pas d’erreur de chargement.
4. Réalisez les scénarios du [cahier de recette](cahier-recette-fonctionnelle-lca.md) uniquement dans l’environnement de recette autorisé.
5. Faites valider les résultats métier, financiers et documentaires par les responsables compétents avant l’exploitation réelle.
