# Guide intégral d'utilisation de l'ERP CRM LCA

**La Congolaise de l'Automobile**  
**Version 1.0**  
**Date de rédaction : 30 novembre 2026**

## Objet du guide

Ce manuel apprend à utiliser l'ERP CRM LCA dans son état actuel. Il s'adresse
aussi bien à une personne qui découvre le logiciel qu'à un responsable qui
doit contrôler une opération. Les procédures suivent les menus, libellés,
statuts et validations présents dans l'application. Leur présence dans le
guide ne donne pas automatiquement le droit de les exécuter : l'accès dépend
toujours des habilitations de l'utilisateur et de son agence active.

Les exemples emploient des personnes, véhicules, fournisseurs et montants
fictifs. Ne recopiez jamais ces données dans un dossier réel.

## Table des matières

1. Prise en main rapide
2. Connexion sécurité et agence active
3. Comprendre les écrans et les actions communes
4. Tableau de bord et portail des modules
5. CRM et prospection
6. Showroom et réception
7. Clients et fiche 360
8. Stock véhicules et modèles sur commande
9. Ventes devis et factures pro forma
10. Livraison et retours de véhicules
11. SAV diagnostics devis et atelier
12. Pièces magasin achats et approvisionnements
13. Facturation et encaissements
14. Comptabilité et trésorerie
15. Ressources humaines et administration
16. Documents rapports notifications et activité
17. Utilisateurs rôles agences signatures et paramètres
18. Workflows métier de bout en bout
19. Résolution des erreurs courantes
20. Glossaire et index fonctionnel

# 1 Prise en main rapide

## 1.1 Les cinq règles à connaître

1. Vérifiez l'agence active avant toute saisie. Une opération créée dans la
   mauvaise agence peut être invisible aux collègues de l'agence attendue et
   nécessiter une régularisation autorisée.
2. Recherchez avant de créer. Cette règle évite les doublons de clients,
   prospects, véhicules, fournisseurs et pièces.
3. Lisez le statut avant d'agir. Un bouton disponible dans un état peut
   disparaître après validation parce que l'opération devient historique.
4. Contrôlez les montants, la TVA, les quantités et les justificatifs avant de
   confirmer. Une validation financière ou logistique peut produire des
   écritures, réservations ou mouvements de stock.
5. N'utilisez pas le bouton précédent du navigateur pour annuler une action.
   Employez l'action métier prévue, lorsqu'elle existe et que vous y êtes
   habilité.

## 1.2 Première connexion en dix étapes

**Objectif :** ouvrir une session et vérifier que l'environnement de travail
correspond à votre responsabilité.

**Prérequis :** une adresse électronique active, un mot de passe remis par un
administrateur et, si le compte l'exige, une application d'authentification.

**Chemin :** page **Connexion**.

1. Saisissez l'**Adresse e-mail**.
2. Saisissez le **Mot de passe**.
3. Cliquez sur **Se connecter**.
4. Si un code 2FA est demandé, ouvrez votre application
   d'authentification et saisissez le code temporaire affiché.
5. Si l'enrôlement 2FA est demandé, scannez le QR code ou recopiez la clé,
   puis confirmez avec un premier code.
6. Conservez les codes de récupération dans un emplacement approuvé et
   distinct du poste de travail.
7. Vérifiez votre nom et l'agence active dans l'en-tête.
8. Ouvrez le **Tableau de bord général**.
9. Vérifiez que les modules utiles à votre fonction sont visibles.
10. Si un module attendu manque, ne partagez pas le compte d'un collègue :
    demandez la vérification de vos habilitations.

**Résultat attendu :** le tableau de bord s'affiche sans message d'accès
refusé et l'agence indiquée est celle dans laquelle vous devez travailler.

**En cas de problème :** contrôlez la casse de l'adresse, la date et l'heure du
téléphone utilisé pour le code 2FA, puis recommencez une seule fois. Des essais
répétés peuvent déclencher une limitation de sécurité.

## 1.3 Parcours conseillé pour un nouvel utilisateur

Commencez par le **Portail des Modules**, puis ouvrez votre domaine principal.
Consultez d'abord une fiche existante sans la modifier. Repérez le fil
d'Ariane, les filtres, le statut, l'agence et les boutons d'action. Effectuez
ensuite une opération fictive uniquement dans l'environnement de formation ou
de qualification autorisé.

# 2 Connexion sécurité et agence active

## 2.1 Connexion et expiration de session

La session relie toutes les actions à votre identité. Ne laissez pas une
session ouverte sur un poste partagé. Une expiration renvoie à la connexion ;
elle ne signifie pas nécessairement que les données ont disparu. Reconnectez-
vous, recherchez la ressource et vérifiez son statut avant de ressaisir.

## 2.2 Authentification à deux facteurs

Le deuxième facteur protège le compte même si le mot de passe est connu d'un
tiers. Un code TOTP est un nombre temporaire généré par une application
d'authentification. Il n'est ni envoyé à un collègue ni saisi dans un autre
site.

### Configurer le 2FA lors de la connexion

**Objectif :** associer votre compte à votre application d'authentification.

1. Connectez-vous avec l'adresse et le mot de passe.
2. Dans l'étape de configuration, scannez le QR code ou utilisez la clé
   manuelle.
3. Saisissez le code à six chiffres généré.
4. Confirmez l'activation.
5. Enregistrez les codes de récupération conformément à la politique LCA.
6. Terminez la connexion et vérifiez l'ouverture du tableau de bord.

**Attention :** un code déjà utilisé ou expiré est refusé. Attendez le code
suivant plutôt que de multiplier les essais.

### Centre de sécurité 2FA

Le chemin **Utilisateurs et habilitations > Centre de sécurité 2FA** ouvre les
sections **Vue d'ensemble**, **Paramètres généraux**, **Politiques par rôle**,
**Politiques individuelles**, **Appareils de confiance** et **Mes appareils**.
Les sections visibles dépendent des permissions. La révocation d'un appareil
retire sa confiance ; elle ne désactive pas le mot de passe du compte.

## 2.3 Changer d'agence active

**Objectif :** travailler dans une autre agence à laquelle votre compte est
déjà rattaché.

1. Ouvrez le sélecteur d'agence dans l'en-tête.
2. Choisissez l'agence autorisée.
3. Attendez le rechargement du contexte.
4. Vérifiez le nom de l'agence affichée.
5. Relancez la recherche métier : les listes et permissions sont recalculées.

Le changement d'agence n'accorde aucun nouveau droit. Il active les rôles et
permissions déjà configurés pour cette agence.

## 2.4 Comprendre OWN et AGENCY

Une permission répond à deux questions : quelle action est autorisée, et sur
quel périmètre ? **OWN** limite l'action aux ressources personnelles ou
attribuées à l'utilisateur selon le module. **AGENCY** l'étend aux ressources
de l'agence active. Un rôle est un regroupement configurable de permissions ;
son nom ne suffit donc pas à déduire les droits réels.

# 3 Comprendre les écrans et les actions communes

## 3.1 Navigation

Le menu latéral est organisé en cinq familles : **Centre de contrôle**,
**Commercial et Ventes**, **Après-Vente et Atelier**, **Finance et Pilotage**,
et **Système et Concession**. Une famille ou une entrée peut être absente si
aucune permission correspondante n'est active.

Le fil d'Ariane rappelle le chemin. Les listes disposent généralement d'une
recherche, de filtres, d'un tri et d'une pagination. Un filtre ne supprime rien
; il réduit seulement les résultats affichés.

## 3.2 Créer consulter modifier valider

Une création produit une nouvelle ressource. Une modification change une
ressource encore modifiable. Une validation confirme une étape et peut rendre
certains champs non modifiables. Une annulation est une opération métier
tracée ; elle est différente de la fermeture d'une fenêtre.

Avant **Enregistrer**, **Valider**, **Émettre**, **Réceptionner**, **Livrer** ou
**Décaisser**, contrôlez l'agence, la ressource, la date, les quantités, les
montants et le justificatif. Après l'action, attendez le message de succès puis
vérifiez le nouveau statut dans la fiche ou l'historique.

## 3.3 Recherche filtres tri et pagination

Saisissez les termes les plus distinctifs : numéro, référence, VIN,
immatriculation, téléphone ou nom. Combinez ensuite avec le statut et la
période. Si aucun résultat n'apparaît, retirez les filtres un par un, vérifiez
l'agence active et contrôlez l'orthographe. Ne recréez pas immédiatement la
ressource.

## 3.4 Documents et exports

Un bouton PDF génère une représentation du dossier au moment prévu par le
workflow. Un export CSV sert à l'analyse tabulaire et conserve des valeurs
structurées. Les documents archivés dans la GED doivent être consultés depuis
leur lien ; ne remplacez pas silencieusement un document signé, cacheté ou
historique.

# 4 Tableau de bord et portail des modules

## 4.1 Tableau de bord général

Le **Tableau de bord général** rassemble les indicateurs et raccourcis permis
pour l'agence active. Un indicateur est un signal de pilotage, pas une écriture
modifiable. Cliquez sur le raccourci associé pour examiner la liste source
avant de prendre une décision.

**Exemple :** si une livraison apparaît comme prochaine, ouvrez le dossier de
livraison, vérifiez la checklist et les autorisations financières, puis
contactez le responsable concerné. Ne déduisez pas du seul indicateur que le
véhicule peut être remis.

## 4.2 Portail des Modules

Le **Portail des Modules** offre une autre entrée vers les domaines autorisés.
Il est utile pendant la formation et sur les petits écrans. L'absence d'une
tuile suit les mêmes règles RBAC que l'absence d'un menu latéral.

# 5 CRM

Le CRM organise la prospection avant la vente. Il conserve les coordonnées, besoins, relances, rendez-vous, essais et offres sans confondre un prospect avec un client déjà engagé.

## 5.1 Pipeline commercial

Pour créer un prospect particulier, renseignez le prénom, le nom et au moins un téléphone ou une adresse e-mail valide. Pour une organisation, renseignez sa dénomination et un moyen de contact. La fiche PDF affiche le besoin, le budget du client, la probabilité et les notes enregistrées.

**Présentation.** Ce sous-module sert à prospect, opportunité, relance, rendez-vous, essai. Il est destiné aux utilisateurs disposant des permissions correspondantes dans l’agence active. Préparez l’identité de la ressource, les dates, références, quantités, montants et justificatifs utiles avant d’ouvrir une création.

**Navigation.** Ouvrez le module parent puis choisissez **`/crm`**. Si l’entrée n’est pas visible, vérifiez l’agence active et faites contrôler vos habilitations ; ne réutilisez pas le compte d’un collègue.

### Consulter et rechercher

1. Ouvrez le sous-module.
2. Commencez par une recherche précise : numéro, nom, référence ou date selon l’écran.
3. Ajoutez un filtre de statut, d’agence ou de période si l’écran le propose.
4. Ouvrez la ligne recherchée et contrôlez son identité, son statut et son historique.
5. Retirez les filtres avant de conclure que l’enregistrement n’existe pas.

### Réaliser une opération autorisée

1. Vérifiez le statut actuel et les boutons réellement affichés.
2. Choisissez l’action correspondant à votre objectif : prospect, opportunité, relance, rendez-vous, essai.
3. Renseignez tous les champs marqués obligatoires. Les champs calculés, numéros et totaux sont produits par le logiciel lorsqu’ils sont en lecture seule.
4. Relisez l’agence, la date, la ressource, les quantités et les montants.
5. Confirmez une seule fois et attendez le message de résultat.
6. Vérifiez le nouveau statut, l’historique et les mouvements liés dans les autres modules.

**Bonne pratique.** Recherchez avant de créer, ajoutez une note compréhensible lorsqu’un motif est demandé et conservez le justificatif dans le canal prévu.

**À ne pas faire.** Ne contournez pas un statut bloquant par une seconde création. Ne considérez pas la fermeture d’une fenêtre comme une annulation. N’altérez pas un document historique signé ou archivé.

**En cas de problème.** Un bouton absent indique généralement une permission manquante, une agence différente ou un statut incompatible. Un montant ou un stock inattendu impose de relire les lignes et l’historique avant toute nouvelle validation.

**Cas pratique.** Exemple fictif : utilisez une référence de formation clairement identifiable, vérifiez l’agence et exécutez seulement l’action nécessaire. Contrôlez ensuite le statut, l’historique et, lorsqu’il existe, le document généré.

## 5.2 Devis multivéhicule

**Présentation.** Ce sous-module sert à composer, émettre, suivre un devis. Il est destiné aux utilisateurs disposant des permissions correspondantes dans l’agence active. Préparez l’identité de la ressource, les dates, références, quantités, montants et justificatifs utiles avant d’ouvrir une création.

**Navigation.** Ouvrez le module parent puis choisissez **depuis une opportunité**. Si l’entrée n’est pas visible, vérifiez l’agence active et faites contrôler vos habilitations ; ne réutilisez pas le compte d’un collègue.

### Consulter et rechercher

1. Ouvrez le sous-module.
2. Commencez par une recherche précise : numéro, nom, référence ou date selon l’écran.
3. Ajoutez un filtre de statut, d’agence ou de période si l’écran le propose.
4. Ouvrez la ligne recherchée et contrôlez son identité, son statut et son historique.
5. Retirez les filtres avant de conclure que l’enregistrement n’existe pas.

### Réaliser une opération autorisée

1. Vérifiez le statut actuel et les boutons réellement affichés.
2. Choisissez l’action correspondant à votre objectif : composer, émettre, suivre un devis.
3. Renseignez tous les champs marqués obligatoires. Les champs calculés, numéros et totaux sont produits par le logiciel lorsqu’ils sont en lecture seule.
4. Relisez l’agence, la date, la ressource, les quantités et les montants.
5. Confirmez une seule fois et attendez le message de résultat.
6. Vérifiez le nouveau statut, l’historique et les mouvements liés dans les autres modules.

**Bonne pratique.** Recherchez avant de créer, ajoutez une note compréhensible lorsqu’un motif est demandé et conservez le justificatif dans le canal prévu.

**À ne pas faire.** Ne contournez pas un statut bloquant par une seconde création. Ne considérez pas la fermeture d’une fenêtre comme une annulation. N’altérez pas un document historique signé ou archivé.

**En cas de problème.** Un bouton absent indique généralement une permission manquante, une agence différente ou un statut incompatible. Un montant ou un stock inattendu impose de relire les lignes et l’historique avant toute nouvelle validation.

**Cas pratique.** Exemple fictif : utilisez une référence de formation clairement identifiable, vérifiez l’agence et exécutez seulement l’action nécessaire. Contrôlez ensuite le statut, l’historique et, lorsqu’il existe, le document généré.

## 5.3 Factures pro forma

Depuis un prospect, utilisez « Créer une pro forma ». Vous pouvez aussi ouvrir une nouvelle pro forma depuis le module et sélectionner un client existant. Sélectionnez le véhicule ou le modèle, contrôlez la quantité et le prix HT, puis enregistrez le brouillon. Retrouvez le brouillon dans la liste et ouvrez son PDF. Renseignez une date de validité pour activer « Émettre », selon vos permissions. Une pro forma émise reste visible dans « Tous les statuts » et dans le filtre « Émise ». L’annulation est réservée aux brouillons. Depuis la fiche d’un prospect lié à un client, « Créer une vente directe » présélectionne le véhicule associé lorsqu’il est seul et éligible.

**Présentation.** Ce sous-module sert à rechercher, consulter, générer le document. Il est destiné aux utilisateurs disposant des permissions correspondantes dans l’agence active. Préparez l’identité de la ressource, les dates, références, quantités, montants et justificatifs utiles avant d’ouvrir une création.

**Navigation.** Ouvrez le module parent puis choisissez **`/proformas`**. Si l’entrée n’est pas visible, vérifiez l’agence active et faites contrôler vos habilitations ; ne réutilisez pas le compte d’un collègue.

### Consulter et rechercher

1. Ouvrez le sous-module.
2. Commencez par une recherche précise : numéro, nom, référence ou date selon l’écran.
3. Ajoutez un filtre de statut, d’agence ou de période si l’écran le propose.
4. Ouvrez la ligne recherchée et contrôlez son identité, son statut et son historique.
5. Retirez les filtres avant de conclure que l’enregistrement n’existe pas.

### Réaliser une opération autorisée

1. Vérifiez le statut actuel et les boutons réellement affichés.
2. Choisissez l’action correspondant à votre objectif : rechercher, consulter, générer le document.
3. Renseignez tous les champs marqués obligatoires. Les champs calculés, numéros et totaux sont produits par le logiciel lorsqu’ils sont en lecture seule.
4. Relisez l’agence, la date, la ressource, les quantités et les montants.
5. Confirmez une seule fois et attendez le message de résultat.
6. Vérifiez le nouveau statut, l’historique et les mouvements liés dans les autres modules.

**Bonne pratique.** Recherchez avant de créer, ajoutez une note compréhensible lorsqu’un motif est demandé et conservez le justificatif dans le canal prévu.

**À ne pas faire.** Ne contournez pas un statut bloquant par une seconde création. Ne considérez pas la fermeture d’une fenêtre comme une annulation. N’altérez pas un document historique signé ou archivé.

**En cas de problème.** Un bouton absent indique généralement une permission manquante, une agence différente ou un statut incompatible. Un montant ou un stock inattendu impose de relire les lignes et l’historique avant toute nouvelle validation.

**Cas pratique.** Exemple fictif : utilisez une référence de formation clairement identifiable, vérifiez l’agence et exécutez seulement l’action nécessaire. Contrôlez ensuite le statut, l’historique et, lorsqu’il existe, le document généré.

# 6 Showroom

Le showroom gère l’accueil physique et l’affectation commerciale en temps réel.

## 6.1 File d'accueil

**Présentation.** Ce sous-module sert à visiteur, affectation, prise en charge, clôture. Il est destiné aux utilisateurs disposant des permissions correspondantes dans l’agence active. Préparez l’identité de la ressource, les dates, références, quantités, montants et justificatifs utiles avant d’ouvrir une création.

**Navigation.** Ouvrez le module parent puis choisissez **`/showroom`**. Si l’entrée n’est pas visible, vérifiez l’agence active et faites contrôler vos habilitations ; ne réutilisez pas le compte d’un collègue.

### Consulter et rechercher

1. Ouvrez le sous-module.
2. Commencez par une recherche précise : numéro, nom, référence ou date selon l’écran.
3. Ajoutez un filtre de statut, d’agence ou de période si l’écran le propose.
4. Ouvrez la ligne recherchée et contrôlez son identité, son statut et son historique.
5. Retirez les filtres avant de conclure que l’enregistrement n’existe pas.

### Réaliser une opération autorisée

1. Vérifiez le statut actuel et les boutons réellement affichés.
2. Choisissez l’action correspondant à votre objectif. Pour prendre en charge un visiteur, sélectionnez un véhicule disponible dans l’agence avant de cliquer sur « Enregistrer ».
3. Renseignez tous les champs marqués obligatoires. Les champs calculés, numéros et totaux sont produits par le logiciel lorsqu’ils sont en lecture seule.
4. Relisez l’agence, la date, la ressource, les quantités et les montants.
5. Confirmez une seule fois et attendez le message de résultat.
6. Vérifiez le nouveau statut, l’historique et les mouvements liés dans les autres modules.

**Bonne pratique.** Recherchez avant de créer, ajoutez une note compréhensible lorsqu’un motif est demandé et conservez le justificatif dans le canal prévu.

**À ne pas faire.** Ne contournez pas un statut bloquant par une seconde création. Ne considérez pas la fermeture d’une fenêtre comme une annulation. N’altérez pas un document historique signé ou archivé.

**En cas de problème.** Un bouton absent indique généralement une permission manquante, une agence différente ou un statut incompatible. Un montant ou un stock inattendu impose de relire les lignes et l’historique avant toute nouvelle validation.

**Cas pratique.** Exemple fictif : utilisez une référence de formation clairement identifiable, vérifiez l’agence et exécutez seulement l’action nécessaire. Contrôlez ensuite le statut, l’historique et, lorsqu’il existe, le document généré.

## 6.2 Essai routier

Lorsqu’un prospect ou un client a déjà un essai en cours, le CRM et le Showroom le signalent. Un véhicule engagé dans un essai reste indisponible pour un autre départ. Depuis le CRM, ouvrez « Essai véhicule », renseignez les informations de départ et démarrez l’essai. Depuis le Showroom, attribuez un véhicule et prenez en charge la visite. Choisissez ensuite « Lancer un essai » pour un départ immédiat ou « Planifier un essai », puis « Lancer l’essai » pour démarrer un créneau réservé.

Au retour du véhicule, choisissez « Clôturer » depuis la visite dans le Showroom. Renseignez un kilométrage au moins égal à celui du départ et ajoutez les observations utiles. La confirmation clôture l’essai et passe la visite à « Terminé ». Un autre essai nécessite une nouvelle visite ou un nouveau parcours CRM.

**Présentation.** Ce sous-module sert à planifier, départ, retour, kilométrage. Il est destiné aux utilisateurs disposant des permissions correspondantes dans l’agence active. Préparez l’identité de la ressource, les dates, références, quantités, montants et justificatifs utiles avant d’ouvrir une création.

**Navigation.** Ouvrez le module parent puis choisissez **depuis une visite**. Si l’entrée n’est pas visible, vérifiez l’agence active et faites contrôler vos habilitations ; ne réutilisez pas le compte d’un collègue.

### Consulter et rechercher

1. Ouvrez le sous-module.
2. Commencez par une recherche précise : numéro, nom, référence ou date selon l’écran.
3. Ajoutez un filtre de statut, d’agence ou de période si l’écran le propose.
4. Ouvrez la ligne recherchée et contrôlez son identité, son statut et son historique.
5. Retirez les filtres avant de conclure que l’enregistrement n’existe pas.

### Réaliser une opération autorisée

1. Vérifiez le statut actuel et les boutons réellement affichés.
2. Choisissez l’action correspondant à votre objectif : planifier, départ, retour, kilométrage.
3. Renseignez tous les champs marqués obligatoires. Les champs calculés, numéros et totaux sont produits par le logiciel lorsqu’ils sont en lecture seule.
4. Relisez l’agence, la date, la ressource, les quantités et les montants.
5. Confirmez une seule fois et attendez le message de résultat.
6. Vérifiez le nouveau statut, l’historique et les mouvements liés dans les autres modules.

**Bonne pratique.** Recherchez avant de créer, ajoutez une note compréhensible lorsqu’un motif est demandé et conservez le justificatif dans le canal prévu.

**À ne pas faire.** Ne contournez pas un statut bloquant par une seconde création. Ne considérez pas la fermeture d’une fenêtre comme une annulation. N’altérez pas un document historique signé ou archivé.

**En cas de problème.** Un bouton absent indique généralement une permission manquante, une agence différente ou un statut incompatible. Un montant ou un stock inattendu impose de relire les lignes et l’historique avant toute nouvelle validation.

**Cas pratique.** Exemple fictif : utilisez une référence de formation clairement identifiable, vérifiez l’agence et exécutez seulement l’action nécessaire. Contrôlez ensuite le statut, l’historique et, lorsqu’il existe, le document généré.

# 7 Clients

La fiche Client 360 rassemble l’identité et les relations autorisées avec les opérations commerciales et après-vente.

## 7.1 Liste des clients

**Présentation.** Ce sous-module sert à créer, rechercher, filtrer, consulter. Il est destiné aux utilisateurs disposant des permissions correspondantes dans l’agence active. Préparez l’identité de la ressource, les dates, références, quantités, montants et justificatifs utiles avant d’ouvrir une création.

**Navigation.** Ouvrez le module parent puis choisissez **`/customers`**. Si l’entrée n’est pas visible, vérifiez l’agence active et faites contrôler vos habilitations ; ne réutilisez pas le compte d’un collègue.

### Consulter et rechercher

1. Ouvrez le sous-module.
2. Commencez par une recherche précise : numéro, nom, référence ou date selon l’écran.
3. Ajoutez un filtre de statut, d’agence ou de période si l’écran le propose.
4. Ouvrez la ligne recherchée et contrôlez son identité, son statut et son historique.
5. Retirez les filtres avant de conclure que l’enregistrement n’existe pas.

### Réaliser une opération autorisée

1. Vérifiez le statut actuel et les boutons réellement affichés.
2. Choisissez l’action correspondant à votre objectif : créer, rechercher, filtrer, consulter.
3. Renseignez tous les champs marqués obligatoires. Les champs calculés, numéros et totaux sont produits par le logiciel lorsqu’ils sont en lecture seule.
4. Relisez l’agence, la date, la ressource, les quantités et les montants.
5. Confirmez une seule fois et attendez le message de résultat.
6. Vérifiez le nouveau statut, l’historique et les mouvements liés dans les autres modules.

**Bonne pratique.** Recherchez avant de créer, ajoutez une note compréhensible lorsqu’un motif est demandé et conservez le justificatif dans le canal prévu.

**À ne pas faire.** Ne contournez pas un statut bloquant par une seconde création. Ne considérez pas la fermeture d’une fenêtre comme une annulation. N’altérez pas un document historique signé ou archivé.

**En cas de problème.** Un bouton absent indique généralement une permission manquante, une agence différente ou un statut incompatible. Un montant ou un stock inattendu impose de relire les lignes et l’historique avant toute nouvelle validation.

**Cas pratique.** Exemple fictif : utilisez une référence de formation clairement identifiable, vérifiez l’agence et exécutez seulement l’action nécessaire. Contrôlez ensuite le statut, l’historique et, lorsqu’il existe, le document généré.

## 7.2 Fiche Client 360

**Présentation.** Ce sous-module sert à identité, relations, historique, documents. Il est destiné aux utilisateurs disposant des permissions correspondantes dans l’agence active. Préparez l’identité de la ressource, les dates, références, quantités, montants et justificatifs utiles avant d’ouvrir une création.

**Navigation.** Ouvrez le module parent puis choisissez **`/customers/:id`**. Si l’entrée n’est pas visible, vérifiez l’agence active et faites contrôler vos habilitations ; ne réutilisez pas le compte d’un collègue.

### Consulter et rechercher

1. Ouvrez le sous-module.
2. Commencez par une recherche précise : numéro, nom, référence ou date selon l’écran.
3. Ajoutez un filtre de statut, d’agence ou de période si l’écran le propose.
4. Ouvrez la ligne recherchée et contrôlez son identité, son statut et son historique.
5. Retirez les filtres avant de conclure que l’enregistrement n’existe pas.

### Réaliser une opération autorisée

1. Vérifiez le statut actuel et les boutons réellement affichés.
2. Choisissez l’action correspondant à votre objectif : identité, relations, historique, documents.
3. Renseignez tous les champs marqués obligatoires. Les champs calculés, numéros et totaux sont produits par le logiciel lorsqu’ils sont en lecture seule.
4. Relisez l’agence, la date, la ressource, les quantités et les montants.
5. Confirmez une seule fois et attendez le message de résultat.
6. Vérifiez le nouveau statut, l’historique et les mouvements liés dans les autres modules.

**Bonne pratique.** Recherchez avant de créer, ajoutez une note compréhensible lorsqu’un motif est demandé et conservez le justificatif dans le canal prévu.

**À ne pas faire.** Ne contournez pas un statut bloquant par une seconde création. Ne considérez pas la fermeture d’une fenêtre comme une annulation. N’altérez pas un document historique signé ou archivé.

**En cas de problème.** Un bouton absent indique généralement une permission manquante, une agence différente ou un statut incompatible. Un montant ou un stock inattendu impose de relire les lignes et l’historique avant toute nouvelle validation.

**Cas pratique.** Exemple fictif : utilisez une référence de formation clairement identifiable, vérifiez l’agence et exécutez seulement l’action nécessaire. Contrôlez ensuite le statut, l’historique et, lorsqu’il existe, le document généré.

# 8 Véhicules

Le stock véhicules distingue les véhicules neufs, occasions, modèles commandables, emplacements et états logistiques.

## 8.1 Stock VN et VO

Appliquez les filtres puis ouvrez « Inventaire PDF » pour imprimer tous leurs résultats. Une vignette individuelle ou une illustration identifiée accompagne les renseignements de chaque véhicule. Pour un changement de statut, choisissez le nouveau statut dans la fiche et renseignez le champ « Motif ».

**Présentation.** Ce sous-module sert à créer, filtrer, localiser, transférer, suivre. Il est destiné aux utilisateurs disposant des permissions correspondantes dans l’agence active. Préparez l’identité de la ressource, les dates, références, quantités, montants et justificatifs utiles avant d’ouvrir une création.

**Navigation.** Ouvrez le module parent puis choisissez **`/vehicles`**. Si l’entrée n’est pas visible, vérifiez l’agence active et faites contrôler vos habilitations ; ne réutilisez pas le compte d’un collègue.

### Consulter et rechercher

1. Ouvrez le sous-module.
2. Commencez par une recherche précise : numéro, nom, référence ou date selon l’écran.
3. Ajoutez un filtre de statut, d’agence ou de période si l’écran le propose.
4. Ouvrez la ligne recherchée et contrôlez son identité, son statut et son historique.
5. Retirez les filtres avant de conclure que l’enregistrement n’existe pas.

### Réaliser une opération autorisée

1. Vérifiez le statut actuel et les boutons réellement affichés.
2. Choisissez l’action correspondant à votre objectif : créer, filtrer, localiser, transférer, suivre.
3. Renseignez tous les champs marqués obligatoires. Les champs calculés, numéros et totaux sont produits par le logiciel lorsqu’ils sont en lecture seule.
4. Relisez l’agence, la date, la ressource, les quantités et les montants.
5. Confirmez une seule fois et attendez le message de résultat.
6. Vérifiez le nouveau statut, l’historique et les mouvements liés dans les autres modules.

**Bonne pratique.** Recherchez avant de créer, ajoutez une note compréhensible lorsqu’un motif est demandé et conservez le justificatif dans le canal prévu.

**À ne pas faire.** Ne contournez pas un statut bloquant par une seconde création. Ne considérez pas la fermeture d’une fenêtre comme une annulation. N’altérez pas un document historique signé ou archivé.

**En cas de problème.** Un bouton absent indique généralement une permission manquante, une agence différente ou un statut incompatible. Un montant ou un stock inattendu impose de relire les lignes et l’historique avant toute nouvelle validation.

**Cas pratique.** Exemple fictif : utilisez une référence de formation clairement identifiable, vérifiez l’agence et exécutez seulement l’action nécessaire. Contrôlez ensuite le statut, l’historique et, lorsqu’il existe, le document généré.

## 8.2 Modèles sur commande

**Présentation.** Ce sous-module sert à modèle, commande, réception partielle. Il est destiné aux utilisateurs disposant des permissions correspondantes dans l’agence active. Préparez l’identité de la ressource, les dates, références, quantités, montants et justificatifs utiles avant d’ouvrir une création.

**Navigation.** Ouvrez le module parent puis choisissez **`/vehicles?section=models`**. Si l’entrée n’est pas visible, vérifiez l’agence active et faites contrôler vos habilitations ; ne réutilisez pas le compte d’un collègue.

### Consulter et rechercher

1. Ouvrez le sous-module.
2. Commencez par une recherche précise : numéro, nom, référence ou date selon l’écran.
3. Ajoutez un filtre de statut, d’agence ou de période si l’écran le propose.
4. Ouvrez la ligne recherchée et contrôlez son identité, son statut et son historique.
5. Retirez les filtres avant de conclure que l’enregistrement n’existe pas.

### Réaliser une opération autorisée

1. Vérifiez le statut actuel et les boutons réellement affichés.
2. Choisissez l’action correspondant à votre objectif : modèle, commande, réception partielle.
3. Renseignez tous les champs marqués obligatoires. Les champs calculés, numéros et totaux sont produits par le logiciel lorsqu’ils sont en lecture seule.
4. Relisez l’agence, la date, la ressource, les quantités et les montants.
5. Confirmez une seule fois et attendez le message de résultat.
6. Vérifiez le nouveau statut, l’historique et les mouvements liés dans les autres modules.

**Bonne pratique.** Recherchez avant de créer, ajoutez une note compréhensible lorsqu’un motif est demandé et conservez le justificatif dans le canal prévu.

**À ne pas faire.** Ne contournez pas un statut bloquant par une seconde création. Ne considérez pas la fermeture d’une fenêtre comme une annulation. N’altérez pas un document historique signé ou archivé.

**En cas de problème.** Un bouton absent indique généralement une permission manquante, une agence différente ou un statut incompatible. Un montant ou un stock inattendu impose de relire les lignes et l’historique avant toute nouvelle validation.

**Cas pratique.** Exemple fictif : utilisez une référence de formation clairement identifiable, vérifiez l’agence et exécutez seulement l’action nécessaire. Contrôlez ensuite le statut, l’historique et, lorsqu’il existe, le document généré.

## 8.3 Fiche véhicule

La fiche A4 reprend les caractéristiques enregistrées et les photos propres au véhicule. Une image proposée par le catalogue ou associée à la commande porte la légende « Illustration du modèle » lorsqu’elle remplace une photo propre.

**Présentation.** Ce sous-module sert à statuts, prix, photos, historique, documents. Il est destiné aux utilisateurs disposant des permissions correspondantes dans l’agence active. Préparez l’identité de la ressource, les dates, références, quantités, montants et justificatifs utiles avant d’ouvrir une création.

**Navigation.** Ouvrez le module parent puis choisissez **`/vehicles/:id`**. Si l’entrée n’est pas visible, vérifiez l’agence active et faites contrôler vos habilitations ; ne réutilisez pas le compte d’un collègue.

### Consulter et rechercher

1. Ouvrez le sous-module.
2. Commencez par une recherche précise : numéro, nom, référence ou date selon l’écran.
3. Ajoutez un filtre de statut, d’agence ou de période si l’écran le propose.
4. Ouvrez la ligne recherchée et contrôlez son identité, son statut et son historique.
5. Retirez les filtres avant de conclure que l’enregistrement n’existe pas.

### Réaliser une opération autorisée

1. Vérifiez le statut actuel et les boutons réellement affichés.
2. Choisissez l’action correspondant à votre objectif : statuts, prix, photos, historique, documents.
3. Renseignez tous les champs marqués obligatoires. Les champs calculés, numéros et totaux sont produits par le logiciel lorsqu’ils sont en lecture seule.
4. Relisez l’agence, la date, la ressource, les quantités et les montants.
5. Confirmez une seule fois et attendez le message de résultat.
6. Vérifiez le nouveau statut, l’historique et les mouvements liés dans les autres modules.

**Bonne pratique.** Recherchez avant de créer, ajoutez une note compréhensible lorsqu’un motif est demandé et conservez le justificatif dans le canal prévu.

**À ne pas faire.** Ne contournez pas un statut bloquant par une seconde création. Ne considérez pas la fermeture d’une fenêtre comme une annulation. N’altérez pas un document historique signé ou archivé.

**En cas de problème.** Un bouton absent indique généralement une permission manquante, une agence différente ou un statut incompatible. Un montant ou un stock inattendu impose de relire les lignes et l’historique avant toute nouvelle validation.

**Cas pratique.** Exemple fictif : utilisez une référence de formation clairement identifiable, vérifiez l’agence et exécutez seulement l’action nécessaire. Contrôlez ensuite le statut, l’historique et, lorsqu’il existe, le document généré.

# 9 Ventes

Le domaine Ventes transforme une offre acceptée en vente traçable, avec fiscalité, garantie et préparation de livraison.

## 9.1 Liste des ventes

**Présentation.** Ce sous-module sert à créer, rechercher, suivre, annuler si permis. Il est destiné aux utilisateurs disposant des permissions correspondantes dans l’agence active. Préparez l’identité de la ressource, les dates, références, quantités, montants et justificatifs utiles avant d’ouvrir une création.

**Navigation.** Ouvrez le module parent puis choisissez **`/sales`**. Si l’entrée n’est pas visible, vérifiez l’agence active et faites contrôler vos habilitations ; ne réutilisez pas le compte d’un collègue.

### Consulter et rechercher

1. Ouvrez le sous-module.
2. Commencez par une recherche précise : numéro, nom, référence ou date selon l’écran.
3. Ajoutez un filtre de statut, d’agence ou de période si l’écran le propose.
4. Ouvrez la ligne recherchée et contrôlez son identité, son statut et son historique.
5. Retirez les filtres avant de conclure que l’enregistrement n’existe pas.

### Réaliser une opération autorisée

1. Vérifiez le statut actuel et les boutons réellement affichés.
2. Choisissez l’action correspondant à votre objectif : créer, rechercher, suivre, annuler si permis.
3. Renseignez tous les champs marqués obligatoires. Les champs calculés, numéros et totaux sont produits par le logiciel lorsqu’ils sont en lecture seule.
4. Relisez l’agence, la date, la ressource, les quantités et les montants.
5. Confirmez une seule fois et attendez le message de résultat.
6. Vérifiez le nouveau statut, l’historique et les mouvements liés dans les autres modules.

**Bonne pratique.** Recherchez avant de créer, ajoutez une note compréhensible lorsqu’un motif est demandé et conservez le justificatif dans le canal prévu.

**À ne pas faire.** Ne contournez pas un statut bloquant par une seconde création. Ne considérez pas la fermeture d’une fenêtre comme une annulation. N’altérez pas un document historique signé ou archivé.

**En cas de problème.** Un bouton absent indique généralement une permission manquante, une agence différente ou un statut incompatible. Un montant ou un stock inattendu impose de relire les lignes et l’historique avant toute nouvelle validation.

**Cas pratique.** Exemple fictif : utilisez une référence de formation clairement identifiable, vérifiez l’agence et exécutez seulement l’action nécessaire. Contrôlez ensuite le statut, l’historique et, lorsqu’il existe, le document généré.

## 9.2 Devis véhicules

**Présentation.** Ce sous-module sert à consulter, transformer. Il est destiné aux utilisateurs disposant des permissions correspondantes dans l’agence active. Préparez l’identité de la ressource, les dates, références, quantités, montants et justificatifs utiles avant d’ouvrir une création.

**Navigation.** Ouvrez le module parent puis choisissez **`/sales/quotations`**. Si l’entrée n’est pas visible, vérifiez l’agence active et faites contrôler vos habilitations ; ne réutilisez pas le compte d’un collègue.

### Consulter et rechercher

1. Ouvrez le sous-module.
2. Commencez par une recherche précise : numéro, nom, référence ou date selon l’écran.
3. Ajoutez un filtre de statut, d’agence ou de période si l’écran le propose.
4. Ouvrez la ligne recherchée et contrôlez son identité, son statut et son historique.
5. Retirez les filtres avant de conclure que l’enregistrement n’existe pas.

### Réaliser une opération autorisée

1. Vérifiez le statut actuel et les boutons réellement affichés.
2. Choisissez l’action correspondant à votre objectif : consulter, transformer.
3. Renseignez tous les champs marqués obligatoires. Les champs calculés, numéros et totaux sont produits par le logiciel lorsqu’ils sont en lecture seule.
4. Relisez l’agence, la date, la ressource, les quantités et les montants.
5. Confirmez une seule fois et attendez le message de résultat.
6. Vérifiez le nouveau statut, l’historique et les mouvements liés dans les autres modules.

**Bonne pratique.** Recherchez avant de créer, ajoutez une note compréhensible lorsqu’un motif est demandé et conservez le justificatif dans le canal prévu.

**À ne pas faire.** Ne contournez pas un statut bloquant par une seconde création. Ne considérez pas la fermeture d’une fenêtre comme une annulation. N’altérez pas un document historique signé ou archivé.

**En cas de problème.** Un bouton absent indique généralement une permission manquante, une agence différente ou un statut incompatible. Un montant ou un stock inattendu impose de relire les lignes et l’historique avant toute nouvelle validation.

**Cas pratique.** Exemple fictif : utilisez une référence de formation clairement identifiable, vérifiez l’agence et exécutez seulement l’action nécessaire. Contrôlez ensuite le statut, l’historique et, lorsqu’il existe, le document généré.

## 9.3 Fiche vente

**Présentation.** Ce sous-module sert à fiscalité, garantie, facture, préparation. Il est destiné aux utilisateurs disposant des permissions correspondantes dans l’agence active. Préparez l’identité de la ressource, les dates, références, quantités, montants et justificatifs utiles avant d’ouvrir une création.

**Navigation.** Ouvrez le module parent puis choisissez **`/sales/:id`**. Si l’entrée n’est pas visible, vérifiez l’agence active et faites contrôler vos habilitations ; ne réutilisez pas le compte d’un collègue.

### Consulter et rechercher

1. Ouvrez le sous-module.
2. Commencez par une recherche précise : numéro, nom, référence ou date selon l’écran.
3. Ajoutez un filtre de statut, d’agence ou de période si l’écran le propose.
4. Ouvrez la ligne recherchée et contrôlez son identité, son statut et son historique.
5. Retirez les filtres avant de conclure que l’enregistrement n’existe pas.

### Réaliser une opération autorisée

1. Vérifiez le statut actuel et les boutons réellement affichés.
2. Choisissez l’action correspondant à votre objectif : fiscalité, garantie, facture, préparation.
3. Renseignez tous les champs marqués obligatoires. Les champs calculés, numéros et totaux sont produits par le logiciel lorsqu’ils sont en lecture seule.
4. Relisez l’agence, la date, la ressource, les quantités et les montants.
5. Confirmez une seule fois et attendez le message de résultat.
6. Vérifiez le nouveau statut, l’historique et les mouvements liés dans les autres modules.

**Bonne pratique.** Recherchez avant de créer, ajoutez une note compréhensible lorsqu’un motif est demandé et conservez le justificatif dans le canal prévu.

**À ne pas faire.** Ne contournez pas un statut bloquant par une seconde création. Ne considérez pas la fermeture d’une fenêtre comme une annulation. N’altérez pas un document historique signé ou archivé.

**En cas de problème.** Un bouton absent indique généralement une permission manquante, une agence différente ou un statut incompatible. Un montant ou un stock inattendu impose de relire les lignes et l’historique avant toute nouvelle validation.

**Cas pratique.** Exemple fictif : utilisez une référence de formation clairement identifiable, vérifiez l’agence et exécutez seulement l’action nécessaire. Contrôlez ensuite le statut, l’historique et, lorsqu’il existe, le document généré.

# 10 Livraisons

La livraison contrôle la préparation, les autorisations et la remise physique. Elle ne se déduit jamais du seul statut d’une facture.

## 10.1 Planning des livraisons

**Présentation.** Ce sous-module sert à planifier, filtrer, consulter. Il est destiné aux utilisateurs disposant des permissions correspondantes dans l’agence active. Préparez l’identité de la ressource, les dates, références, quantités, montants et justificatifs utiles avant d’ouvrir une création.

**Navigation.** Ouvrez le module parent puis choisissez **`/deliveries`**. Si l’entrée n’est pas visible, vérifiez l’agence active et faites contrôler vos habilitations ; ne réutilisez pas le compte d’un collègue.

### Consulter et rechercher

1. Ouvrez le sous-module.
2. Commencez par une recherche précise : numéro, nom, référence ou date selon l’écran.
3. Ajoutez un filtre de statut, d’agence ou de période si l’écran le propose.
4. Ouvrez la ligne recherchée et contrôlez son identité, son statut et son historique.
5. Retirez les filtres avant de conclure que l’enregistrement n’existe pas.

### Réaliser une opération autorisée

1. Vérifiez le statut actuel et les boutons réellement affichés.
2. Choisissez l’action correspondant à votre objectif : planifier, filtrer, consulter.
3. Renseignez tous les champs marqués obligatoires. Les champs calculés, numéros et totaux sont produits par le logiciel lorsqu’ils sont en lecture seule.
4. Relisez l’agence, la date, la ressource, les quantités et les montants.
5. Confirmez une seule fois et attendez le message de résultat.
6. Vérifiez le nouveau statut, l’historique et les mouvements liés dans les autres modules.

**Bonne pratique.** Recherchez avant de créer, ajoutez une note compréhensible lorsqu’un motif est demandé et conservez le justificatif dans le canal prévu.

**À ne pas faire.** Ne contournez pas un statut bloquant par une seconde création. Ne considérez pas la fermeture d’une fenêtre comme une annulation. N’altérez pas un document historique signé ou archivé.

**En cas de problème.** Un bouton absent indique généralement une permission manquante, une agence différente ou un statut incompatible. Un montant ou un stock inattendu impose de relire les lignes et l’historique avant toute nouvelle validation.

**Cas pratique.** Exemple fictif : utilisez une référence de formation clairement identifiable, vérifiez l’agence et exécutez seulement l’action nécessaire. Contrôlez ensuite le statut, l’historique et, lorsqu’il existe, le document généré.

## 10.2 Dossier de livraison

**Présentation.** Ce sous-module sert à checklist, services, autorisation, remise. Il est destiné aux utilisateurs disposant des permissions correspondantes dans l’agence active. Préparez l’identité de la ressource, les dates, références, quantités, montants et justificatifs utiles avant d’ouvrir une création.

**Navigation.** Ouvrez le module parent puis choisissez **`/deliveries/:id`**. Si l’entrée n’est pas visible, vérifiez l’agence active et faites contrôler vos habilitations ; ne réutilisez pas le compte d’un collègue.

### Consulter et rechercher

1. Ouvrez le sous-module.
2. Commencez par une recherche précise : numéro, nom, référence ou date selon l’écran.
3. Ajoutez un filtre de statut, d’agence ou de période si l’écran le propose.
4. Ouvrez la ligne recherchée et contrôlez son identité, son statut et son historique.
5. Retirez les filtres avant de conclure que l’enregistrement n’existe pas.

### Réaliser une opération autorisée

1. Vérifiez le statut actuel et les boutons réellement affichés.
2. Choisissez l’action correspondant à votre objectif : checklist, services, autorisation, remise.
3. Renseignez tous les champs marqués obligatoires. Les champs calculés, numéros et totaux sont produits par le logiciel lorsqu’ils sont en lecture seule.
4. Relisez l’agence, la date, la ressource, les quantités et les montants.
5. Confirmez une seule fois et attendez le message de résultat.
6. Vérifiez le nouveau statut, l’historique et les mouvements liés dans les autres modules.

**Bonne pratique.** Recherchez avant de créer, ajoutez une note compréhensible lorsqu’un motif est demandé et conservez le justificatif dans le canal prévu.

**À ne pas faire.** Ne contournez pas un statut bloquant par une seconde création. Ne considérez pas la fermeture d’une fenêtre comme une annulation. N’altérez pas un document historique signé ou archivé.

**En cas de problème.** Un bouton absent indique généralement une permission manquante, une agence différente ou un statut incompatible. Un montant ou un stock inattendu impose de relire les lignes et l’historique avant toute nouvelle validation.

**Cas pratique.** Exemple fictif : utilisez une référence de formation clairement identifiable, vérifiez l’agence et exécutez seulement l’action nécessaire. Contrôlez ensuite le statut, l’historique et, lorsqu’il existe, le document généré.

## 10.3 Retour après livraison

**Présentation.** Ce sous-module sert à demande, résolution financière, réception physique. Il est destiné aux utilisateurs disposant des permissions correspondantes dans l’agence active. Préparez l’identité de la ressource, les dates, références, quantités, montants et justificatifs utiles avant d’ouvrir une création.

**Navigation.** Ouvrez le module parent puis choisissez **`/vehicle-returns/:id`**. Si l’entrée n’est pas visible, vérifiez l’agence active et faites contrôler vos habilitations ; ne réutilisez pas le compte d’un collègue.

### Consulter et rechercher

1. Ouvrez le sous-module.
2. Commencez par une recherche précise : numéro, nom, référence ou date selon l’écran.
3. Ajoutez un filtre de statut, d’agence ou de période si l’écran le propose.
4. Ouvrez la ligne recherchée et contrôlez son identité, son statut et son historique.
5. Retirez les filtres avant de conclure que l’enregistrement n’existe pas.

### Réaliser une opération autorisée

1. Vérifiez le statut actuel et les boutons réellement affichés.
2. Choisissez l’action correspondant à votre objectif : demande, résolution financière, réception physique.
3. Renseignez tous les champs marqués obligatoires. Les champs calculés, numéros et totaux sont produits par le logiciel lorsqu’ils sont en lecture seule.
4. Relisez l’agence, la date, la ressource, les quantités et les montants.
5. Confirmez une seule fois et attendez le message de résultat.
6. Vérifiez le nouveau statut, l’historique et les mouvements liés dans les autres modules.

**Bonne pratique.** Recherchez avant de créer, ajoutez une note compréhensible lorsqu’un motif est demandé et conservez le justificatif dans le canal prévu.

**À ne pas faire.** Ne contournez pas un statut bloquant par une seconde création. Ne considérez pas la fermeture d’une fenêtre comme une annulation. N’altérez pas un document historique signé ou archivé.

**En cas de problème.** Un bouton absent indique généralement une permission manquante, une agence différente ou un statut incompatible. Un montant ou un stock inattendu impose de relire les lignes et l’historique avant toute nouvelle validation.

**Cas pratique.** Exemple fictif : utilisez une référence de formation clairement identifiable, vérifiez l’agence et exécutez seulement l’action nécessaire. Contrôlez ensuite le statut, l’historique et, lorsqu’il existe, le document généré.

# 11 SAV

Le SAV couvre la réception, le diagnostic, le devis, l’ordre de réparation, les pièces, le pointage, le contrôle qualité, la facture et la restitution.

## 11.1 Tableau de bord SAV

**Présentation.** Ce sous-module sert à diagnostics, devis, OR, planning, journal, reporting. Il est destiné aux utilisateurs disposant des permissions correspondantes dans l’agence active. Préparez l’identité de la ressource, les dates, références, quantités, montants et justificatifs utiles avant d’ouvrir une création.

**Navigation.** Ouvrez le module parent puis choisissez **`/service`**. Si l’entrée n’est pas visible, vérifiez l’agence active et faites contrôler vos habilitations ; ne réutilisez pas le compte d’un collègue.

### Consulter et rechercher

1. Ouvrez le sous-module.
2. Commencez par une recherche précise : numéro, nom, référence ou date selon l’écran.
3. Ajoutez un filtre de statut, d’agence ou de période si l’écran le propose.
4. Ouvrez la ligne recherchée et contrôlez son identité, son statut et son historique.
5. Retirez les filtres avant de conclure que l’enregistrement n’existe pas.

### Réaliser une opération autorisée

1. Vérifiez le statut actuel et les boutons réellement affichés.
2. Choisissez l’action correspondant à votre objectif : diagnostics, devis, OR, planning, journal, reporting.
3. Renseignez tous les champs marqués obligatoires. Les champs calculés, numéros et totaux sont produits par le logiciel lorsqu’ils sont en lecture seule.
4. Relisez l’agence, la date, la ressource, les quantités et les montants.
5. Confirmez une seule fois et attendez le message de résultat.
6. Vérifiez le nouveau statut, l’historique et les mouvements liés dans les autres modules.

**Bonne pratique.** Recherchez avant de créer, ajoutez une note compréhensible lorsqu’un motif est demandé et conservez le justificatif dans le canal prévu.

**À ne pas faire.** Ne contournez pas un statut bloquant par une seconde création. Ne considérez pas la fermeture d’une fenêtre comme une annulation. N’altérez pas un document historique signé ou archivé.

**En cas de problème.** Un bouton absent indique généralement une permission manquante, une agence différente ou un statut incompatible. Un montant ou un stock inattendu impose de relire les lignes et l’historique avant toute nouvelle validation.

**Cas pratique.** Exemple fictif : utilisez une référence de formation clairement identifiable, vérifiez l’agence et exécutez seulement l’action nécessaire. Contrôlez ensuite le statut, l’historique et, lorsqu’il existe, le document généré.

## 11.2 Diagnostic gratuit ou payant

Dans le chiffrage d’une pièce, choisissez un montant HT en FCFA ou un pourcentage pour la remise de ligne. Lorsque les frais du diagnostic payant sont déductibles, leur déduction est calculée séparément sur le montant de réparation éligible.

**Présentation.** Ce sous-module sert à ouvrir, tarifer, finaliser, facturer, clôturer. Il est destiné aux utilisateurs disposant des permissions correspondantes dans l’agence active. Préparez l’identité de la ressource, les dates, références, quantités, montants et justificatifs utiles avant d’ouvrir une création.

**Navigation.** Ouvrez le module parent puis choisissez **onglet Diagnostics**. Si l’entrée n’est pas visible, vérifiez l’agence active et faites contrôler vos habilitations ; ne réutilisez pas le compte d’un collègue.

### Consulter et rechercher

1. Ouvrez le sous-module.
2. Commencez par une recherche précise : numéro, nom, référence ou date selon l’écran.
3. Ajoutez un filtre de statut, d’agence ou de période si l’écran le propose.
4. Ouvrez la ligne recherchée et contrôlez son identité, son statut et son historique.
5. Retirez les filtres avant de conclure que l’enregistrement n’existe pas.

### Réaliser une opération autorisée

1. Vérifiez le statut actuel et les boutons réellement affichés.
2. Choisissez l’action correspondant à votre objectif : ouvrir, tarifer, finaliser, facturer, clôturer.
3. Renseignez tous les champs marqués obligatoires. Les champs calculés, numéros et totaux sont produits par le logiciel lorsqu’ils sont en lecture seule.
4. Relisez l’agence, la date, la ressource, les quantités et les montants.
5. Confirmez une seule fois et attendez le message de résultat.
6. Vérifiez le nouveau statut, l’historique et les mouvements liés dans les autres modules.

**Bonne pratique.** Recherchez avant de créer, ajoutez une note compréhensible lorsqu’un motif est demandé et conservez le justificatif dans le canal prévu.

**À ne pas faire.** Ne contournez pas un statut bloquant par une seconde création. Ne considérez pas la fermeture d’une fenêtre comme une annulation. N’altérez pas un document historique signé ou archivé.

**En cas de problème.** Un bouton absent indique généralement une permission manquante, une agence différente ou un statut incompatible. Un montant ou un stock inattendu impose de relire les lignes et l’historique avant toute nouvelle validation.

**Cas pratique.** Exemple fictif : utilisez une référence de formation clairement identifiable, vérifiez l’agence et exécutez seulement l’action nécessaire. Contrôlez ensuite le statut, l’historique et, lorsqu’il existe, le document généré.

## 11.3 Devis SAV

À l’émission, vous pouvez ajouter une remise globale après les remises de ligne. Contrôlez le net HT, la TVA et la déduction des frais de diagnostic avant d’enregistrer l’acceptation du client. L’acceptation conserve les montants du devis et les transmet à l’ordre de réparation.

**Présentation.** Ce sous-module sert à chiffrer, émettre, accepter ou refuser. Il est destiné aux utilisateurs disposant des permissions correspondantes dans l’agence active. Préparez l’identité de la ressource, les dates, références, quantités, montants et justificatifs utiles avant d’ouvrir une création.

**Navigation.** Ouvrez le module parent puis choisissez **onglet Devis SAV**. Si l’entrée n’est pas visible, vérifiez l’agence active et faites contrôler vos habilitations ; ne réutilisez pas le compte d’un collègue.

### Consulter et rechercher

1. Ouvrez le sous-module.
2. Commencez par une recherche précise : numéro, nom, référence ou date selon l’écran.
3. Ajoutez un filtre de statut, d’agence ou de période si l’écran le propose.
4. Ouvrez la ligne recherchée et contrôlez son identité, son statut et son historique.
5. Retirez les filtres avant de conclure que l’enregistrement n’existe pas.

### Réaliser une opération autorisée

1. Vérifiez le statut actuel et les boutons réellement affichés.
2. Choisissez l’action correspondant à votre objectif : chiffrer, émettre, accepter ou refuser.
3. Renseignez tous les champs marqués obligatoires. Les champs calculés, numéros et totaux sont produits par le logiciel lorsqu’ils sont en lecture seule.
4. Relisez l’agence, la date, la ressource, les quantités et les montants.
5. Confirmez une seule fois et attendez le message de résultat.
6. Vérifiez le nouveau statut, l’historique et les mouvements liés dans les autres modules.

**Bonne pratique.** Recherchez avant de créer, ajoutez une note compréhensible lorsqu’un motif est demandé et conservez le justificatif dans le canal prévu.

**À ne pas faire.** Ne contournez pas un statut bloquant par une seconde création. Ne considérez pas la fermeture d’une fenêtre comme une annulation. N’altérez pas un document historique signé ou archivé.

**En cas de problème.** Un bouton absent indique généralement une permission manquante, une agence différente ou un statut incompatible. Un montant ou un stock inattendu impose de relire les lignes et l’historique avant toute nouvelle validation.

**Cas pratique.** Exemple fictif : utilisez une référence de formation clairement identifiable, vérifiez l’agence et exécutez seulement l’action nécessaire. Contrôlez ensuite le statut, l’historique et, lorsqu’il existe, le document généré.

## 11.4 Ordre de réparation

Pendant les travaux, un utilisateur habilité à facturer l’ordre de réparation peut enregistrer une remise commerciale supplémentaire avec un motif. Choisissez une ligne réellement facturable ou toutes les lignes, puis un montant ou un pourcentage. La facture reprend cette remise. Le devis accepté reste consultable avec ses montants d’origine.

**Présentation.** Ce sous-module sert à réception, diagnostic, travaux, contrôle, facture, remise. Il est destiné aux utilisateurs disposant des permissions correspondantes dans l’agence active. Préparez l’identité de la ressource, les dates, références, quantités, montants et justificatifs utiles avant d’ouvrir une création.

**Navigation.** Ouvrez le module parent puis choisissez **`/service/repair-orders/:id`**. Si l’entrée n’est pas visible, vérifiez l’agence active et faites contrôler vos habilitations ; ne réutilisez pas le compte d’un collègue.

### Consulter et rechercher

1. Ouvrez le sous-module.
2. Commencez par une recherche précise : numéro, nom, référence ou date selon l’écran.
3. Ajoutez un filtre de statut, d’agence ou de période si l’écran le propose.
4. Ouvrez la ligne recherchée et contrôlez son identité, son statut et son historique.
5. Retirez les filtres avant de conclure que l’enregistrement n’existe pas.

### Réaliser une opération autorisée

1. Vérifiez le statut actuel et les boutons réellement affichés.
2. Choisissez l’action correspondant à votre objectif : réception, diagnostic, travaux, contrôle, facture, remise.
3. Renseignez tous les champs marqués obligatoires. Les champs calculés, numéros et totaux sont produits par le logiciel lorsqu’ils sont en lecture seule.
4. Relisez l’agence, la date, la ressource, les quantités et les montants.
5. Confirmez une seule fois et attendez le message de résultat.
6. Vérifiez le nouveau statut, l’historique et les mouvements liés dans les autres modules.

**Bonne pratique.** Recherchez avant de créer, ajoutez une note compréhensible lorsqu’un motif est demandé et conservez le justificatif dans le canal prévu.

**À ne pas faire.** Ne contournez pas un statut bloquant par une seconde création. Ne considérez pas la fermeture d’une fenêtre comme une annulation. N’altérez pas un document historique signé ou archivé.

**En cas de problème.** Un bouton absent indique généralement une permission manquante, une agence différente ou un statut incompatible. Un montant ou un stock inattendu impose de relire les lignes et l’historique avant toute nouvelle validation.

**Cas pratique.** Exemple fictif : utilisez une référence de formation clairement identifiable, vérifiez l’agence et exécutez seulement l’action nécessaire. Contrôlez ensuite le statut, l’historique et, lorsqu’il existe, le document généré.

## 11.5 Techniciens et pointage

**Présentation.** Ce sous-module sert à équipe, intervention, démarrage, pause, fin. Il est destiné aux utilisateurs disposant des permissions correspondantes dans l’agence active. Préparez l’identité de la ressource, les dates, références, quantités, montants et justificatifs utiles avant d’ouvrir une création.

**Navigation.** Ouvrez le module parent puis choisissez **fiche OR**. Si l’entrée n’est pas visible, vérifiez l’agence active et faites contrôler vos habilitations ; ne réutilisez pas le compte d’un collègue.

### Consulter et rechercher

1. Ouvrez le sous-module.
2. Commencez par une recherche précise : numéro, nom, référence ou date selon l’écran.
3. Ajoutez un filtre de statut, d’agence ou de période si l’écran le propose.
4. Ouvrez la ligne recherchée et contrôlez son identité, son statut et son historique.
5. Retirez les filtres avant de conclure que l’enregistrement n’existe pas.

### Réaliser une opération autorisée

1. Vérifiez le statut actuel et les boutons réellement affichés.
2. Choisissez l’action correspondant à votre objectif : équipe, intervention, démarrage, pause, fin.
3. Renseignez tous les champs marqués obligatoires. Les champs calculés, numéros et totaux sont produits par le logiciel lorsqu’ils sont en lecture seule.
4. Relisez l’agence, la date, la ressource, les quantités et les montants.
5. Confirmez une seule fois et attendez le message de résultat.
6. Vérifiez le nouveau statut, l’historique et les mouvements liés dans les autres modules.

**Bonne pratique.** Recherchez avant de créer, ajoutez une note compréhensible lorsqu’un motif est demandé et conservez le justificatif dans le canal prévu.

**À ne pas faire.** Ne contournez pas un statut bloquant par une seconde création. Ne considérez pas la fermeture d’une fenêtre comme une annulation. N’altérez pas un document historique signé ou archivé.

**En cas de problème.** Un bouton absent indique généralement une permission manquante, une agence différente ou un statut incompatible. Un montant ou un stock inattendu impose de relire les lignes et l’historique avant toute nouvelle validation.

**Cas pratique.** Exemple fictif : utilisez une référence de formation clairement identifiable, vérifiez l’agence et exécutez seulement l’action nécessaire. Contrôlez ensuite le statut, l’historique et, lorsqu’il existe, le document généré.

## 11.6 Garantie

**Présentation.** Ce sous-module sert à décision, ventilation, créance constructeur. Il est destiné aux utilisateurs disposant des permissions correspondantes dans l’agence active. Préparez l’identité de la ressource, les dates, références, quantités, montants et justificatifs utiles avant d’ouvrir une création.

**Navigation.** Ouvrez le module parent puis choisissez **fiche OR et reporting**. Si l’entrée n’est pas visible, vérifiez l’agence active et faites contrôler vos habilitations ; ne réutilisez pas le compte d’un collègue.

### Consulter et rechercher

1. Ouvrez le sous-module.
2. Commencez par une recherche précise : numéro, nom, référence ou date selon l’écran.
3. Ajoutez un filtre de statut, d’agence ou de période si l’écran le propose.
4. Ouvrez la ligne recherchée et contrôlez son identité, son statut et son historique.
5. Retirez les filtres avant de conclure que l’enregistrement n’existe pas.

### Réaliser une opération autorisée

1. Vérifiez le statut actuel et les boutons réellement affichés.
2. Choisissez l’action correspondant à votre objectif : décision, ventilation, créance constructeur.
3. Renseignez tous les champs marqués obligatoires. Les champs calculés, numéros et totaux sont produits par le logiciel lorsqu’ils sont en lecture seule.
4. Relisez l’agence, la date, la ressource, les quantités et les montants.
5. Confirmez une seule fois et attendez le message de résultat.
6. Vérifiez le nouveau statut, l’historique et les mouvements liés dans les autres modules.

**Bonne pratique.** Recherchez avant de créer, ajoutez une note compréhensible lorsqu’un motif est demandé et conservez le justificatif dans le canal prévu.

**À ne pas faire.** Ne contournez pas un statut bloquant par une seconde création. Ne considérez pas la fermeture d’une fenêtre comme une annulation. N’altérez pas un document historique signé ou archivé.

**En cas de problème.** Un bouton absent indique généralement une permission manquante, une agence différente ou un statut incompatible. Un montant ou un stock inattendu impose de relire les lignes et l’historique avant toute nouvelle validation.

**Cas pratique.** Exemple fictif : utilisez une référence de formation clairement identifiable, vérifiez l’agence et exécutez seulement l’action nécessaire. Contrôlez ensuite le statut, l’historique et, lorsqu’il existe, le document généré.

## 11.7 Caisse de transit et journal

**Présentation.** Ce sous-module sert à confirmer, suivre sans confondre avec la caisse finale. Il est destiné aux utilisateurs disposant des permissions correspondantes dans l’agence active. Préparez l’identité de la ressource, les dates, références, quantités, montants et justificatifs utiles avant d’ouvrir une création.

**Navigation.** Ouvrez le module parent puis choisissez **onglets SAV**. Si l’entrée n’est pas visible, vérifiez l’agence active et faites contrôler vos habilitations ; ne réutilisez pas le compte d’un collègue.

### Consulter et rechercher

1. Ouvrez le sous-module.
2. Commencez par une recherche précise : numéro, nom, référence ou date selon l’écran.
3. Ajoutez un filtre de statut, d’agence ou de période si l’écran le propose.
4. Ouvrez la ligne recherchée et contrôlez son identité, son statut et son historique.
5. Retirez les filtres avant de conclure que l’enregistrement n’existe pas.

### Réaliser une opération autorisée

1. Vérifiez le statut actuel et les boutons réellement affichés.
2. Choisissez l’action correspondant à votre objectif : confirmer, suivre sans confondre avec la caisse finale.
3. Renseignez tous les champs marqués obligatoires. Les champs calculés, numéros et totaux sont produits par le logiciel lorsqu’ils sont en lecture seule.
4. Relisez l’agence, la date, la ressource, les quantités et les montants.
5. Confirmez une seule fois et attendez le message de résultat.
6. Vérifiez le nouveau statut, l’historique et les mouvements liés dans les autres modules.

**Bonne pratique.** Recherchez avant de créer, ajoutez une note compréhensible lorsqu’un motif est demandé et conservez le justificatif dans le canal prévu.

**À ne pas faire.** Ne contournez pas un statut bloquant par une seconde création. Ne considérez pas la fermeture d’une fenêtre comme une annulation. N’altérez pas un document historique signé ou archivé.

**En cas de problème.** Un bouton absent indique généralement une permission manquante, une agence différente ou un statut incompatible. Un montant ou un stock inattendu impose de relire les lignes et l’historique avant toute nouvelle validation.

**Cas pratique.** Exemple fictif : utilisez une référence de formation clairement identifiable, vérifiez l’agence et exécutez seulement l’action nécessaire. Contrôlez ensuite le statut, l’historique et, lorsqu’il existe, le document généré.

# 12 Pièces

Le magasin relie catalogue, stock, demandes internes, devis clients, achats, réceptions, réservations, livraisons et retours.

## 12.1 Catalogue et stock

**Présentation.** Ce sous-module sert à créer, rechercher, disponibilité, inventaire. Il est destiné aux utilisateurs disposant des permissions correspondantes dans l’agence active. Préparez l’identité de la ressource, les dates, références, quantités, montants et justificatifs utiles avant d’ouvrir une création.

**Navigation.** Ouvrez le module parent puis choisissez **`/parts`**. Si l’entrée n’est pas visible, vérifiez l’agence active et faites contrôler vos habilitations ; ne réutilisez pas le compte d’un collègue.

### Consulter et rechercher

1. Ouvrez le sous-module.
2. Commencez par une recherche précise : numéro, nom, référence ou date selon l’écran.
3. Ajoutez un filtre de statut, d’agence ou de période si l’écran le propose.
4. Ouvrez la ligne recherchée et contrôlez son identité, son statut et son historique.
5. Retirez les filtres avant de conclure que l’enregistrement n’existe pas.

### Réaliser une opération autorisée

1. Vérifiez le statut actuel et les boutons réellement affichés.
2. Choisissez l’action correspondant à votre objectif : créer, rechercher, disponibilité, inventaire.
3. Renseignez tous les champs marqués obligatoires. Les champs calculés, numéros et totaux sont produits par le logiciel lorsqu’ils sont en lecture seule.
4. Relisez l’agence, la date, la ressource, les quantités et les montants.
5. Confirmez une seule fois et attendez le message de résultat.
6. Vérifiez le nouveau statut, l’historique et les mouvements liés dans les autres modules.

**Bonne pratique.** Recherchez avant de créer, ajoutez une note compréhensible lorsqu’un motif est demandé et conservez le justificatif dans le canal prévu.

**À ne pas faire.** Ne contournez pas un statut bloquant par une seconde création. Ne considérez pas la fermeture d’une fenêtre comme une annulation. N’altérez pas un document historique signé ou archivé.

**En cas de problème.** Un bouton absent indique généralement une permission manquante, une agence différente ou un statut incompatible. Un montant ou un stock inattendu impose de relire les lignes et l’historique avant toute nouvelle validation.

**Cas pratique.** Exemple fictif : utilisez une référence de formation clairement identifiable, vérifiez l’agence et exécutez seulement l’action nécessaire. Contrôlez ensuite le statut, l’historique et, lorsqu’il existe, le document généré.

## 12.2 Devis commerciaux

Pour chaque pièce, choisissez un montant HT ou un pourcentage de remise. La remise globale s’applique au net issu des remises de ligne. Vérifiez le devis final avant de l’émettre et avant d’enregistrer son acceptation.

**Présentation.** Ce sous-module sert à créer, émettre, accepter, refuser, imprimer. Il est destiné aux utilisateurs disposant des permissions correspondantes dans l’agence active. Préparez l’identité de la ressource, les dates, références, quantités, montants et justificatifs utiles avant d’ouvrir une création.

**Navigation.** Ouvrez le module parent puis choisissez **onglet Devis pièces**. Si l’entrée n’est pas visible, vérifiez l’agence active et faites contrôler vos habilitations ; ne réutilisez pas le compte d’un collègue.

### Consulter et rechercher

1. Ouvrez le sous-module.
2. Commencez par une recherche précise : numéro, nom, référence ou date selon l’écran.
3. Ajoutez un filtre de statut, d’agence ou de période si l’écran le propose.
4. Ouvrez la ligne recherchée et contrôlez son identité, son statut et son historique.
5. Retirez les filtres avant de conclure que l’enregistrement n’existe pas.

### Réaliser une opération autorisée

1. Vérifiez le statut actuel et les boutons réellement affichés.
2. Choisissez l’action correspondant à votre objectif : créer, émettre, accepter, refuser, imprimer.
3. Renseignez tous les champs marqués obligatoires. Les champs calculés, numéros et totaux sont produits par le logiciel lorsqu’ils sont en lecture seule.
4. Relisez l’agence, la date, la ressource, les quantités et les montants.
5. Confirmez une seule fois et attendez le message de résultat.
6. Vérifiez le nouveau statut, l’historique et les mouvements liés dans les autres modules.

**Bonne pratique.** Recherchez avant de créer, ajoutez une note compréhensible lorsqu’un motif est demandé et conservez le justificatif dans le canal prévu.

**À ne pas faire.** Ne contournez pas un statut bloquant par une seconde création. Ne considérez pas la fermeture d’une fenêtre comme une annulation. N’altérez pas un document historique signé ou archivé.

**En cas de problème.** Un bouton absent indique généralement une permission manquante, une agence différente ou un statut incompatible. Un montant ou un stock inattendu impose de relire les lignes et l’historique avant toute nouvelle validation.

**Cas pratique.** Exemple fictif : utilisez une référence de formation clairement identifiable, vérifiez l’agence et exécutez seulement l’action nécessaire. Contrôlez ensuite le statut, l’historique et, lorsqu’il existe, le document généré.

## 12.3 Commandes clients

**Présentation.** Ce sous-module sert à réserver, livrer partiellement, suivre le reliquat. Il est destiné aux utilisateurs disposant des permissions correspondantes dans l’agence active. Préparez l’identité de la ressource, les dates, références, quantités, montants et justificatifs utiles avant d’ouvrir une création.

**Navigation.** Ouvrez le module parent puis choisissez **devis accepté**. Si l’entrée n’est pas visible, vérifiez l’agence active et faites contrôler vos habilitations ; ne réutilisez pas le compte d’un collègue.

### Consulter et rechercher

1. Ouvrez le sous-module.
2. Commencez par une recherche précise : numéro, nom, référence ou date selon l’écran.
3. Ajoutez un filtre de statut, d’agence ou de période si l’écran le propose.
4. Ouvrez la ligne recherchée et contrôlez son identité, son statut et son historique.
5. Retirez les filtres avant de conclure que l’enregistrement n’existe pas.

### Réaliser une opération autorisée

1. Vérifiez le statut actuel et les boutons réellement affichés.
2. Choisissez l’action correspondant à votre objectif : réserver, livrer partiellement, suivre le reliquat.
3. Renseignez tous les champs marqués obligatoires. Les champs calculés, numéros et totaux sont produits par le logiciel lorsqu’ils sont en lecture seule.
4. Relisez l’agence, la date, la ressource, les quantités et les montants.
5. Confirmez une seule fois et attendez le message de résultat.
6. Vérifiez le nouveau statut, l’historique et les mouvements liés dans les autres modules.

**Bonne pratique.** Recherchez avant de créer, ajoutez une note compréhensible lorsqu’un motif est demandé et conservez le justificatif dans le canal prévu.

**À ne pas faire.** Ne contournez pas un statut bloquant par une seconde création. Ne considérez pas la fermeture d’une fenêtre comme une annulation. N’altérez pas un document historique signé ou archivé.

**En cas de problème.** Un bouton absent indique généralement une permission manquante, une agence différente ou un statut incompatible. Un montant ou un stock inattendu impose de relire les lignes et l’historique avant toute nouvelle validation.

**Cas pratique.** Exemple fictif : utilisez une référence de formation clairement identifiable, vérifiez l’agence et exécutez seulement l’action nécessaire. Contrôlez ensuite le statut, l’historique et, lorsqu’il existe, le document généré.

## 12.4 Ventes directes

Les remises d’une ligne sont appliquées avant la remise globale, puis la TVA est calculée sur le net HT. Vérifiez les lignes et les montants avant d’utiliser « Réserver et facturer ». La facture présente les remises appliquées.

**Présentation.** Ce sous-module sert à panier, facture, sortie autorisée. Il est destiné aux utilisateurs disposant des permissions correspondantes dans l’agence active. Préparez l’identité de la ressource, les dates, références, quantités, montants et justificatifs utiles avant d’ouvrir une création.

**Navigation.** Ouvrez le module parent puis choisissez **onglet Ventes**. Si l’entrée n’est pas visible, vérifiez l’agence active et faites contrôler vos habilitations ; ne réutilisez pas le compte d’un collègue.

### Consulter et rechercher

1. Ouvrez le sous-module.
2. Commencez par une recherche précise : numéro, nom, référence ou date selon l’écran.
3. Ajoutez un filtre de statut, d’agence ou de période si l’écran le propose.
4. Ouvrez la ligne recherchée et contrôlez son identité, son statut et son historique.
5. Retirez les filtres avant de conclure que l’enregistrement n’existe pas.

### Réaliser une opération autorisée

1. Vérifiez le statut actuel et les boutons réellement affichés.
2. Choisissez l’action correspondant à votre objectif : panier, facture, sortie autorisée.
3. Renseignez tous les champs marqués obligatoires. Les champs calculés, numéros et totaux sont produits par le logiciel lorsqu’ils sont en lecture seule.
4. Relisez l’agence, la date, la ressource, les quantités et les montants.
5. Confirmez une seule fois et attendez le message de résultat.
6. Vérifiez le nouveau statut, l’historique et les mouvements liés dans les autres modules.

**Bonne pratique.** Recherchez avant de créer, ajoutez une note compréhensible lorsqu’un motif est demandé et conservez le justificatif dans le canal prévu.

**À ne pas faire.** Ne contournez pas un statut bloquant par une seconde création. Ne considérez pas la fermeture d’une fenêtre comme une annulation. N’altérez pas un document historique signé ou archivé.

**En cas de problème.** Un bouton absent indique généralement une permission manquante, une agence différente ou un statut incompatible. Un montant ou un stock inattendu impose de relire les lignes et l’historique avant toute nouvelle validation.

**Cas pratique.** Exemple fictif : utilisez une référence de formation clairement identifiable, vérifiez l’agence et exécutez seulement l’action nécessaire. Contrôlez ensuite le statut, l’historique et, lorsqu’il existe, le document généré.

## 12.5 Demandes internes

**Présentation.** Ce sous-module sert à préparer, remettre, consommer, retourner. Il est destiné aux utilisateurs disposant des permissions correspondantes dans l’agence active. Préparez l’identité de la ressource, les dates, références, quantités, montants et justificatifs utiles avant d’ouvrir une création.

**Navigation.** Ouvrez le module parent puis choisissez **`/parts/repair-orders`**. Si l’entrée n’est pas visible, vérifiez l’agence active et faites contrôler vos habilitations ; ne réutilisez pas le compte d’un collègue.

### Consulter et rechercher

1. Ouvrez le sous-module.
2. Commencez par une recherche précise : numéro, nom, référence ou date selon l’écran.
3. Ajoutez un filtre de statut, d’agence ou de période si l’écran le propose.
4. Ouvrez la ligne recherchée et contrôlez son identité, son statut et son historique.
5. Retirez les filtres avant de conclure que l’enregistrement n’existe pas.

### Réaliser une opération autorisée

1. Vérifiez le statut actuel et les boutons réellement affichés.
2. Choisissez l’action correspondant à votre objectif : préparer, remettre, consommer, retourner.
3. Renseignez tous les champs marqués obligatoires. Les champs calculés, numéros et totaux sont produits par le logiciel lorsqu’ils sont en lecture seule.
4. Relisez l’agence, la date, la ressource, les quantités et les montants.
5. Confirmez une seule fois et attendez le message de résultat.
6. Vérifiez le nouveau statut, l’historique et les mouvements liés dans les autres modules.

**Bonne pratique.** Recherchez avant de créer, ajoutez une note compréhensible lorsqu’un motif est demandé et conservez le justificatif dans le canal prévu.

**À ne pas faire.** Ne contournez pas un statut bloquant par une seconde création. Ne considérez pas la fermeture d’une fenêtre comme une annulation. N’altérez pas un document historique signé ou archivé.

**En cas de problème.** Un bouton absent indique généralement une permission manquante, une agence différente ou un statut incompatible. Un montant ou un stock inattendu impose de relire les lignes et l’historique avant toute nouvelle validation.

**Cas pratique.** Exemple fictif : utilisez une référence de formation clairement identifiable, vérifiez l’agence et exécutez seulement l’action nécessaire. Contrôlez ensuite le statut, l’historique et, lorsqu’il existe, le document généré.

## 12.6 Fournisseurs et commandes

**Présentation.** Ce sous-module sert à fournisseur, commande, approbation, réception. Il est destiné aux utilisateurs disposant des permissions correspondantes dans l’agence active. Préparez l’identité de la ressource, les dates, références, quantités, montants et justificatifs utiles avant d’ouvrir une création.

**Navigation.** Ouvrez le module parent puis choisissez **onglets Achats**. Si l’entrée n’est pas visible, vérifiez l’agence active et faites contrôler vos habilitations ; ne réutilisez pas le compte d’un collègue.

### Consulter et rechercher

1. Ouvrez le sous-module.
2. Commencez par une recherche précise : numéro, nom, référence ou date selon l’écran.
3. Ajoutez un filtre de statut, d’agence ou de période si l’écran le propose.
4. Ouvrez la ligne recherchée et contrôlez son identité, son statut et son historique.
5. Retirez les filtres avant de conclure que l’enregistrement n’existe pas.

### Réaliser une opération autorisée

1. Vérifiez le statut actuel et les boutons réellement affichés.
2. Choisissez l’action correspondant à votre objectif : fournisseur, commande, approbation, réception.
3. Renseignez tous les champs marqués obligatoires. Les champs calculés, numéros et totaux sont produits par le logiciel lorsqu’ils sont en lecture seule.
4. Relisez l’agence, la date, la ressource, les quantités et les montants.
5. Confirmez une seule fois et attendez le message de résultat.
6. Vérifiez le nouveau statut, l’historique et les mouvements liés dans les autres modules.

**Bonne pratique.** Recherchez avant de créer, ajoutez une note compréhensible lorsqu’un motif est demandé et conservez le justificatif dans le canal prévu.

**À ne pas faire.** Ne contournez pas un statut bloquant par une seconde création. Ne considérez pas la fermeture d’une fenêtre comme une annulation. N’altérez pas un document historique signé ou archivé.

**En cas de problème.** Un bouton absent indique généralement une permission manquante, une agence différente ou un statut incompatible. Un montant ou un stock inattendu impose de relire les lignes et l’historique avant toute nouvelle validation.

**Cas pratique.** Exemple fictif : utilisez une référence de formation clairement identifiable, vérifiez l’agence et exécutez seulement l’action nécessaire. Contrôlez ensuite le statut, l’historique et, lorsqu’il existe, le document généré.

## 12.7 Achats directs et urgents

**Présentation.** Ce sous-module sert à créer, financer, réceptionner, solder. Il est destiné aux utilisateurs disposant des permissions correspondantes dans l’agence active. Préparez l’identité de la ressource, les dates, références, quantités, montants et justificatifs utiles avant d’ouvrir une création.

**Navigation.** Ouvrez le module parent puis choisissez **onglet dédié**. Si l’entrée n’est pas visible, vérifiez l’agence active et faites contrôler vos habilitations ; ne réutilisez pas le compte d’un collègue.

### Consulter et rechercher

1. Ouvrez le sous-module.
2. Commencez par une recherche précise : numéro, nom, référence ou date selon l’écran.
3. Ajoutez un filtre de statut, d’agence ou de période si l’écran le propose.
4. Ouvrez la ligne recherchée et contrôlez son identité, son statut et son historique.
5. Retirez les filtres avant de conclure que l’enregistrement n’existe pas.

### Réaliser une opération autorisée

1. Vérifiez le statut actuel et les boutons réellement affichés.
2. Choisissez l’action correspondant à votre objectif : créer, financer, réceptionner, solder.
3. Renseignez tous les champs marqués obligatoires. Les champs calculés, numéros et totaux sont produits par le logiciel lorsqu’ils sont en lecture seule.
4. Relisez l’agence, la date, la ressource, les quantités et les montants.
5. Confirmez une seule fois et attendez le message de résultat.
6. Vérifiez le nouveau statut, l’historique et les mouvements liés dans les autres modules.

**Bonne pratique.** Recherchez avant de créer, ajoutez une note compréhensible lorsqu’un motif est demandé et conservez le justificatif dans le canal prévu.

**À ne pas faire.** Ne contournez pas un statut bloquant par une seconde création. Ne considérez pas la fermeture d’une fenêtre comme une annulation. N’altérez pas un document historique signé ou archivé.

**En cas de problème.** Un bouton absent indique généralement une permission manquante, une agence différente ou un statut incompatible. Un montant ou un stock inattendu impose de relire les lignes et l’historique avant toute nouvelle validation.

**Cas pratique.** Exemple fictif : utilisez une référence de formation clairement identifiable, vérifiez l’agence et exécutez seulement l’action nécessaire. Contrôlez ensuite le statut, l’historique et, lorsqu’il existe, le document généré.

## 12.8 Factures fournisseurs

**Présentation.** Ce sous-module sert à soumettre, valider, rejeter, consulter le solde. Il est destiné aux utilisateurs disposant des permissions correspondantes dans l’agence active. Préparez l’identité de la ressource, les dates, références, quantités, montants et justificatifs utiles avant d’ouvrir une création.

**Navigation.** Ouvrez le module parent puis choisissez **onglet dédié**. Si l’entrée n’est pas visible, vérifiez l’agence active et faites contrôler vos habilitations ; ne réutilisez pas le compte d’un collègue.

### Consulter et rechercher

1. Ouvrez le sous-module.
2. Commencez par une recherche précise : numéro, nom, référence ou date selon l’écran.
3. Ajoutez un filtre de statut, d’agence ou de période si l’écran le propose.
4. Ouvrez la ligne recherchée et contrôlez son identité, son statut et son historique.
5. Retirez les filtres avant de conclure que l’enregistrement n’existe pas.

### Réaliser une opération autorisée

1. Vérifiez le statut actuel et les boutons réellement affichés.
2. Choisissez l’action correspondant à votre objectif : soumettre, valider, rejeter, consulter le solde.
3. Renseignez tous les champs marqués obligatoires. Les champs calculés, numéros et totaux sont produits par le logiciel lorsqu’ils sont en lecture seule.
4. Relisez l’agence, la date, la ressource, les quantités et les montants.
5. Confirmez une seule fois et attendez le message de résultat.
6. Vérifiez le nouveau statut, l’historique et les mouvements liés dans les autres modules.

**Bonne pratique.** Recherchez avant de créer, ajoutez une note compréhensible lorsqu’un motif est demandé et conservez le justificatif dans le canal prévu.

**À ne pas faire.** Ne contournez pas un statut bloquant par une seconde création. Ne considérez pas la fermeture d’une fenêtre comme une annulation. N’altérez pas un document historique signé ou archivé.

**En cas de problème.** Un bouton absent indique généralement une permission manquante, une agence différente ou un statut incompatible. Un montant ou un stock inattendu impose de relire les lignes et l’historique avant toute nouvelle validation.

**Cas pratique.** Exemple fictif : utilisez une référence de formation clairement identifiable, vérifiez l’agence et exécutez seulement l’action nécessaire. Contrôlez ensuite le statut, l’historique et, lorsqu’il existe, le document généré.

# 13 Facturation

La facturation établit ce qui est dû. L’encaissement enregistre ce qui a réellement été payé ; ce sont deux événements distincts.

## 13.1 Factures clients

**Présentation.** Ce sous-module sert à rechercher, consulter, émettre, annuler si permis. Il est destiné aux utilisateurs disposant des permissions correspondantes dans l’agence active. Préparez l’identité de la ressource, les dates, références, quantités, montants et justificatifs utiles avant d’ouvrir une création.

**Navigation.** Ouvrez le module parent puis choisissez **`/billing`**. Si l’entrée n’est pas visible, vérifiez l’agence active et faites contrôler vos habilitations ; ne réutilisez pas le compte d’un collègue.

### Consulter et rechercher

1. Ouvrez le sous-module.
2. Commencez par une recherche précise : numéro, nom, référence ou date selon l’écran.
3. Ajoutez un filtre de statut, d’agence ou de période si l’écran le propose.
4. Ouvrez la ligne recherchée et contrôlez son identité, son statut et son historique.
5. Retirez les filtres avant de conclure que l’enregistrement n’existe pas.

### Réaliser une opération autorisée

1. Vérifiez le statut actuel et les boutons réellement affichés.
2. Choisissez l’action correspondant à votre objectif : rechercher, consulter, émettre, annuler si permis.
3. Renseignez tous les champs marqués obligatoires. Les champs calculés, numéros et totaux sont produits par le logiciel lorsqu’ils sont en lecture seule.
4. Relisez l’agence, la date, la ressource, les quantités et les montants.
5. Confirmez une seule fois et attendez le message de résultat.
6. Vérifiez le nouveau statut, l’historique et les mouvements liés dans les autres modules.

**Bonne pratique.** Recherchez avant de créer, ajoutez une note compréhensible lorsqu’un motif est demandé et conservez le justificatif dans le canal prévu.

**À ne pas faire.** Ne contournez pas un statut bloquant par une seconde création. Ne considérez pas la fermeture d’une fenêtre comme une annulation. N’altérez pas un document historique signé ou archivé.

**En cas de problème.** Un bouton absent indique généralement une permission manquante, une agence différente ou un statut incompatible. Un montant ou un stock inattendu impose de relire les lignes et l’historique avant toute nouvelle validation.

**Cas pratique.** Exemple fictif : utilisez une référence de formation clairement identifiable, vérifiez l’agence et exécutez seulement l’action nécessaire. Contrôlez ensuite le statut, l’historique et, lorsqu’il existe, le document généré.

## 13.2 Détail d'une facture

**Présentation.** Ce sous-module sert à lignes, TVA, règlements, avoirs, PDF. Il est destiné aux utilisateurs disposant des permissions correspondantes dans l’agence active. Préparez l’identité de la ressource, les dates, références, quantités, montants et justificatifs utiles avant d’ouvrir une création.

**Navigation.** Ouvrez le module parent puis choisissez **`/billing/:id`**. Si l’entrée n’est pas visible, vérifiez l’agence active et faites contrôler vos habilitations ; ne réutilisez pas le compte d’un collègue.

### Consulter et rechercher

1. Ouvrez le sous-module.
2. Commencez par une recherche précise : numéro, nom, référence ou date selon l’écran.
3. Ajoutez un filtre de statut, d’agence ou de période si l’écran le propose.
4. Ouvrez la ligne recherchée et contrôlez son identité, son statut et son historique.
5. Retirez les filtres avant de conclure que l’enregistrement n’existe pas.

### Réaliser une opération autorisée

1. Vérifiez le statut actuel et les boutons réellement affichés.
2. Choisissez l’action correspondant à votre objectif : lignes, TVA, règlements, avoirs, PDF.
3. Renseignez tous les champs marqués obligatoires. Les champs calculés, numéros et totaux sont produits par le logiciel lorsqu’ils sont en lecture seule.
4. Relisez l’agence, la date, la ressource, les quantités et les montants.
5. Confirmez une seule fois et attendez le message de résultat.
6. Vérifiez le nouveau statut, l’historique et les mouvements liés dans les autres modules.

**Bonne pratique.** Recherchez avant de créer, ajoutez une note compréhensible lorsqu’un motif est demandé et conservez le justificatif dans le canal prévu.

**À ne pas faire.** Ne contournez pas un statut bloquant par une seconde création. Ne considérez pas la fermeture d’une fenêtre comme une annulation. N’altérez pas un document historique signé ou archivé.

**En cas de problème.** Un bouton absent indique généralement une permission manquante, une agence différente ou un statut incompatible. Un montant ou un stock inattendu impose de relire les lignes et l’historique avant toute nouvelle validation.

**Cas pratique.** Exemple fictif : utilisez une référence de formation clairement identifiable, vérifiez l’agence et exécutez seulement l’action nécessaire. Contrôlez ensuite le statut, l’historique et, lorsqu’il existe, le document généré.

## 13.3 Encaissements

Dans « Encaisser », choisissez le moyen de paiement et le compte destinataire. Déposez, si nécessaire, le justificatif dans la zone prévue ou utilisez « Sélectionner un fichier ». Les formats PDF, PNG et JPEG sont acceptés jusqu’à 15 Mo. Vous pouvez retirer ou remplacer le fichier avant de valider. Le formulaire indique si le moyen de paiement choisi exige un justificatif.

**Présentation.** Ce sous-module sert à enregistrer un règlement, contrôler le solde. Il est destiné aux utilisateurs disposant des permissions correspondantes dans l’agence active. Préparez l’identité de la ressource, les dates, références, quantités, montants et justificatifs utiles avant d’ouvrir une création.

**Navigation.** Ouvrez le module parent puis choisissez **facturation et trésorerie**. Si l’entrée n’est pas visible, vérifiez l’agence active et faites contrôler vos habilitations ; ne réutilisez pas le compte d’un collègue.

### Consulter et rechercher

1. Ouvrez le sous-module.
2. Commencez par une recherche précise : numéro, nom, référence ou date selon l’écran.
3. Ajoutez un filtre de statut, d’agence ou de période si l’écran le propose.
4. Ouvrez la ligne recherchée et contrôlez son identité, son statut et son historique.
5. Retirez les filtres avant de conclure que l’enregistrement n’existe pas.

### Réaliser une opération autorisée

1. Vérifiez le statut actuel et les boutons réellement affichés.
2. Choisissez l’action correspondant à votre objectif : enregistrer un règlement, contrôler le solde.
3. Renseignez tous les champs marqués obligatoires. Les champs calculés, numéros et totaux sont produits par le logiciel lorsqu’ils sont en lecture seule.
4. Relisez l’agence, la date, la ressource, les quantités et les montants.
5. Confirmez une seule fois et attendez le message de résultat.
6. Vérifiez le nouveau statut, l’historique et les mouvements liés dans les autres modules.

**Bonne pratique.** Recherchez avant de créer, ajoutez une note compréhensible lorsqu’un motif est demandé et conservez le justificatif dans le canal prévu.

**À ne pas faire.** Ne contournez pas un statut bloquant par une seconde création. Ne considérez pas la fermeture d’une fenêtre comme une annulation. N’altérez pas un document historique signé ou archivé.

**En cas de problème.** Un bouton absent indique généralement une permission manquante, une agence différente ou un statut incompatible. Un montant ou un stock inattendu impose de relire les lignes et l’historique avant toute nouvelle validation.

**Cas pratique.** Exemple fictif : utilisez une référence de formation clairement identifiable, vérifiez l’agence et exécutez seulement l’action nécessaire. Contrôlez ensuite le statut, l’historique et, lorsqu’il existe, le document généré.

# 14 Trésorerie

La trésorerie décrit les fonds disponibles et leurs mouvements réels dans les caisses et comptes bancaires.

## 14.1 Tableau financier

**Présentation.** Ce sous-module sert à soldes, flux, alertes. Il est destiné aux utilisateurs disposant des permissions correspondantes dans l’agence active. Préparez l’identité de la ressource, les dates, références, quantités, montants et justificatifs utiles avant d’ouvrir une création.

**Navigation.** Ouvrez le module parent puis choisissez **`/treasury`**. Si l’entrée n’est pas visible, vérifiez l’agence active et faites contrôler vos habilitations ; ne réutilisez pas le compte d’un collègue.

### Consulter et rechercher

1. Ouvrez le sous-module.
2. Commencez par une recherche précise : numéro, nom, référence ou date selon l’écran.
3. Ajoutez un filtre de statut, d’agence ou de période si l’écran le propose.
4. Ouvrez la ligne recherchée et contrôlez son identité, son statut et son historique.
5. Retirez les filtres avant de conclure que l’enregistrement n’existe pas.

### Réaliser une opération autorisée

1. Vérifiez le statut actuel et les boutons réellement affichés.
2. Choisissez l’action correspondant à votre objectif : soldes, flux, alertes.
3. Renseignez tous les champs marqués obligatoires. Les champs calculés, numéros et totaux sont produits par le logiciel lorsqu’ils sont en lecture seule.
4. Relisez l’agence, la date, la ressource, les quantités et les montants.
5. Confirmez une seule fois et attendez le message de résultat.
6. Vérifiez le nouveau statut, l’historique et les mouvements liés dans les autres modules.

**Bonne pratique.** Recherchez avant de créer, ajoutez une note compréhensible lorsqu’un motif est demandé et conservez le justificatif dans le canal prévu.

**À ne pas faire.** Ne contournez pas un statut bloquant par une seconde création. Ne considérez pas la fermeture d’une fenêtre comme une annulation. N’altérez pas un document historique signé ou archivé.

**En cas de problème.** Un bouton absent indique généralement une permission manquante, une agence différente ou un statut incompatible. Un montant ou un stock inattendu impose de relire les lignes et l’historique avant toute nouvelle validation.

**Cas pratique.** Exemple fictif : utilisez une référence de formation clairement identifiable, vérifiez l’agence et exécutez seulement l’action nécessaire. Contrôlez ensuite le statut, l’historique et, lorsqu’il existe, le document généré.

## 14.2 Opérations

**Présentation.** Ce sous-module sert à entrée, sortie, transfert, contrepassation. Il est destiné aux utilisateurs disposant des permissions correspondantes dans l’agence active. Préparez l’identité de la ressource, les dates, références, quantités, montants et justificatifs utiles avant d’ouvrir une création.

**Navigation.** Ouvrez le module parent puis choisissez **`/treasury/operations`**. Si l’entrée n’est pas visible, vérifiez l’agence active et faites contrôler vos habilitations ; ne réutilisez pas le compte d’un collègue.

### Consulter et rechercher

1. Ouvrez le sous-module.
2. Commencez par une recherche précise : numéro, nom, référence ou date selon l’écran.
3. Ajoutez un filtre de statut, d’agence ou de période si l’écran le propose.
4. Ouvrez la ligne recherchée et contrôlez son identité, son statut et son historique.
5. Retirez les filtres avant de conclure que l’enregistrement n’existe pas.

### Réaliser une opération autorisée

1. Vérifiez le statut actuel et les boutons réellement affichés.
2. Choisissez l’action correspondant à votre objectif : entrée, sortie, transfert, contrepassation.
3. Renseignez tous les champs marqués obligatoires. Les champs calculés, numéros et totaux sont produits par le logiciel lorsqu’ils sont en lecture seule.
4. Relisez l’agence, la date, la ressource, les quantités et les montants.
5. Confirmez une seule fois et attendez le message de résultat.
6. Vérifiez le nouveau statut, l’historique et les mouvements liés dans les autres modules.

**Bonne pratique.** Recherchez avant de créer, ajoutez une note compréhensible lorsqu’un motif est demandé et conservez le justificatif dans le canal prévu.

**À ne pas faire.** Ne contournez pas un statut bloquant par une seconde création. Ne considérez pas la fermeture d’une fenêtre comme une annulation. N’altérez pas un document historique signé ou archivé.

**En cas de problème.** Un bouton absent indique généralement une permission manquante, une agence différente ou un statut incompatible. Un montant ou un stock inattendu impose de relire les lignes et l’historique avant toute nouvelle validation.

**Cas pratique.** Exemple fictif : utilisez une référence de formation clairement identifiable, vérifiez l’agence et exécutez seulement l’action nécessaire. Contrôlez ensuite le statut, l’historique et, lorsqu’il existe, le document généré.

## 14.3 Engagements et couverture

**Présentation.** Ce sous-module sert à budget, réservation, disponibilité. Il est destiné aux utilisateurs disposant des permissions correspondantes dans l’agence active. Préparez l’identité de la ressource, les dates, références, quantités, montants et justificatifs utiles avant d’ouvrir une création.

**Navigation.** Ouvrez le module parent puis choisissez **`/treasury/commitments`**. Si l’entrée n’est pas visible, vérifiez l’agence active et faites contrôler vos habilitations ; ne réutilisez pas le compte d’un collègue.

### Consulter et rechercher

1. Ouvrez le sous-module.
2. Commencez par une recherche précise : numéro, nom, référence ou date selon l’écran.
3. Ajoutez un filtre de statut, d’agence ou de période si l’écran le propose.
4. Ouvrez la ligne recherchée et contrôlez son identité, son statut et son historique.
5. Retirez les filtres avant de conclure que l’enregistrement n’existe pas.

### Réaliser une opération autorisée

1. Vérifiez le statut actuel et les boutons réellement affichés.
2. Choisissez l’action correspondant à votre objectif : budget, réservation, disponibilité.
3. Renseignez tous les champs marqués obligatoires. Les champs calculés, numéros et totaux sont produits par le logiciel lorsqu’ils sont en lecture seule.
4. Relisez l’agence, la date, la ressource, les quantités et les montants.
5. Confirmez une seule fois et attendez le message de résultat.
6. Vérifiez le nouveau statut, l’historique et les mouvements liés dans les autres modules.

**Bonne pratique.** Recherchez avant de créer, ajoutez une note compréhensible lorsqu’un motif est demandé et conservez le justificatif dans le canal prévu.

**À ne pas faire.** Ne contournez pas un statut bloquant par une seconde création. Ne considérez pas la fermeture d’une fenêtre comme une annulation. N’altérez pas un document historique signé ou archivé.

**En cas de problème.** Un bouton absent indique généralement une permission manquante, une agence différente ou un statut incompatible. Un montant ou un stock inattendu impose de relire les lignes et l’historique avant toute nouvelle validation.

**Cas pratique.** Exemple fictif : utilisez une référence de formation clairement identifiable, vérifiez l’agence et exécutez seulement l’action nécessaire. Contrôlez ensuite le statut, l’historique et, lorsqu’il existe, le document généré.

## 14.4 Rapprochement bancaire

**Présentation.** Ce sous-module sert à importer, rapprocher, traiter les écarts. Il est destiné aux utilisateurs disposant des permissions correspondantes dans l’agence active. Préparez l’identité de la ressource, les dates, références, quantités, montants et justificatifs utiles avant d’ouvrir une création.

**Navigation.** Ouvrez le module parent puis choisissez **`/treasury/reconciliation`**. Si l’entrée n’est pas visible, vérifiez l’agence active et faites contrôler vos habilitations ; ne réutilisez pas le compte d’un collègue.

### Consulter et rechercher

1. Ouvrez le sous-module.
2. Commencez par une recherche précise : numéro, nom, référence ou date selon l’écran.
3. Ajoutez un filtre de statut, d’agence ou de période si l’écran le propose.
4. Ouvrez la ligne recherchée et contrôlez son identité, son statut et son historique.
5. Retirez les filtres avant de conclure que l’enregistrement n’existe pas.

### Réaliser une opération autorisée

1. Vérifiez le statut actuel et les boutons réellement affichés.
2. Choisissez l’action correspondant à votre objectif : importer, rapprocher, traiter les écarts.
3. Renseignez tous les champs marqués obligatoires. Les champs calculés, numéros et totaux sont produits par le logiciel lorsqu’ils sont en lecture seule.
4. Relisez l’agence, la date, la ressource, les quantités et les montants.
5. Confirmez une seule fois et attendez le message de résultat.
6. Vérifiez le nouveau statut, l’historique et les mouvements liés dans les autres modules.

**Bonne pratique.** Recherchez avant de créer, ajoutez une note compréhensible lorsqu’un motif est demandé et conservez le justificatif dans le canal prévu.

**À ne pas faire.** Ne contournez pas un statut bloquant par une seconde création. Ne considérez pas la fermeture d’une fenêtre comme une annulation. N’altérez pas un document historique signé ou archivé.

**En cas de problème.** Un bouton absent indique généralement une permission manquante, une agence différente ou un statut incompatible. Un montant ou un stock inattendu impose de relire les lignes et l’historique avant toute nouvelle validation.

**Cas pratique.** Exemple fictif : utilisez une référence de formation clairement identifiable, vérifiez l’agence et exécutez seulement l’action nécessaire. Contrôlez ensuite le statut, l’historique et, lorsqu’il existe, le document généré.

## 14.5 Paramètres

**Présentation.** Ce sous-module sert à comptes, catégories, automatisations. Il est destiné aux utilisateurs disposant des permissions correspondantes dans l’agence active. Préparez l’identité de la ressource, les dates, références, quantités, montants et justificatifs utiles avant d’ouvrir une création.

**Navigation.** Ouvrez le module parent puis choisissez **`/treasury/settings`**. Si l’entrée n’est pas visible, vérifiez l’agence active et faites contrôler vos habilitations ; ne réutilisez pas le compte d’un collègue.

### Consulter et rechercher

1. Ouvrez le sous-module.
2. Commencez par une recherche précise : numéro, nom, référence ou date selon l’écran.
3. Ajoutez un filtre de statut, d’agence ou de période si l’écran le propose.
4. Ouvrez la ligne recherchée et contrôlez son identité, son statut et son historique.
5. Retirez les filtres avant de conclure que l’enregistrement n’existe pas.

### Réaliser une opération autorisée

1. Vérifiez le statut actuel et les boutons réellement affichés.
2. Choisissez l’action correspondant à votre objectif : comptes, catégories, automatisations.
3. Renseignez tous les champs marqués obligatoires. Les champs calculés, numéros et totaux sont produits par le logiciel lorsqu’ils sont en lecture seule.
4. Relisez l’agence, la date, la ressource, les quantités et les montants.
5. Confirmez une seule fois et attendez le message de résultat.
6. Vérifiez le nouveau statut, l’historique et les mouvements liés dans les autres modules.

**Bonne pratique.** Recherchez avant de créer, ajoutez une note compréhensible lorsqu’un motif est demandé et conservez le justificatif dans le canal prévu.

**À ne pas faire.** Ne contournez pas un statut bloquant par une seconde création. Ne considérez pas la fermeture d’une fenêtre comme une annulation. N’altérez pas un document historique signé ou archivé.

**En cas de problème.** Un bouton absent indique généralement une permission manquante, une agence différente ou un statut incompatible. Un montant ou un stock inattendu impose de relire les lignes et l’historique avant toute nouvelle validation.

**Cas pratique.** Exemple fictif : utilisez une référence de formation clairement identifiable, vérifiez l’agence et exécutez seulement l’action nécessaire. Contrôlez ensuite le statut, l’historique et, lorsqu’il existe, le document généré.

# 15 Comptabilité

La comptabilité classe les conséquences économiques en écritures équilibrées, journaux, grand livre et balances.

## 15.1 Journaux et écritures

**Présentation.** Ce sous-module sert à consulter, créer, valider, contrôler. Il est destiné aux utilisateurs disposant des permissions correspondantes dans l’agence active. Préparez l’identité de la ressource, les dates, références, quantités, montants et justificatifs utiles avant d’ouvrir une création.

**Navigation.** Ouvrez le module parent puis choisissez **`/treasury/accounting`**. Si l’entrée n’est pas visible, vérifiez l’agence active et faites contrôler vos habilitations ; ne réutilisez pas le compte d’un collègue.

### Consulter et rechercher

1. Ouvrez le sous-module.
2. Commencez par une recherche précise : numéro, nom, référence ou date selon l’écran.
3. Ajoutez un filtre de statut, d’agence ou de période si l’écran le propose.
4. Ouvrez la ligne recherchée et contrôlez son identité, son statut et son historique.
5. Retirez les filtres avant de conclure que l’enregistrement n’existe pas.

### Réaliser une opération autorisée

1. Vérifiez le statut actuel et les boutons réellement affichés.
2. Choisissez l’action correspondant à votre objectif : consulter, créer, valider, contrôler.
3. Renseignez tous les champs marqués obligatoires. Les champs calculés, numéros et totaux sont produits par le logiciel lorsqu’ils sont en lecture seule.
4. Relisez l’agence, la date, la ressource, les quantités et les montants.
5. Confirmez une seule fois et attendez le message de résultat.
6. Vérifiez le nouveau statut, l’historique et les mouvements liés dans les autres modules.

**Bonne pratique.** Recherchez avant de créer, ajoutez une note compréhensible lorsqu’un motif est demandé et conservez le justificatif dans le canal prévu.

**À ne pas faire.** Ne contournez pas un statut bloquant par une seconde création. Ne considérez pas la fermeture d’une fenêtre comme une annulation. N’altérez pas un document historique signé ou archivé.

**En cas de problème.** Un bouton absent indique généralement une permission manquante, une agence différente ou un statut incompatible. Un montant ou un stock inattendu impose de relire les lignes et l’historique avant toute nouvelle validation.

**Cas pratique.** Exemple fictif : utilisez une référence de formation clairement identifiable, vérifiez l’agence et exécutez seulement l’action nécessaire. Contrôlez ensuite le statut, l’historique et, lorsqu’il existe, le document généré.

## 15.2 Grand livre, balance et clôture

**Présentation.** Ce sous-module sert à filtrer, interpréter, clôturer selon habilitation. Il est destiné aux utilisateurs disposant des permissions correspondantes dans l’agence active. Préparez l’identité de la ressource, les dates, références, quantités, montants et justificatifs utiles avant d’ouvrir une création.

**Navigation.** Ouvrez le module parent puis choisissez **`/treasury/accounting`**. Si l’entrée n’est pas visible, vérifiez l’agence active et faites contrôler vos habilitations ; ne réutilisez pas le compte d’un collègue.

### Consulter et rechercher

1. Ouvrez le sous-module.
2. Commencez par une recherche précise : numéro, nom, référence ou date selon l’écran.
3. Ajoutez un filtre de statut, d’agence ou de période si l’écran le propose.
4. Ouvrez la ligne recherchée et contrôlez son identité, son statut et son historique.
5. Retirez les filtres avant de conclure que l’enregistrement n’existe pas.

### Réaliser une opération autorisée

1. Vérifiez le statut actuel et les boutons réellement affichés.
2. Choisissez l’action correspondant à votre objectif : filtrer, interpréter, clôturer selon habilitation.
3. Renseignez tous les champs marqués obligatoires. Les champs calculés, numéros et totaux sont produits par le logiciel lorsqu’ils sont en lecture seule.
4. Relisez l’agence, la date, la ressource, les quantités et les montants.
5. Confirmez une seule fois et attendez le message de résultat.
6. Vérifiez le nouveau statut, l’historique et les mouvements liés dans les autres modules.

**Bonne pratique.** Recherchez avant de créer, ajoutez une note compréhensible lorsqu’un motif est demandé et conservez le justificatif dans le canal prévu.

**À ne pas faire.** Ne contournez pas un statut bloquant par une seconde création. Ne considérez pas la fermeture d’une fenêtre comme une annulation. N’altérez pas un document historique signé ou archivé.

**En cas de problème.** Un bouton absent indique généralement une permission manquante, une agence différente ou un statut incompatible. Un montant ou un stock inattendu impose de relire les lignes et l’historique avant toute nouvelle validation.

**Cas pratique.** Exemple fictif : utilisez une référence de formation clairement identifiable, vérifiez l’agence et exécutez seulement l’action nécessaire. Contrôlez ensuite le statut, l’historique et, lorsqu’il existe, le document généré.

# 16 Rapports

Les rapports consolident les données selon une période, une agence et une section ; ils ne modifient pas les opérations sources.

## 16.1 Rapports et indicateurs

**Présentation.** Ce sous-module sert à période, agence, section, lecture, export CSV. Il est destiné aux utilisateurs disposant des permissions correspondantes dans l’agence active. Préparez l’identité de la ressource, les dates, références, quantités, montants et justificatifs utiles avant d’ouvrir une création.

**Navigation.** Ouvrez le module parent puis choisissez **`/reports`**. Si l’entrée n’est pas visible, vérifiez l’agence active et faites contrôler vos habilitations ; ne réutilisez pas le compte d’un collègue.

### Consulter et rechercher

1. Ouvrez le sous-module.
2. Commencez par une recherche précise : numéro, nom, référence ou date selon l’écran.
3. Ajoutez un filtre de statut, d’agence ou de période si l’écran le propose.
4. Ouvrez la ligne recherchée et contrôlez son identité, son statut et son historique.
5. Retirez les filtres avant de conclure que l’enregistrement n’existe pas.

### Réaliser une opération autorisée

1. Vérifiez le statut actuel et les boutons réellement affichés.
2. Choisissez l’action correspondant à votre objectif : période, agence, section, lecture, export CSV.
3. Renseignez tous les champs marqués obligatoires. Les champs calculés, numéros et totaux sont produits par le logiciel lorsqu’ils sont en lecture seule.
4. Relisez l’agence, la date, la ressource, les quantités et les montants.
5. Confirmez une seule fois et attendez le message de résultat.
6. Vérifiez le nouveau statut, l’historique et les mouvements liés dans les autres modules.

**Bonne pratique.** Recherchez avant de créer, ajoutez une note compréhensible lorsqu’un motif est demandé et conservez le justificatif dans le canal prévu.

**À ne pas faire.** Ne contournez pas un statut bloquant par une seconde création. Ne considérez pas la fermeture d’une fenêtre comme une annulation. N’altérez pas un document historique signé ou archivé.

**En cas de problème.** Un bouton absent indique généralement une permission manquante, une agence différente ou un statut incompatible. Un montant ou un stock inattendu impose de relire les lignes et l’historique avant toute nouvelle validation.

**Cas pratique.** Exemple fictif : utilisez une référence de formation clairement identifiable, vérifiez l’agence et exécutez seulement l’action nécessaire. Contrôlez ensuite le statut, l’historique et, lorsqu’il existe, le document généré.

# 17 GED

La GED conserve les documents générés ou déposés avec leur contexte et leur historique.

## 17.1 Documents

Les catégories et types documentaires initialisés utilisent des codes français dans le référentiel. Retrouvez les documents historiques par leur référence, leur type et leur dossier. La francisation du référentiel conserve les relations avec les documents archivés.

**Présentation.** Ce sous-module sert à rechercher, filtrer, consulter, télécharger. Il est destiné aux utilisateurs disposant des permissions correspondantes dans l’agence active. Préparez l’identité de la ressource, les dates, références, quantités, montants et justificatifs utiles avant d’ouvrir une création.

**Navigation.** Ouvrez le module parent puis choisissez **`/documents`**. Si l’entrée n’est pas visible, vérifiez l’agence active et faites contrôler vos habilitations ; ne réutilisez pas le compte d’un collègue.

### Consulter et rechercher

1. Ouvrez le sous-module.
2. Commencez par une recherche précise : numéro, nom, référence ou date selon l’écran.
3. Ajoutez un filtre de statut, d’agence ou de période si l’écran le propose.
4. Ouvrez la ligne recherchée et contrôlez son identité, son statut et son historique.
5. Retirez les filtres avant de conclure que l’enregistrement n’existe pas.

### Réaliser une opération autorisée

1. Vérifiez le statut actuel et les boutons réellement affichés.
2. Choisissez l’action correspondant à votre objectif : rechercher, filtrer, consulter, télécharger.
3. Renseignez tous les champs marqués obligatoires. Les champs calculés, numéros et totaux sont produits par le logiciel lorsqu’ils sont en lecture seule.
4. Relisez l’agence, la date, la ressource, les quantités et les montants.
5. Confirmez une seule fois et attendez le message de résultat.
6. Vérifiez le nouveau statut, l’historique et les mouvements liés dans les autres modules.

**Bonne pratique.** Recherchez avant de créer, ajoutez une note compréhensible lorsqu’un motif est demandé et conservez le justificatif dans le canal prévu.

**À ne pas faire.** Ne contournez pas un statut bloquant par une seconde création. Ne considérez pas la fermeture d’une fenêtre comme une annulation. N’altérez pas un document historique signé ou archivé.

**En cas de problème.** Un bouton absent indique généralement une permission manquante, une agence différente ou un statut incompatible. Un montant ou un stock inattendu impose de relire les lignes et l’historique avant toute nouvelle validation.

**Cas pratique.** Exemple fictif : utilisez une référence de formation clairement identifiable, vérifiez l’agence et exécutez seulement l’action nécessaire. Contrôlez ensuite le statut, l’historique et, lorsqu’il existe, le document généré.

# 18 RH

Les RH gèrent les personnes, contrats, absences, prestataires, rémunérations et ressources internes selon des permissions renforcées.

## 18.1 Personnel

**Présentation.** Ce sous-module sert à salarié, contrat, absence, congé, habilitation atelier. Il est destiné aux utilisateurs disposant des permissions correspondantes dans l’agence active. Préparez l’identité de la ressource, les dates, références, quantités, montants et justificatifs utiles avant d’ouvrir une création.

**Navigation.** Ouvrez le module parent puis choisissez **`/hr`**. Si l’entrée n’est pas visible, vérifiez l’agence active et faites contrôler vos habilitations ; ne réutilisez pas le compte d’un collègue.

### Consulter et rechercher

1. Ouvrez le sous-module.
2. Commencez par une recherche précise : numéro, nom, référence ou date selon l’écran.
3. Ajoutez un filtre de statut, d’agence ou de période si l’écran le propose.
4. Ouvrez la ligne recherchée et contrôlez son identité, son statut et son historique.
5. Retirez les filtres avant de conclure que l’enregistrement n’existe pas.

### Réaliser une opération autorisée

1. Vérifiez le statut actuel et les boutons réellement affichés.
2. Choisissez l’action correspondant à votre objectif : salarié, contrat, absence, congé, habilitation atelier.
3. Renseignez tous les champs marqués obligatoires. Les champs calculés, numéros et totaux sont produits par le logiciel lorsqu’ils sont en lecture seule.
4. Relisez l’agence, la date, la ressource, les quantités et les montants.
5. Confirmez une seule fois et attendez le message de résultat.
6. Vérifiez le nouveau statut, l’historique et les mouvements liés dans les autres modules.

**Bonne pratique.** Recherchez avant de créer, ajoutez une note compréhensible lorsqu’un motif est demandé et conservez le justificatif dans le canal prévu.

**À ne pas faire.** Ne contournez pas un statut bloquant par une seconde création. Ne considérez pas la fermeture d’une fenêtre comme une annulation. N’altérez pas un document historique signé ou archivé.

**En cas de problème.** Un bouton absent indique généralement une permission manquante, une agence différente ou un statut incompatible. Un montant ou un stock inattendu impose de relire les lignes et l’historique avant toute nouvelle validation.

**Cas pratique.** Exemple fictif : utilisez une référence de formation clairement identifiable, vérifiez l’agence et exécutez seulement l’action nécessaire. Contrôlez ensuite le statut, l’historique et, lorsqu’il existe, le document généré.

## 18.2 Prestataires

**Présentation.** Ce sous-module sert à enregistrer, suivre un prestataire. Il est destiné aux utilisateurs disposant des permissions correspondantes dans l’agence active. Préparez l’identité de la ressource, les dates, références, quantités, montants et justificatifs utiles avant d’ouvrir une création.

**Navigation.** Ouvrez le module parent puis choisissez **`/hr`**. Si l’entrée n’est pas visible, vérifiez l’agence active et faites contrôler vos habilitations ; ne réutilisez pas le compte d’un collègue.

### Consulter et rechercher

1. Ouvrez le sous-module.
2. Commencez par une recherche précise : numéro, nom, référence ou date selon l’écran.
3. Ajoutez un filtre de statut, d’agence ou de période si l’écran le propose.
4. Ouvrez la ligne recherchée et contrôlez son identité, son statut et son historique.
5. Retirez les filtres avant de conclure que l’enregistrement n’existe pas.

### Réaliser une opération autorisée

1. Vérifiez le statut actuel et les boutons réellement affichés.
2. Choisissez l’action correspondant à votre objectif : enregistrer, suivre un prestataire.
3. Renseignez tous les champs marqués obligatoires. Les champs calculés, numéros et totaux sont produits par le logiciel lorsqu’ils sont en lecture seule.
4. Relisez l’agence, la date, la ressource, les quantités et les montants.
5. Confirmez une seule fois et attendez le message de résultat.
6. Vérifiez le nouveau statut, l’historique et les mouvements liés dans les autres modules.

**Bonne pratique.** Recherchez avant de créer, ajoutez une note compréhensible lorsqu’un motif est demandé et conservez le justificatif dans le canal prévu.

**À ne pas faire.** Ne contournez pas un statut bloquant par une seconde création. Ne considérez pas la fermeture d’une fenêtre comme une annulation. N’altérez pas un document historique signé ou archivé.

**En cas de problème.** Un bouton absent indique généralement une permission manquante, une agence différente ou un statut incompatible. Un montant ou un stock inattendu impose de relire les lignes et l’historique avant toute nouvelle validation.

**Cas pratique.** Exemple fictif : utilisez une référence de formation clairement identifiable, vérifiez l’agence et exécutez seulement l’action nécessaire. Contrôlez ensuite le statut, l’historique et, lorsqu’il existe, le document généré.

## 18.3 Rémunérations et budgets

**Présentation.** Ce sous-module sert à préparer, engager, ajuster, décaisser. Il est destiné aux utilisateurs disposant des permissions correspondantes dans l’agence active. Préparez l’identité de la ressource, les dates, références, quantités, montants et justificatifs utiles avant d’ouvrir une création.

**Navigation.** Ouvrez le module parent puis choisissez **`/hr`**. Si l’entrée n’est pas visible, vérifiez l’agence active et faites contrôler vos habilitations ; ne réutilisez pas le compte d’un collègue.

### Consulter et rechercher

1. Ouvrez le sous-module.
2. Commencez par une recherche précise : numéro, nom, référence ou date selon l’écran.
3. Ajoutez un filtre de statut, d’agence ou de période si l’écran le propose.
4. Ouvrez la ligne recherchée et contrôlez son identité, son statut et son historique.
5. Retirez les filtres avant de conclure que l’enregistrement n’existe pas.

### Réaliser une opération autorisée

1. Vérifiez le statut actuel et les boutons réellement affichés.
2. Choisissez l’action correspondant à votre objectif : préparer, engager, ajuster, décaisser.
3. Renseignez tous les champs marqués obligatoires. Les champs calculés, numéros et totaux sont produits par le logiciel lorsqu’ils sont en lecture seule.
4. Relisez l’agence, la date, la ressource, les quantités et les montants.
5. Confirmez une seule fois et attendez le message de résultat.
6. Vérifiez le nouveau statut, l’historique et les mouvements liés dans les autres modules.

**Bonne pratique.** Recherchez avant de créer, ajoutez une note compréhensible lorsqu’un motif est demandé et conservez le justificatif dans le canal prévu.

**À ne pas faire.** Ne contournez pas un statut bloquant par une seconde création. Ne considérez pas la fermeture d’une fenêtre comme une annulation. N’altérez pas un document historique signé ou archivé.

**En cas de problème.** Un bouton absent indique généralement une permission manquante, une agence différente ou un statut incompatible. Un montant ou un stock inattendu impose de relire les lignes et l’historique avant toute nouvelle validation.

**Cas pratique.** Exemple fictif : utilisez une référence de formation clairement identifiable, vérifiez l’agence et exécutez seulement l’action nécessaire. Contrôlez ensuite le statut, l’historique et, lorsqu’il existe, le document généré.

## 18.4 Stock interne

**Présentation.** Ce sous-module sert à article, mouvement, attribution, valorisation. Il est destiné aux utilisateurs disposant des permissions correspondantes dans l’agence active. Préparez l’identité de la ressource, les dates, références, quantités, montants et justificatifs utiles avant d’ouvrir une création.

**Navigation.** Ouvrez le module parent puis choisissez **`/hr`**. Si l’entrée n’est pas visible, vérifiez l’agence active et faites contrôler vos habilitations ; ne réutilisez pas le compte d’un collègue.

### Consulter et rechercher

1. Ouvrez le sous-module.
2. Commencez par une recherche précise : numéro, nom, référence ou date selon l’écran.
3. Ajoutez un filtre de statut, d’agence ou de période si l’écran le propose.
4. Ouvrez la ligne recherchée et contrôlez son identité, son statut et son historique.
5. Retirez les filtres avant de conclure que l’enregistrement n’existe pas.

### Réaliser une opération autorisée

1. Vérifiez le statut actuel et les boutons réellement affichés.
2. Choisissez l’action correspondant à votre objectif : article, mouvement, attribution, valorisation.
3. Renseignez tous les champs marqués obligatoires. Les champs calculés, numéros et totaux sont produits par le logiciel lorsqu’ils sont en lecture seule.
4. Relisez l’agence, la date, la ressource, les quantités et les montants.
5. Confirmez une seule fois et attendez le message de résultat.
6. Vérifiez le nouveau statut, l’historique et les mouvements liés dans les autres modules.

**Bonne pratique.** Recherchez avant de créer, ajoutez une note compréhensible lorsqu’un motif est demandé et conservez le justificatif dans le canal prévu.

**À ne pas faire.** Ne contournez pas un statut bloquant par une seconde création. Ne considérez pas la fermeture d’une fenêtre comme une annulation. N’altérez pas un document historique signé ou archivé.

**En cas de problème.** Un bouton absent indique généralement une permission manquante, une agence différente ou un statut incompatible. Un montant ou un stock inattendu impose de relire les lignes et l’historique avant toute nouvelle validation.

**Cas pratique.** Exemple fictif : utilisez une référence de formation clairement identifiable, vérifiez l’agence et exécutez seulement l’action nécessaire. Contrôlez ensuite le statut, l’historique et, lorsqu’il existe, le document généré.

# 19 Notifications

Les notifications signalent un événement et permettent d’ouvrir la ressource concernée.

## 19.1 Centre de notifications

**Présentation.** Ce sous-module sert à lire, filtrer, marquer, ouvrir la ressource. Il est destiné aux utilisateurs disposant des permissions correspondantes dans l’agence active. Préparez l’identité de la ressource, les dates, références, quantités, montants et justificatifs utiles avant d’ouvrir une création.

**Navigation.** Ouvrez le module parent puis choisissez **`/notifications`**. Si l’entrée n’est pas visible, vérifiez l’agence active et faites contrôler vos habilitations ; ne réutilisez pas le compte d’un collègue.

### Consulter et rechercher

1. Ouvrez le sous-module.
2. Commencez par une recherche précise : numéro, nom, référence ou date selon l’écran.
3. Ajoutez un filtre de statut, d’agence ou de période si l’écran le propose.
4. Ouvrez la ligne recherchée et contrôlez son identité, son statut et son historique.
5. Retirez les filtres avant de conclure que l’enregistrement n’existe pas.

### Réaliser une opération autorisée

1. Vérifiez le statut actuel et les boutons réellement affichés.
2. Choisissez l’action correspondant à votre objectif : lire, filtrer, marquer, ouvrir la ressource.
3. Renseignez tous les champs marqués obligatoires. Les champs calculés, numéros et totaux sont produits par le logiciel lorsqu’ils sont en lecture seule.
4. Relisez l’agence, la date, la ressource, les quantités et les montants.
5. Confirmez une seule fois et attendez le message de résultat.
6. Vérifiez le nouveau statut, l’historique et les mouvements liés dans les autres modules.

**Bonne pratique.** Recherchez avant de créer, ajoutez une note compréhensible lorsqu’un motif est demandé et conservez le justificatif dans le canal prévu.

**À ne pas faire.** Ne contournez pas un statut bloquant par une seconde création. Ne considérez pas la fermeture d’une fenêtre comme une annulation. N’altérez pas un document historique signé ou archivé.

**En cas de problème.** Un bouton absent indique généralement une permission manquante, une agence différente ou un statut incompatible. Un montant ou un stock inattendu impose de relire les lignes et l’historique avant toute nouvelle validation.

**Cas pratique.** Exemple fictif : utilisez une référence de formation clairement identifiable, vérifiez l’agence et exécutez seulement l’action nécessaire. Contrôlez ensuite le statut, l’historique et, lorsqu’il existe, le document généré.

# 20 Audit

L’activité utilisateur fournit une piste de consultation des actions tracées.

## 20.1 Activité utilisateurs

**Présentation.** Ce sous-module sert à filtrer, consulter la piste d'audit. Il est destiné aux utilisateurs disposant des permissions correspondantes dans l’agence active. Préparez l’identité de la ressource, les dates, références, quantités, montants et justificatifs utiles avant d’ouvrir une création.

**Navigation.** Ouvrez le module parent puis choisissez **`/activity`**. Si l’entrée n’est pas visible, vérifiez l’agence active et faites contrôler vos habilitations ; ne réutilisez pas le compte d’un collègue.

### Consulter et rechercher

1. Ouvrez le sous-module.
2. Commencez par une recherche précise : numéro, nom, référence ou date selon l’écran.
3. Ajoutez un filtre de statut, d’agence ou de période si l’écran le propose.
4. Ouvrez la ligne recherchée et contrôlez son identité, son statut et son historique.
5. Retirez les filtres avant de conclure que l’enregistrement n’existe pas.

### Réaliser une opération autorisée

1. Vérifiez le statut actuel et les boutons réellement affichés.
2. Choisissez l’action correspondant à votre objectif : filtrer, consulter la piste d'audit.
3. Renseignez tous les champs marqués obligatoires. Les champs calculés, numéros et totaux sont produits par le logiciel lorsqu’ils sont en lecture seule.
4. Relisez l’agence, la date, la ressource, les quantités et les montants.
5. Confirmez une seule fois et attendez le message de résultat.
6. Vérifiez le nouveau statut, l’historique et les mouvements liés dans les autres modules.

**Bonne pratique.** Recherchez avant de créer, ajoutez une note compréhensible lorsqu’un motif est demandé et conservez le justificatif dans le canal prévu.

**À ne pas faire.** Ne contournez pas un statut bloquant par une seconde création. Ne considérez pas la fermeture d’une fenêtre comme une annulation. N’altérez pas un document historique signé ou archivé.

**En cas de problème.** Un bouton absent indique généralement une permission manquante, une agence différente ou un statut incompatible. Un montant ou un stock inattendu impose de relire les lignes et l’historique avant toute nouvelle validation.

**Cas pratique.** Exemple fictif : utilisez une référence de formation clairement identifiable, vérifiez l’agence et exécutez seulement l’action nécessaire. Contrôlez ensuite le statut, l’historique et, lorsqu’il existe, le document généré.

# 21 Administration

L’administration relie utilisateurs, agences, rôles, permissions et politiques de sécurité.

## 21.1 Utilisateurs

**Présentation.** Ce sous-module sert à créer, agence, rôle, activation, réinitialisation. Il est destiné aux utilisateurs disposant des permissions correspondantes dans l’agence active. Préparez l’identité de la ressource, les dates, références, quantités, montants et justificatifs utiles avant d’ouvrir une création.

**Navigation.** Ouvrez le module parent puis choisissez **`/users`**. Si l’entrée n’est pas visible, vérifiez l’agence active et faites contrôler vos habilitations ; ne réutilisez pas le compte d’un collègue.

### Consulter et rechercher

1. Ouvrez le sous-module.
2. Commencez par une recherche précise : numéro, nom, référence ou date selon l’écran.
3. Ajoutez un filtre de statut, d’agence ou de période si l’écran le propose.
4. Ouvrez la ligne recherchée et contrôlez son identité, son statut et son historique.
5. Retirez les filtres avant de conclure que l’enregistrement n’existe pas.

### Réaliser une opération autorisée

1. Vérifiez le statut actuel et les boutons réellement affichés.
2. Choisissez l’action correspondant à votre objectif : créer, agence, rôle, activation, réinitialisation.
3. Renseignez tous les champs marqués obligatoires. Les champs calculés, numéros et totaux sont produits par le logiciel lorsqu’ils sont en lecture seule.
4. Relisez l’agence, la date, la ressource, les quantités et les montants.
5. Confirmez une seule fois et attendez le message de résultat.
6. Vérifiez le nouveau statut, l’historique et les mouvements liés dans les autres modules.

**Bonne pratique.** Recherchez avant de créer, ajoutez une note compréhensible lorsqu’un motif est demandé et conservez le justificatif dans le canal prévu.

**À ne pas faire.** Ne contournez pas un statut bloquant par une seconde création. Ne considérez pas la fermeture d’une fenêtre comme une annulation. N’altérez pas un document historique signé ou archivé.

**En cas de problème.** Un bouton absent indique généralement une permission manquante, une agence différente ou un statut incompatible. Un montant ou un stock inattendu impose de relire les lignes et l’historique avant toute nouvelle validation.

**Cas pratique.** Exemple fictif : utilisez une référence de formation clairement identifiable, vérifiez l’agence et exécutez seulement l’action nécessaire. Contrôlez ensuite le statut, l’historique et, lorsqu’il existe, le document généré.

## 21.2 Rôles et permissions

**Présentation.** Ce sous-module sert à créer un rôle, attribuer OWN ou AGENCY. Il est destiné aux utilisateurs disposant des permissions correspondantes dans l’agence active. Préparez l’identité de la ressource, les dates, références, quantités, montants et justificatifs utiles avant d’ouvrir une création.

**Navigation.** Ouvrez le module parent puis choisissez **`/users`**. Si l’entrée n’est pas visible, vérifiez l’agence active et faites contrôler vos habilitations ; ne réutilisez pas le compte d’un collègue.

### Consulter et rechercher

1. Ouvrez le sous-module.
2. Commencez par une recherche précise : numéro, nom, référence ou date selon l’écran.
3. Ajoutez un filtre de statut, d’agence ou de période si l’écran le propose.
4. Ouvrez la ligne recherchée et contrôlez son identité, son statut et son historique.
5. Retirez les filtres avant de conclure que l’enregistrement n’existe pas.

### Réaliser une opération autorisée

1. Vérifiez le statut actuel et les boutons réellement affichés.
2. Choisissez l’action correspondant à votre objectif : créer un rôle, attribuer OWN ou AGENCY.
3. Renseignez tous les champs marqués obligatoires. Les champs calculés, numéros et totaux sont produits par le logiciel lorsqu’ils sont en lecture seule.
4. Relisez l’agence, la date, la ressource, les quantités et les montants.
5. Confirmez une seule fois et attendez le message de résultat.
6. Vérifiez le nouveau statut, l’historique et les mouvements liés dans les autres modules.

**Bonne pratique.** Recherchez avant de créer, ajoutez une note compréhensible lorsqu’un motif est demandé et conservez le justificatif dans le canal prévu.

**À ne pas faire.** Ne contournez pas un statut bloquant par une seconde création. Ne considérez pas la fermeture d’une fenêtre comme une annulation. N’altérez pas un document historique signé ou archivé.

**En cas de problème.** Un bouton absent indique généralement une permission manquante, une agence différente ou un statut incompatible. Un montant ou un stock inattendu impose de relire les lignes et l’historique avant toute nouvelle validation.

**Cas pratique.** Exemple fictif : utilisez une référence de formation clairement identifiable, vérifiez l’agence et exécutez seulement l’action nécessaire. Contrôlez ensuite le statut, l’historique et, lorsqu’il existe, le document généré.

## 21.3 Politiques 2FA

**Présentation.** Ce sous-module sert à rôles, utilisateurs, appareils. Il est destiné aux utilisateurs disposant des permissions correspondantes dans l’agence active. Préparez l’identité de la ressource, les dates, références, quantités, montants et justificatifs utiles avant d’ouvrir une création.

**Navigation.** Ouvrez le module parent puis choisissez **`/security/2fa`**. Si l’entrée n’est pas visible, vérifiez l’agence active et faites contrôler vos habilitations ; ne réutilisez pas le compte d’un collègue.

### Consulter et rechercher

1. Ouvrez le sous-module.
2. Commencez par une recherche précise : numéro, nom, référence ou date selon l’écran.
3. Ajoutez un filtre de statut, d’agence ou de période si l’écran le propose.
4. Ouvrez la ligne recherchée et contrôlez son identité, son statut et son historique.
5. Retirez les filtres avant de conclure que l’enregistrement n’existe pas.

### Réaliser une opération autorisée

1. Vérifiez le statut actuel et les boutons réellement affichés.
2. Choisissez l’action correspondant à votre objectif : rôles, utilisateurs, appareils.
3. Renseignez tous les champs marqués obligatoires. Les champs calculés, numéros et totaux sont produits par le logiciel lorsqu’ils sont en lecture seule.
4. Relisez l’agence, la date, la ressource, les quantités et les montants.
5. Confirmez une seule fois et attendez le message de résultat.
6. Vérifiez le nouveau statut, l’historique et les mouvements liés dans les autres modules.

**Bonne pratique.** Recherchez avant de créer, ajoutez une note compréhensible lorsqu’un motif est demandé et conservez le justificatif dans le canal prévu.

**À ne pas faire.** Ne contournez pas un statut bloquant par une seconde création. Ne considérez pas la fermeture d’une fenêtre comme une annulation. N’altérez pas un document historique signé ou archivé.

**En cas de problème.** Un bouton absent indique généralement une permission manquante, une agence différente ou un statut incompatible. Un montant ou un stock inattendu impose de relire les lignes et l’historique avant toute nouvelle validation.

**Cas pratique.** Exemple fictif : utilisez une référence de formation clairement identifiable, vérifiez l’agence et exécutez seulement l’action nécessaire. Contrôlez ensuite le statut, l’historique et, lorsqu’il existe, le document généré.

# 22 Paramètres

Les paramètres définissent les référentiels partagés de la concession. Une modification peut affecter plusieurs modules.

## 22.1 Paramètres Concession

Dans « Fournisseurs », renseignez le téléphone dans le champ dédié. Dans « Parcs, Showrooms & Garages », le champ Nom propose un exemple selon le type sélectionné pour la création. Le filtre de liste se règle indépendamment. Dans « Contrats », saisissez un intitulé et les paramètres de durée. Le code est généré à la création. Utilisez la recherche et les filtres du tableau pour retrouver les types et ouvrir leurs actions. Dans « Checklist livraison », les catégories et types initiaux portent des codes français.

**Présentation.** Ce sous-module sert à identité, agences, fiscalité, ressources, documents. Il est destiné aux utilisateurs disposant des permissions correspondantes dans l’agence active. Préparez l’identité de la ressource, les dates, références, quantités, montants et justificatifs utiles avant d’ouvrir une création.

**Navigation.** Ouvrez le module parent puis choisissez **`/settings`**. Si l’entrée n’est pas visible, vérifiez l’agence active et faites contrôler vos habilitations ; ne réutilisez pas le compte d’un collègue.

### Consulter et rechercher

1. Ouvrez le sous-module.
2. Commencez par une recherche précise : numéro, nom, référence ou date selon l’écran.
3. Ajoutez un filtre de statut, d’agence ou de période si l’écran le propose.
4. Ouvrez la ligne recherchée et contrôlez son identité, son statut et son historique.
5. Retirez les filtres avant de conclure que l’enregistrement n’existe pas.

### Réaliser une opération autorisée

1. Vérifiez le statut actuel et les boutons réellement affichés.
2. Choisissez l’action correspondant à votre objectif : identité, agences, fiscalité, ressources, documents.
3. Renseignez tous les champs marqués obligatoires. Les champs calculés, numéros et totaux sont produits par le logiciel lorsqu’ils sont en lecture seule.
4. Relisez l’agence, la date, la ressource, les quantités et les montants.
5. Confirmez une seule fois et attendez le message de résultat.
6. Vérifiez le nouveau statut, l’historique et les mouvements liés dans les autres modules.

**Bonne pratique.** Recherchez avant de créer, ajoutez une note compréhensible lorsqu’un motif est demandé et conservez le justificatif dans le canal prévu.

**À ne pas faire.** Ne contournez pas un statut bloquant par une seconde création. Ne considérez pas la fermeture d’une fenêtre comme une annulation. N’altérez pas un document historique signé ou archivé.

**En cas de problème.** Un bouton absent indique généralement une permission manquante, une agence différente ou un statut incompatible. Un montant ou un stock inattendu impose de relire les lignes et l’historique avant toute nouvelle validation.

**Cas pratique.** Exemple fictif : utilisez une référence de formation clairement identifiable, vérifiez l’agence et exécutez seulement l’action nécessaire. Contrôlez ensuite le statut, l’historique et, lorsqu’il existe, le document généré.

## 22.2 Signatures et cachets

**Présentation.** Ce sous-module sert à autorisations, dépôt, activation, historique. Il est destiné aux utilisateurs disposant des permissions correspondantes dans l’agence active. Préparez l’identité de la ressource, les dates, références, quantités, montants et justificatifs utiles avant d’ouvrir une création.

**Navigation.** Ouvrez le module parent puis choisissez **`/settings`**. Si l’entrée n’est pas visible, vérifiez l’agence active et faites contrôler vos habilitations ; ne réutilisez pas le compte d’un collègue.

### Consulter et rechercher

1. Ouvrez le sous-module.
2. Commencez par une recherche précise : numéro, nom, référence ou date selon l’écran.
3. Ajoutez un filtre de statut, d’agence ou de période si l’écran le propose.
4. Ouvrez la ligne recherchée et contrôlez son identité, son statut et son historique.
5. Retirez les filtres avant de conclure que l’enregistrement n’existe pas.

### Réaliser une opération autorisée

1. Vérifiez le statut actuel et les boutons réellement affichés.
2. Choisissez l’action correspondant à votre objectif : autorisations, dépôt, activation, historique.
3. Renseignez tous les champs marqués obligatoires. Les champs calculés, numéros et totaux sont produits par le logiciel lorsqu’ils sont en lecture seule.
4. Relisez l’agence, la date, la ressource, les quantités et les montants.
5. Confirmez une seule fois et attendez le message de résultat.
6. Vérifiez le nouveau statut, l’historique et les mouvements liés dans les autres modules.

**Bonne pratique.** Recherchez avant de créer, ajoutez une note compréhensible lorsqu’un motif est demandé et conservez le justificatif dans le canal prévu.

**À ne pas faire.** Ne contournez pas un statut bloquant par une seconde création. Ne considérez pas la fermeture d’une fenêtre comme une annulation. N’altérez pas un document historique signé ou archivé.

**En cas de problème.** Un bouton absent indique généralement une permission manquante, une agence différente ou un statut incompatible. Un montant ou un stock inattendu impose de relire les lignes et l’historique avant toute nouvelle validation.

**Cas pratique.** Exemple fictif : utilisez une référence de formation clairement identifiable, vérifiez l’agence et exécutez seulement l’action nécessaire. Contrôlez ensuite le statut, l’historique et, lorsqu’il existe, le document généré.

# Approfondissement comptabilité et trésorerie

## 1. Présentation du module

Le module rassemble quatre fonctions : suivre les liquidités, enregistrer et contrôler les mouvements financiers, tenir une comptabilité en partie double et superviser les intégrations provenant des autres modules.

Il est accessible dans le menu **Finance & Pilotage → Comptabilité & Trésorerie**. Les écrans et boutons visibles dépendent des permissions affectées à l'utilisateur dans l'agence active. La présence d'un rôle ne garantit jamais, à elle seule, l'accès à une action.

Règles générales :

- les montants de devises différentes ne sont jamais additionnés ni convertis ;
- les soldes de trésorerie sont calculés à partir des mouvements comptabilisés, pas saisis manuellement ;
- une opération validée n'est pas supprimée : elle est corrigée par contrepassation lorsqu'une action est disponible ;
- `OWN` limite aux données propres à l'utilisateur lorsque la fonction le permet ; `AGENCY` limite à l'agence active ;
- les anciennes mentions techniques `CONCESSION` ou `GLOBAL` ne sont pas des choix actifs à attribuer dans l'interface RBAC ;
- le rapprochement bancaire compare le relevé externe aux mouvements ERP, sans créer silencieusement un mouvement manquant ;
- les pièces et mouvements conservent auteur, date, source métier et historique.

## 2. Cartographie réelle des écrans

| Rubrique affichée | Chemin UI | Objectif | Permission d'entrée |
|---|---|---|---|
| Vue d'ensemble | Comptabilité & Trésorerie → Vue d'ensemble | Indicateurs financiers, graphiques, situation bancaire, activités | `treasury.view` et `reporting.view` |
| Opérations → Journal financier | … → Opérations → Journal financier | Rechercher, exporter et contrepasser les mouvements | `treasury.view` |
| Opérations → Transferts et comptes | … → Opérations → Transferts et comptes | Consulter les comptes et transférer des fonds | `treasury.view`; action selon permission |
| Engagements → Couverture et réservations | … → Engagements → Couverture et réservations | Mesurer la couverture et gérer les réservations | `treasury.coverage.view` |
| Engagements → Budgets et engagements | … → Engagements → Budgets et engagements | Suivre les budgets partagés avec RH | `treasury.coverage.view`, puis permissions RH par action |
| Rapprochement bancaire | … → Rapprochement bancaire | Importer, valider, rapprocher et contrôler les écarts | `treasury.reconciliation.view` |
| Paramétrage → Comptes financiers | … → Paramétrage de la trésorerie → Comptes financiers | Créer et administrer caisses/banques/autres comptes | `treasury.view`; gestion `treasury.account.manage` avec portée `AGENCY` |
| Paramétrage → Catégories | … → Paramétrage de la trésorerie → Catégories | Classer les entrées et sorties manuelles | `treasury.view`; gestion `treasury.category.manage` avec portée `AGENCY` |
| Paramétrage → Flux automatiques | … → Paramétrage de la trésorerie → Flux automatiques | Lier agence + moyen de paiement à un compte | `treasury.account.manage` avec portée `AGENCY` |
| Comptabilité générale | … → Comptabilité | Écritures, analyses, contrôles et référentiels | au moins une permission `accounting.*.view` |

Onglets de **Comptabilité générale** : Écritures ; Grand livre & balances ; Contrôles & clôtures ; États & échanges ; Intégrations ; Schémas ; Plan comptable ; Exercices ; Journaux ; Liaisons. Un onglet absent signifie que la permission de consultation correspondante n'est pas accordée.

## 3. Préparation et configuration initiale

Ordre recommandé :

1. sélectionner et vérifier l'agence active ;
2. attribuer les permissions avec une portée `OWN` ou `AGENCY` adaptée ;
3. créer les comptes financiers ;
4. créer les catégories d'entrées/sorties ;
5. configurer un compte par combinaison agence/moyen de paiement, puis activer les flux automatiques ;
6. préparer le plan comptable et ses subdivisions imputables ;
7. créer l'exercice et ses périodes mensuelles ;
8. créer les journaux comptables ;
9. lier chaque compte financier à un compte comptable de classe 5 ;
10. configurer et activer les schémas comptables ;
11. tester un flux fictif dans l'environnement de recette et vérifier Trésorerie puis Intégrations/Écritures.

### 3.1 Configurer un compte financier

**Objectif :** représenter une caisse, un compte bancaire ou une autre réserve financière.

**Chemin :** Paramétrage de la trésorerie → Comptes financiers.

**Permission :** `treasury.account.manage` (« Gérer les comptes de trésorerie »), portée `AGENCY` exigée par l'interface de gestion.

**Procédure :**

1. Cliquer **Configurer**.
2. Saisir un code unique en majuscules, chiffres, tirets ou tirets bas.
3. Saisir le nom et, si utile, la description.
4. Choisir **Caisse**, **Banque** ou **Autre**.
5. Choisir le rattachement **Agence** et l'agence accessible. Le formulaire connaît aussi un rattachement concession pour les données historiques/centrales, mais la gestion courante est bornée par la portée active.
6. Valider.

La devise provient du territoire financier choisi. Un compte utilisé conserve son historique. La désactivation empêche de nouvelles opérations mais ne réécrit pas les mouvements passés. Un compte bancaire est requis pour le rapprochement.

### 3.2 Configurer les catégories

**Chemin :** Paramétrage de la trésorerie → Catégories.  
**Permission :** `treasury.category.manage`, portée `AGENCY`.

Cliquer **Nouvelle catégorie**, saisir code, nom, description et sens autorisé : Entrées, Sorties ou les deux. Une catégorie inactive reste visible dans l'historique mais ne doit plus servir aux nouvelles saisies.

### 3.3 Activer les flux automatiques

**Chemin :** Paramétrage de la trésorerie → Flux automatiques.  
**Permission :** `treasury.account.manage`, portée `AGENCY`.

Pour chaque moyen de paiement actif : choisir l'agence, le moyen et le compte compatible, puis enregistrer la liaison. Vérifier que compte, agence, concession et devise concordent. Une liaison ayant un historique financier est conservée de manière traçable. Activer ensuite la configuration des flux. L'activation est refusée s'il n'existe aucun mapping valide.

Cette configuration pilote les encaissements clients, remboursements et règlements de garantie constructeur. Sans activation ou liaison, la transaction métier renvoie une erreur au lieu de produire un mouvement sur un compte arbitraire.

### 3.4 Préparer la comptabilité

**Plan comptable :** Comptabilité → Plan comptable. Rechercher par numéro/intitulé ou classe. Avec `accounting.chart.manage`, créer une subdivision sous un compte parent ; seules les subdivisions imputables peuvent recevoir une ligne. Les comptes de référence sont protégés. Import CSV (`accounting.chart.import`) attend des colonnes numéro/numéro et intitulé/label. Exports CSV et Excel : `accounting.chart.export`.

**Exercice :** Comptabilité → Exercices. Avec `accounting.fiscal.manage`, saisir code, intitulé, dates de début et fin. L'ERP crée les périodes mensuelles. Les transitions contrôlées se font dans **Contrôles & clôtures**.

**Journaux :** Comptabilité → Journaux. Avec `accounting.journal.manage`, saisir code, intitulé et type : Ventes, Achats, Banque, Caisse, Opérations diverses ou Ouverture. Le PDF exige `accounting.journal.advanced.view`.

**Liaisons :** Comptabilité → Liaisons. Avec `accounting.mapping.manage`, choisir le compte financier, un compte comptable imputable de classe 5 et la date d'effet. Cette liaison permet aux schémas utilisant la source « Trésorerie » de déterminer le compte comptable.

**Schémas :** Comptabilité → Schémas. Avec `accounting.scheme.manage`, choisir événement, journal, agence éventuelle, date d'effet et lignes Débit/Crédit. Chaque ligne indique le composant du montant (total, HT, taxe ou montant événement), la source du compte (fixe ou liaison Trésorerie) et son libellé. Un schéma peut être activé/désactivé.

## 4. Vue d'ensemble et indicateurs

**Chemin :** Comptabilité & Trésorerie → Vue d'ensemble.  
**Permissions :** `treasury.view`, `reporting.view`; export `reporting.export`.

Filtres : période prédéfinie ou dates libres, devise et granularité jour/semaine/mois/trimestre/année. Une date de début postérieure à la fin bloque le calcul.

Indicateurs par devise :

- **Solde de trésorerie** : somme des soldes de comptes accessibles à la date de fin ;
- **Disponible** : solde de clôture moins réservations actives ;
- **Caisses / Banques ERP / Autres** : ventilation par nature de compte ;
- **Entrées / Sorties période** : mouvements comptabilisés sur la période ;
- **Variation** : entrées moins sorties ;
- graphiques de tendance : transferts internes exclus des encaissements/décaissements ;
- répartition par origine métier, moyen de paiement et agence ;
- situation bancaire : solde ERP distinct du dernier solde de relevé, relevés en attente et lignes non rapprochées ;
- sections conditionnelles : créances clients, budgets, dettes fournisseurs, rémunérations et couverture selon les permissions disponibles.

Les activités financières sont paginées (20 par page) et filtrables par référence/libellé et origine. **Ouvrir le journal** mène aux opérations. Les exports PDF synthèse, Excel détaillé et CSV détaillé reprennent les filtres de période/devise ; l'export serveur porte sur les données filtrées, pas uniquement sur la page visible. **Imprimer** utilise l'impression du navigateur.

## 5. Encaissements

### 5.1 Règlement d'une facture, y compris vente ou SAV

L'encaissement est initié dans **Facturation & Règl. → facture → Enregistrer un règlement**, pas dans le journal de trésorerie. Il peut être partiel ou intégral, selon le solde restant. Choisir montant, date, moyen de paiement, destination financière proposée/compatible, référence et justificatif lorsqu'il est demandé.

Après confirmation :

- un paiement confirmé est créé et le reste dû de la facture est recalculé ;
- si les flux sont activés, un mouvement `PAYMENT` en entrée est créé sur le compte mappé pour l'agence et le moyen de paiement ;
- l'événement peut produire une pièce comptable si un schéma actif et complet existe ; sinon il apparaît dans **Comptabilité → Intégrations** en échec ou à régulariser ;
- le reçu et la pièce GED restent liés au paiement lorsque l'archivage est disponible.

Pour un paiement partiel fictif de 4 000 000 XAF sur une facture de 10 000 000 XAF, l'encaissement est 4 000 000 XAF et le restant dû 6 000 000 XAF. Ne pas ressaisir ce règlement en entrée manuelle : cela créerait un doublon économique.

### 5.2 Entrée de fonds manuelle

**Objectif :** enregistrer une recette indépendante d'une facture.  
**Chemin :** n'importe quelle page Trésorerie → **Nouvelle entrée**.  
**Permission :** `treasury.receipt.create` (« Créer une entrée manuelle »).

1. Choisir un compte actif accessible.
2. Saisir un montant strictement positif ; la devise est celle du compte.
3. Choisir une catégorie autorisant les entrées.
4. Saisir date de valeur, motif/description, moyen de paiement, référence éventuelle et contrepartie éventuelle.
5. Vérifier, puis valider.
6. Ajouter/consulter les documents depuis le journal lorsque le bouton de documents apparaît.

Résultat : mouvement `MANUAL_RECEIPT` comptabilisé, solde du compte augmenté et opération auditée. Le formulaire utilise une clé de requête client pour éviter un double envoi involontaire.

## 6. Décaissements et remboursements

### 6.1 Sortie manuelle

**Chemin :** page Trésorerie → **Nouvelle sortie**.  
**Permission :** `treasury.disbursement.create` (« Créer une sortie manuelle »).

Choisir compte, montant, catégorie autorisant les sorties, date, motif, moyen de paiement, référence, bénéficiaire/contrepartie et « Fonds remis à » si utile. Le compte doit disposer d'un solde disponible suffisant. La validation crée `MANUAL_DISBURSEMENT`, diminue le solde et conserve la traçabilité. En cas d'erreur, utiliser la contrepassation ; ne pas supprimer la ligne.

### 6.2 Décaissement budgétaire

Les dépenses budgétaires sont issues du module RH/Budgets. Seule une dépense approuvée peut être décaissée avec `hr.expense.disburse`. L'opération crée `BUDGET_EXPENSE_DISBURSEMENT`, consomme la réservation compatible le cas échéant et actualise « Décaissé » et « Reste à payer ». Un engagement ou une réservation seuls ne modifient pas le solde.

### 6.3 Remboursement client

Le remboursement part de la facture/paiement d'origine. Il reprend le compte d'encaissement initial, le moyen et la devise. Il est refusé si le mouvement d'origine est introuvable, le compte incompatible/inactif ou le solde insuffisant. Le mouvement `PAYMENT_REFUND` est une sortie et doit être recherché par sa référence dans le journal.

## 7. Transferts de fonds

**Chemin :** Opérations → Transferts et comptes → **Transférer**.  
**Permission :** `treasury.transfer.create`.

1. Choisir le compte source.
2. Choisir une destination compatible et différente.
3. Saisir un montant positif inférieur ou égal au disponible.
4. Saisir la description.
5. Valider.

Le système exige même devise et périmètre compatible. Il crée deux mouvements liés : sortie source et entrée destination. Le total global de trésorerie ne change pas ; l'indicateur « Transactions internes » les suit séparément. Une contrepassation de transfert crée les mouvements inverses auditables.

### Transfert SAV en transit

Le SAV possède son propre workflow : les paiements d'atelier confirmés déterminent un montant disponible par moyen de paiement ; un utilisateur habilité initie un transfert vers une destination compatible, puis une décision **Confirmé**, **Refusé** ou **Annulé** est enregistrée. Ce workflow utilise les permissions `service.transit.*` et se consulte aussi dans le journal SAV. Il ne faut pas le confondre avec le bouton de transfert direct entre comptes Treasury.

## 8. Journal financier et correction

**Chemin :** Opérations → Journal financier.  
**Permission :** `treasury.view`; contrepassation `treasury.reverse`.

Filtres : compte, sens, catégorie, dates Du/Au. Le tableau indique date, compte, entrée/sortie, montant, catégorie, référence métier, origine, statut et action. La pagination serveur propose 10 éléments par défaut puis 20, 50 ou 100.

L'export CSV reprend tous les mouvements correspondant aux filtres : date, type, compte, référence, description, entrée, sortie, devise, statut, catégorie, moyen, agence, concession et auteur. Il ne se limite pas à la page affichée.

Pour corriger une opération réversible : cliquer **Contrepasser**, saisir un motif explicite, confirmer. Le mouvement original reste visible comme contrepassé et une écriture inverse est ajoutée. Les mouvements déjà inversés ou protégés par leur origine peuvent être non réversibles depuis cet écran.

## 9. Couverture, budgets et réservations

### Lire la couverture

**Trésorerie éligible** = soldes des comptes actifs Caisse et Banque.  
**Liquidités non affectées** = trésorerie éligible moins réservations actives.  
**Reste à payer** = engagements approuvés moins décaissements.  
**Insuffisance indicative** signale l'écart non couvert par devise ; aucune conversion n'est effectuée.

### Réserver des liquidités

**Permission :** `treasury.reservation.create`.

Cliquer **Réserver**, choisir un compte Caisse/Banque et une dépense approuvée compatible, saisir montant, motif, bénéficiaire, échéance et référence. Une insuffisance disponible bloque la création. La demande commence en brouillon ; elle ne diminue pas le solde.

Cycle et permissions :

- Brouillon/Rejetée → **Soumettre** : `treasury.reservation.submit` ;
- Soumise → **Approuver/Rejeter** : `treasury.reservation.approve` ;
- Active → **Réduire** : `treasury.reservation.adjust` (augmentation interdite) ;
- Active → **Libérer** : `treasury.reservation.release` ;
- Brouillon/Soumise/Rejetée → **Annuler** : `treasury.reservation.cancel` ;
- Active → **Expirer** : `treasury.reservation.expire`.

Les décisions demandent un motif. **Historique** montre la chronologie. Une réservation consommée par un décaissement devient traçable comme telle.

### Budgets et engagements

Cette page partage les données RH. Elle affiche enveloppe, engagé, décaissé, disponible et dates. Selon permissions RH : soumettre, approuver/rejeter, rouvrir un rejet, demander/approuver une rallonge ou clôturer. La clôture est définitive et bloquée par demandes en attente, engagements non soldés, réservations actives ou rallonges soumises.

## 10. Rapprochement bancaire

**Chemin :** Rapprochement bancaire.  
**Prérequis :** compte actif de type Banque, portée `AGENCY`, relevé fictif/autorisé.

1. Avec `treasury.reconciliation.import`, cliquer **Importer**.
2. Choisir le compte, éventuellement un profil, puis un CSV/XLSX (10 Mo max) ou PDF (20 Mo max).
3. Analyser l'aperçu et les avertissements d'extraction.
4. Avec `treasury.reconciliation.validate_import`, valider ou rejeter le relevé.
5. Ouvrir une ligne non rapprochée ; consulter les propositions.
6. Avec `treasury.reconciliation.reconcile`, sélectionner le mouvement ERP et confirmer. Le rapprochement groupé permet plusieurs allocations explicites.
7. Qualifier les écarts avec `treasury.reconciliation.discrepancy.manage` ; aucune correction financière silencieuse n'est produite.
8. Exporter le CSV (`treasury.reconciliation.export`) ou ouvrir le PDF officiel du relevé sélectionné.

L'annulation (`treasury.reconciliation.cancel`) exige un motif et retire le lien de rapprochement sans modifier le mouvement de trésorerie. Les profils d'import (`treasury.reconciliation.profile.manage`) sont créés en brouillon puis doivent être validés avant réutilisation. Le tableau de pilotage bancaire nécessite `treasury.reconciliation.dashboard`.

## 11. Écritures comptables en partie double

### Consulter et rechercher

**Chemin :** Comptabilité → Écritures.  
**Permission :** `accounting.entry.view`.

Filtrer par recherche (numéro, référence, libellé), journal, statut et dates. La liste est paginée. Ouvrir une pièce pour voir date, journal, auteur, lignes, débit/crédit, source et historique disponible. Le PDF officiel est accessible depuis le détail. Export CSV/XLSX avec `accounting.entry.export` reprend les filtres serveur.

### Créer une écriture manuelle

**Permission :** `accounting.entry.create`.

1. Cliquer **Nouvelle écriture**.
2. Choisir agence, exercice/période ouverte, journal et date comptable.
3. Saisir référence et libellé.
4. Ajouter au moins deux lignes : compte imputable, libellé, débit ou crédit.
5. Vérifier que total débit = total crédit et que le total est positif.
6. Cliquer **Enregistrer le brouillon**.

Un brouillon n'est pas encore comptabilisé. La validation (`accounting.entry.validate`) vérifie équilibre, période, comptes et données obligatoires. La comptabilisation (`accounting.entry.post`) attribue le numéro définitif. Une pièce comptabilisée se corrige avec `accounting.entry.reverse`, qui crée une pièce inverse ; elle n'est pas modifiée directement. `accounting.entry.update` ne concerne que les brouillons, même si l'interface actuelle concentre surtout création et actions de statut.

## 12. Grand livre, balances, contrôles et clôtures

**Grand livre & balances** (`accounting.ledger.view` / `accounting.balance.view`) : sélectionner Du/Au puis Grand livre, Balance générale, Auxiliaires ou Journaux. Le grand livre montre compte, date, pièce, libellé, débit, crédit et solde courant. La balance montre ouverture, mouvements et clôture. Les auxiliaires signalent les écritures sans tiers. Les journaux contrôlent notamment la continuité de séquence. Exports PDF/XLSX/CSV : `accounting.advanced.export`.

**Contrôles & clôtures** :

- consulter les exécutions et anomalies : `accounting.control.view` ;
- **Exécuter les contrôles** non destructifs : `accounting.control.execute` ;
- préparer/clôturer/rouvrir une période : `accounting.closure.manage` ; une réouverture exige un motif d'au moins dix caractères ;
- la préparation annuelle analyse seulement les prérequis ;
- **Préparer le report à nouveau** (`accounting.carryforward.manage`) calcule les soldes mais ne génère aucune écriture tant que journal d'ouverture, contreparties et règles d'affectation ne sont pas validés.

## 13. Intégrations et schémas automatiques

**Intégrations** (`accounting.integration.view`) liste date, événement, référence, agence, état, tentatives et pièce produite. Avec `accounting.integration.error.view`, le motif d'échec est visible. Avec `accounting.integration.retry`, **Rechercher les nouveaux événements** puis **Relancer** un événement En échec/À régulariser/En attente. La source métier est unique afin d'éviter une double pièce.

États : En attente, En traitement, Comptabilisé, Échec, À régulariser, Ignoré. Une relance ne remplace pas la correction d'un plan, journal, liaison ou schéma erroné.

## 14. États, échanges et limites SYSCOHADA

L'onglet **États & échanges** est consultatif :

- les états sont explicitement **préparatoires** ; aucun bilan ou compte de résultat n'est déclaré officiel sans nomenclature, source et validation réglementaire ;
- les profils d'échange sont consultables ; l'adaptateur Sage reste désactivé sans produit, version et format validés ;
- les permissions d'administration/export/import existent côté backend, mais aucun workflow complet d'édition/import d'échange n'est exposé dans cet écran.

Le plan et la partie double s'inspirent du référentiel SYSCOHADA. Cela ne constitue pas une certification de conformité réglementaire complète.

## 15. Scénarios de formation

### A — Vente réglée intégralement

Facture véhicule fictive : 18 000 000 XAF. Depuis la facture, enregistrer 18 000 000 XAF avec le moyen et la destination proposés. Contrôler : solde facture à zéro, paiement confirmé, entrée de 18 000 000 XAF dans Journal financier, puis événement/pièce dans Comptabilité → Intégrations/Écritures si le schéma est actif.

### B — Encaissement partiel

Facture 10 000 000 XAF ; régler 4 000 000 XAF. Vérifier paiement de 4 000 000 XAF, reste dû 6 000 000 XAF et une seule entrée Treasury. Un second paiement pourra solder le reliquat.

### C — Entrée indépendante

Cliquer **Nouvelle entrée**, compte Caisse XAF, catégorie Recettes diverses, 250 000 XAF, date, motif et référence. Valider puis rechercher la référence dans le journal. Ne pas utiliser cette procédure pour reproduire un paiement de facture.

### D — Sortie avec justificatif

Cliquer **Nouvelle sortie**, compte Banque XAF, catégorie appropriée, 125 000 XAF, bénéficiaire, motif et référence. Valider, ajouter le document depuis la ligne manuelle, puis vérifier le nouveau solde. En cas d'erreur, contrepasser avec motif.

### E — Transfert

Transférer 500 000 XAF d'une Caisse vers une Banque compatible. Vérifier la sortie et l'entrée liées ; le total XAF global reste identique.

### F — Encaissement SAV et transit

Enregistrer le règlement sur la facture atelier. Il produit le paiement/flux automatique selon configuration. Le workflow SAV peut ensuite initier un transfert en transit par moyen de paiement vers une destination compatible, soumis à décision. Contrôler le journal SAV et le Journal financier ; ne pas saisir une entrée manuelle doublon.

### G — Contrôle comptable

Rechercher la référence dans Intégrations, ouvrir la pièce dans Écritures, vérifier l'égalité débit/crédit, puis retrouver les lignes dans Grand livre et Journaux. Si l'intégration est à régulariser, corriger le paramétrage avant relance.

### H — Reporting

Choisir le mois, XAF et granularité Jour dans Vue d'ensemble. Lire soldes/flux, situation bancaire et sections autorisées. Exporter PDF synthèse ou Excel détaillé ; les filtres sont repris par l'export.

## 16. Matrice RBAC essentielle

| Permission | Libellé / action | Portée et écran |
|---|---|---|
| `treasury.view` | Voir la trésorerie | Consultation dans l'agence active |
| `treasury.account.manage` | Gérer les comptes | Paramétrage ; gestion UI avec `AGENCY` |
| `treasury.category.manage` | Gérer les catégories | Paramétrage ; gestion UI avec `AGENCY` |
| `treasury.receipt.create` | Créer une entrée manuelle | Bouton Nouvelle entrée |
| `treasury.disbursement.create` | Créer une sortie manuelle | Bouton Nouvelle sortie |
| `treasury.transfer.create` | Créer un transfert | Transferts et comptes |
| `treasury.reverse` | Contrepasser un mouvement | Journal financier |
| `treasury.coverage.view` | Voir la couverture | Engagements |
| `treasury.reservation.*` | Créer/voir/soumettre/approuver/ajuster/libérer/annuler/expirer | Couverture et réservations |
| `treasury.reconciliation.*` | Voir/importer/valider/rapprocher/annuler/exporter/piloter/profils/écarts | Rapprochement bancaire ; collectif, `AGENCY` |
| `reporting.view`, `reporting.export` | Voir/exporter le pilotage | Vue d'ensemble |
| `accounting.entry.*` | Voir/créer/modifier/valider/comptabiliser/contrepasser/exporter | Écritures |
| `accounting.chart.*` | Voir/gérer/importer/exporter | Plan comptable |
| `accounting.fiscal.*` | Voir/gérer exercices | Exercices |
| `accounting.journal.*` | Voir/gérer les journaux | Journaux |
| `accounting.mapping.*` | Voir/gérer les liaisons | Liaisons |
| `accounting.scheme.*` | Voir/gérer les schémas | Schémas |
| `accounting.integration.*` | Voir erreurs, relancer, exporter | Intégrations |
| `accounting.ledger.view`, `accounting.balance.view` | Grand livre et balance | Analyses |
| `accounting.control.*`, `accounting.closure.manage` | Contrôles et clôtures | Contrôles & clôtures |
| `accounting.statement.view`, `accounting.exchange.view` | Consultation préparatoire | États & échanges |

Toujours vérifier le libellé et la portée dans **Utilisateurs & RBAC**. Seules les portées `OWN` et `AGENCY` doivent être proposées comme actives.

### Répertoire détaillé des permissions

| Code | Libellé fonctionnel | Effet réel |
|---|---|---|
| `treasury.reservation.view` | Voir les réservations | Liste et historique du périmètre |
| `treasury.reservation.create` | Créer une réservation | Brouillon lié à une dépense approuvée |
| `treasury.reservation.submit` | Soumettre une réservation | Brouillon/Rejetée vers Soumise |
| `treasury.reservation.approve` | Approuver une réservation | Approuver ou rejeter une demande soumise |
| `treasury.reservation.adjust` | Ajuster une réservation | Réduire une réservation active |
| `treasury.reservation.release` | Libérer une réservation | Libération motivée du montant actif |
| `treasury.reservation.cancel` | Annuler une demande | Annulation avant activation |
| `treasury.reservation.expire` | Expirer une réservation | Expiration motivée du reliquat actif |
| `treasury.reconciliation.view` | Voir les relevés bancaires | Relevés, lignes, propositions et écarts |
| `treasury.reconciliation.import` | Importer un relevé | Analyse CSV/XLSX/PDF |
| `treasury.reconciliation.validate_import` | Valider un relevé | Validation, rejet ou annulation d'import |
| `treasury.reconciliation.reconcile` | Valider un rapprochement | Lien simple ou groupé explicite |
| `treasury.reconciliation.cancel` | Annuler un rapprochement | Annulation motivée sans mouvement Treasury |
| `treasury.reconciliation.export` | Exporter les rapprochements | CSV et documents disponibles |
| `treasury.reconciliation.dashboard` | Voir le pilotage bancaire | Indicateurs de rapprochement |
| `treasury.reconciliation.profile.manage` | Gérer les profils d'import | Création et cycle des profils bancaires |
| `treasury.reconciliation.discrepancy.manage` | Gérer les écarts bancaires | Qualification/résolution sans écriture silencieuse |
| `accounting.entry.view` | Consulter les écritures | Liste, détail et PDF selon périmètre |
| `accounting.entry.create` | Créer une écriture | Création d'un brouillon manuel |
| `accounting.entry.update` | Modifier un brouillon | Backend autorisé sur pièces DRAFT seulement |
| `accounting.entry.validate` | Valider une écriture | Contrôles et passage au statut validé |
| `accounting.entry.post` | Comptabiliser une écriture | Numéro définitif et statut comptabilisé |
| `accounting.entry.reverse` | Contrepasser une écriture | Pièce inverse comptabilisée |
| `accounting.entry.export` | Exporter les écritures | CSV/XLSX filtrés |
| `accounting.entry.history.view` | Voir l'historique comptable | Traçabilité des changements de pièce |
| `accounting.chart.view` | Consulter le plan | Recherche et pagination |
| `accounting.chart.manage` | Administrer le plan | Créer/gérer des subdivisions |
| `accounting.chart.import` | Importer le plan | Import CSV contrôlé |
| `accounting.chart.export` | Exporter le plan | CSV et Excel |
| `accounting.fiscal.view` | Consulter les exercices | Exercices et périodes |
| `accounting.fiscal.manage` | Gérer les exercices | Création et ouverture d'exercice |
| `accounting.period.manage` | Gérer les périodes | Permission de référentiel ; transitions via clôtures |
| `accounting.journal.view` | Consulter les journaux | Référentiel des journaux |
| `accounting.journal.manage` | Administrer les journaux | Création et gestion |
| `accounting.journal.advanced.view` | Consulter les journaux avancés | Analyse de continuité et PDF |
| `accounting.mapping.view` | Consulter les liaisons | Treasury vers classe 5 |
| `accounting.mapping.manage` | Administrer les liaisons | Création/gestion avec date d'effet |
| `accounting.scheme.view` | Consulter les schémas | Règles d'automatisation |
| `accounting.scheme.manage` | Administrer les schémas | Création et activation/désactivation |
| `accounting.integration.view` | Consulter les intégrations | File d'événements comptables |
| `accounting.integration.error.view` | Consulter les erreurs | Détail du dernier échec |
| `accounting.integration.retry` | Relancer une intégration | Découverte et nouvelle tentative |
| `accounting.integration.export` | Exporter les intégrations | Autorisation backend d'export |
| `accounting.ledger.view` | Consulter le grand livre | Lignes et soldes courants |
| `accounting.balance.view` | Consulter la balance | Ouverture, mouvements et clôture |
| `accounting.control.view` | Consulter les contrôles | Exécutions et anomalies |
| `accounting.control.execute` | Exécuter les contrôles | Contrôles non destructifs |
| `accounting.closure.manage` | Gérer les clôtures | Préparer, clôturer, rouvrir |
| `accounting.carryforward.manage` | Préparer les reports | Calcul préparatoire sans écriture |
| `accounting.statement.view` | Consulter les états financiers | Modèles préparatoires seulement |
| `accounting.statement.manage` | Gérer les modèles d'états | Permission backend ; UI d'administration non complète |
| `accounting.advanced.export` | Exporter la comptabilité avancée | Grand livre/balance/journaux |
| `accounting.exchange.view` | Consulter les échanges | Profils et historiques préparatoires |
| `accounting.exchange.export` | Exporter les échanges | Nécessite un profil cible validé |
| `accounting.exchange.import` | Importer des échanges | Nécessite un profil validé ; pas de parcours UI complet |

Les permissions `hr.budget.*`, `hr.expense.*`, `hr.approval.history.view` et `service.transit.*` restent rattachées à leurs modules d'origine même lorsque leur résultat est affiché dans l'espace financier.

## 17. Erreurs fréquentes

| Message/situation | Cause probable | Action |
|---|---|---|
| Permission insuffisante / hors périmètre | permission absente, portée OWN trop faible, mauvaise agence active | changer d'agence autorisée ou demander la permission AGENCY adaptée |
| Solde insuffisant | sortie, transfert ou remboursement supérieur au solde disponible | réduire le montant ou approvisionner le compte par un flux légitime |
| Compte inactif/incompatible | mauvaise agence, concession, devise, nature ou moyen de paiement | corriger compte/mapping ; ne pas contourner par saisie manuelle |
| Intégration Trésorerie non activée | configuration des flux non prête | compléter les mappings puis activer |
| Aucun schéma / À régulariser | schéma, journal ou compte comptable manquant | corriger le paramétrage puis relancer l'intégration |
| Écriture non équilibrée | total débit différent du crédit | corriger les lignes avant enregistrement/validation |
| Période fermée | date dans une période clôturée | utiliser une période ouverte ou faire rouvrir avec justification |
| Doublon / opération déjà enregistrée | même événement ou clé client déjà traité | retrouver l'opération existante ; ne pas ressaisir |
| Réservation incompatible | devise, territoire, dépense ou montant non compatible | sélectionner un compte/dépense compatible et disponible |
| Relevé refusé | format, taille, profil ou compte Banque invalide | utiliser CSV/XLSX ≤10 Mo ou PDF ≤20 Mo et un profil validé |
| Erreur technique | indisponibilité API/BDD | ne pas répéter aveuglément ; noter référence/heure et contacter l'administrateur |

## 18. Glossaire

- **Compte financier** : caisse, banque ou réserve suivie dans Treasury.
- **Compte comptable** : compte du plan recevant débits et crédits.
- **Mouvement** : entrée ou sortie modifiant le solde d'un compte financier.
- **Engagement** : dépense prévue/approuvée ; ne modifie pas encore la trésorerie.
- **Réservation** : affectation d'une partie du disponible à un engagement ; ne décaisse pas.
- **Contrepassation** : nouvelle opération inverse qui corrige sans effacer l'historique.
- **Rapprochement** : lien explicite entre ligne bancaire et mouvement ERP.
- **Schéma comptable** : règle transformant un événement métier en lignes débit/crédit.
- **Pièce comptable** : ensemble équilibré de lignes dans un journal et une période.

## 19. Fonctionnalités non disponibles ou limitées

- pas de conversion de devises ;
- pas de suppression d'une opération financière comptabilisée ;
- pas d'état financier officiel certifié automatiquement ;
- pas d'adaptateur Sage actif sans profil produit/version/format validé ;
- report à nouveau limité à une préparation non comptabilisante ;
- aucune correction silencieuse créée par le rapprochement bancaire ;
- pas de création générique de créance/dette directement depuis Treasury : elles proviennent des factures clients, fournisseurs et autres modules ;
- la modification détaillée d'un brouillon comptable existe côté autorisation/API mais n'est pas un parcours complet mis en avant dans l'écran actuel ;
- les exports ne constituent pas, à eux seuls, une validation réglementaire ou fiscale.

## 20. Contrôle de fin d'opération

Après toute opération sensible : conserver la référence, vérifier le message de succès, rechercher la ligne dans son historique métier, contrôler le Journal financier, puis Intégrations/Écritures si un impact comptable automatique est attendu. Ne jamais compenser une anomalie par une seconde saisie sans avoir identifié la première.


# Workflows métier de bout en bout

## Visiteur jusqu’à la livraison d’un véhicule

1. Enregistrez le visiteur dans **Showroom et Réception** et recherchez une fiche existante.
2. Affectez ou prenez en charge la visite selon les permissions.
3. Créez le prospect CRM lorsque la visite devient une opportunité commerciale.
4. Qualifiez le besoin, planifiez les relances et, si nécessaire, l’essai routier.
5. Composez le devis, contrôlez le véhicule, la fiscalité et la remise autorisée.
6. Après accord, créez la vente et vérifiez la garantie ainsi que les conditions financières.
7. Émettez la facture puis enregistrez chaque règlement réel séparément.
8. Planifiez la livraison, complétez la checklist et obtenez les autorisations requises.
9. Remettez physiquement le véhicule et vérifiez les mises à jour de stock, vente et garantie.

## Réception SAV jusqu’à la restitution

1. Recherchez le client et le véhicule, puis créez ou ouvrez le dossier SAV.
2. Enregistrez la réception et le kilométrage.
3. Ouvrez le diagnostic, choisissez gratuit ou payant et affectez les techniciens autorisés.
4. Finalisez le diagnostic, ajoutez main-d’œuvre et pièces, puis validez le chiffrage.
5. Émettez le devis. Un refus clôt le parcours prévu ; une acceptation crée l’OR selon le workflow.
6. Réservez les pièces disponibles et déclenchez l’approvisionnement des manquantes.
7. Affectez les interventions, pointez le temps et consommez uniquement les pièces remises.
8. Rapprochez prévu et réalisé, traitez les retours puis exécutez le contrôle qualité.
9. Finalisez la facture, enregistrez les encaissements autorisés et remettez le véhicule.

## Devis de pièces et livraisons partielles

1. Créez le devis depuis le catalogue et contrôlez les disponibilités.
2. Émettez le devis puis enregistrez la décision du client.
3. Après acceptation, réservez les quantités disponibles.
4. Liez les besoins manquants à l’approvisionnement fournisseur.
5. Réceptionnez physiquement les marchandises et contrôlez les quantités.
6. Livrez la première quantité disponible ; le reliquat reste ouvert.
7. Après la réception suivante, livrez le solde et vérifiez la clôture de la commande.

# Résolution des erreurs courantes

- **Accès refusé :** contrôlez l’agence active et la permission ; ne changez pas de compte.
- **Enregistrement introuvable :** retirez les filtres, élargissez la période et recherchez par identifiant stable.
- **Doublon probable :** comparez téléphone, e-mail, VIN ou référence avant toute création.
- **Action indisponible :** relisez le statut et les prérequis du workflow.
- **Montant inattendu :** contrôlez mode HT ou TTC, TVA, remise, quantité et avoirs.
- **Stock insuffisant :** vérifiez emplacement, réservation, reliquat et réception fournisseur.
- **Session expirée :** reconnectez-vous et relisez la fiche avant de recommencer.
- **PDF absent :** vérifiez que l’étape d’émission ou de validation requise est terminée.

# Glossaire

**Acompte :** versement partiel avant le solde. **Avoir :** document qui réduit ou annule tout ou partie d’une facture. **Créance :** montant qu’un client ou tiers doit à LCA. **Dette :** montant que LCA doit à un fournisseur ou tiers. **Débit et crédit :** deux côtés d’une écriture comptable dont les totaux doivent être égaux. **Encaissement :** entrée de fonds réellement reçue. **Décaissement :** sortie de fonds réellement payée. **GED :** gestion électronique des documents. **OR :** ordre de réparation autorisant et suivant les travaux. **RBAC :** contrôle d’accès par rôles et permissions. **Reliquat :** quantité restant à livrer ou recevoir. **TOTP :** code temporaire d’authentification. **TVA :** taxe calculée selon le régime et le taux applicables. **VIN :** identifiant international unique d’un véhicule.

# Conclusion

Une utilisation fiable repose sur quatre contrôles constants : l’agence active, l’identité de la ressource, son statut et l’historique après action. Les opérations financières, comptables, logistiques et de sécurité doivent toujours être validées par une personne habilitée et compétente.
