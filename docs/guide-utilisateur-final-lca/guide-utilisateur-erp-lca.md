# Guide utilisateur final de l’ERP LCA

**La Congolaise de l'Automobile**  
**Édition du 06 décembre 2026**  
**Référence : application et sources examinées au 06 décembre 2026**

## Objet du guide

Ce manuel apprend à utiliser l'ERP CRM LCA dans son état actuel. Il s'adresse
aussi bien à une personne qui découvre le logiciel qu'à un responsable qui
doit contrôler une opération. Les procédures suivent les menus, libellés,
statuts et validations présents dans l'application. Leur présence dans le
guide ne donne pas automatiquement le droit de les exécuter : l'accès dépend
toujours des habilitations de l'utilisateur et de son agence active.

Les exemples emploient des personnes, véhicules, fournisseurs et montants
fictifs. Ne recopiez jamais ces données dans un dossier réel.

## Carte fonctionnelle de l’application

La barre latérale regroupe les entrées suivantes. Une entrée n’apparaît que si les permissions de l’utilisateur dans l’agence active le permettent ; certains espaces disposent ensuite de leurs propres onglets.

| Domaine de navigation | Entrées visibles selon habilitation | Fonction principale |
| --- | --- | --- |
| Centre de contrôle | Tableau de bord général ; Portail des Modules | Lire les indicateurs et rejoindre un espace autorisé. |
| Commercial & Ventes | CRM & Prospects ; Fiches Clients 360° ; Stock Véhicules (VN/VO) ; Ventes & Devis ; Factures pro forma ; Showroom & Réception ; Livraisons Véhicules | Suivre la relation commerciale, le véhicule, la vente et sa remise. |
| Après-Vente & Atelier | SAV & Ordres de Rép. (OR) ; Pièces de Rechange (PR) | Diagnostiquer, réparer, approvisionner, vendre et tracer les pièces. |
| Finance & Pilotage | Facturation & Règl. ; Comptabilité & Trésorerie ; Rapports et indicateurs ; Documents & GED ; RH & Administration | Suivre les créances, les fonds, les écritures, les documents et l’administration des ressources. |
| Système & Concession | Centre de Notifications ; Activité utilisateurs ; Utilisateurs et habilitations ; Paramètres Concession | Administrer les accès, consulter les événements et configurer les référentiels. |

Un parcours traverse souvent plusieurs domaines : le CRM et le showroom alimentent les ventes ; une vente peut donner lieu à une facture, un règlement et une livraison ; le SAV sollicite le magasin et la facturation ; les mouvements financiers sont suivis en trésorerie et, selon les liaisons configurées, en comptabilité. Les documents peuvent être rattachés aux dossiers métier. Les rémunérations RH utilisent les contrats, primes, absences et cotisations avant leur traitement financier.

**Configuration, exploitation et contrôle.** Les écrans de paramétrage créent les référentiels et les habilitations. Les écrans opérationnels enregistrent les événements métier. Les tableaux de bord, historiques, rapports et journaux servent au contrôle. Une donnée préparée ou validée n’est pas automatiquement payée ; vérifiez chaque étape dans le module concerné.

## Sommaire

- 1 Prise en main rapide
- 2 Connexion sécurité et agence active
- 3 Comprendre les écrans et les actions communes
- 4 Tableau de bord et portail des modules
- 5 CRM & Pipeline Commercial
- 6 Showroom & Réception
- 7 Fiches Clients 360°
- 8 Stock Véhicules (VN/VO)
- 9 Ventes & Devis
- 10 Livraisons
- 11 SAV
- 12 Pièces
- 13 Facturation
- 14 Trésorerie
- 15 Comptabilité
- 16 Rapports et indicateurs
- 17 GED
- 18 RH
- 19 Centre de notifications
- 20 Activité utilisateurs
- 21 Administration des utilisateurs et des accès
- 22 Paramètres Concession
- Approfondissement comptabilité et trésorerie
- Choisir la bonne fonction
- Parcours métier de bout en bout
- Résolution des erreurs courantes
- Glossaire et index fonctionnel
- Conclusion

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

## 2.4 Profil, signature et déconnexion

Pour changer votre propre mot de passe, ouvrez le menu du profil dans l’en-tête, choisissez **Changer mon mot de passe**, renseignez le mot de passe actuel puis un nouveau mot de passe d’au moins huit caractères. Le succès révoque vos sessions : reconnectez-vous. **Ma signature** ouvre `/profile/signature` avec `signature.view.self` ; l’import ou remplacement autorisé ne réécrit pas les documents déjà émis (§ 22.3). **Déconnexion / Changer de compte** ferme la session de travail.

## 2.5 Comprendre OWN et AGENCY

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
parcours métier. Un export CSV sert à l'analyse tabulaire et conserve des valeurs
structurées. Les documents archivés dans la GED doivent être consultés depuis
leur lien ; ne remplacez pas silencieusement un document signé, cacheté ou
historique.

## 3.5 Recherche globale et création rapide

Depuis l’en-tête, cliquez sur la zone **Rechercher VIN, Client, Facture, OR...** ou utilisez **Ctrl+K** (sur Mac, **Cmd+K**). Saisissez au moins deux caractères. Les résultats peuvent mener, selon les droits, à un client, un VIN, un prospect, une vente, un OR, une facture ou une pièce. Cliquez sur la ligne exacte pour ouvrir sa fiche ; **Échap** ferme la recherche. **Aucun résultat** diffère d’une erreur de recherche affichée en rouge. Recherchez dans le module concerné si la ressource attendue reste absente après vérification de l’agence active.

Le bouton d’**action rapide** de l’en-tête ouvre **Création rapide d’une opération** : prospect, entrée de véhicule, vente, OR, livraison ou facture selon les permissions. Chaque choix ouvre le même formulaire métier que le module correspondant. Vérifiez les prérequis et l’agence avant d’enregistrer ; fermer la fenêtre ne crée rien. Les notifications récentes de l’en-tête ouvrent la ressource seulement si vous détenez sa permission ; le centre complet est décrit au § 19.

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

# 5 CRM & Pipeline Commercial

Le CRM suit le projet d’achat avant la vente : identité du prospect, opportunité, besoins, conseiller, rendez-vous, échanges, essai et offre. **Chemin :** Commercial & Ventes → CRM & Prospects (`/crm`). Un prospect peut être rattaché à un client ou provenir du Showroom ; une vente reste une opération distincte. Les listes et actions suivent les permissions CRM et le périmètre de l’agence active.

## 5.1 Prospects, opportunités et suivi

### Rechercher et lire le pipeline

Choisissez **Kanban** ou **Liste**. La recherche porte sur nom, téléphone et modèle. Les filtres distinguent **Prospects actifs**, **Prospects archivés** et **Tous les prospects**, puis la **Priorité** ; le filtre par étape et commercial est proposé aux utilisateurs habilités à affecter les prospects. Les étapes affichées sont **Nouveaux**, **Contactés**, **Qualifiés**, **RDV Fixé**, **Essai Routier**, **Offre / Devis**, **Négociation**, **Gagné (Vente)** et **Perdu**. La vue Liste affiche aussi véhicule cible, budget, progression commerciale, conseiller et actions ; les données sont paginées. Un chargement impossible est une erreur, pas une liste vide.

Ouvrez **Fiche Prospect** pour consulter les coordonnées, source, priorité, véhicule recherché, budget cible, conseiller, journal des échanges, rendez-vous, devis et éventuelle vente liée. **Imprimer la fiche** ouvre un PDF. Si une vente associée existe mais n’est pas consultable dans votre périmètre, l’écran le signale ; ne déduisez pas son absence d’une permission insuffisante.

### Créer et affecter un prospect

1. Avec `crm.prospect.create`, cliquez sur **Nouveau Prospect**. Choisissez **Catégorie** : **Particulier**, **Société**, **Administration** ou **Institution**.
2. Pour un particulier, renseignez **Prénom** et **Nom** ; pour une organisation, **Nom de l’organisation**. Fournissez au moins un **Téléphone** ou **Email** valide. Les champs **Source contact**, **Priorité** et **Étape initiale** sont proposés ; la première étape est **Nouveau**.
3. Ajoutez si utile **Conseiller commercial** lorsque l’affectation est autorisée, **Véhicule recherché / Marque & Modèle**, **Budget cible (FCFA TTC)** et **Notes & attentes du client**.
4. Examinez les doublons signalés avant de cliquer sur **Enregistrer le prospect**. **Créer quand même** ne convient qu’à une identité réellement distincte. Vérifiez ensuite la fiche et son opportunité.

Une création sans conseiller reste **À affecter**. Avec `crm.prospect.assign`, utilisez **Affecter** ou **Modifier** selon vos droits pour choisir un conseiller autorisé. Avec `crm.prospect.update`, corrigez les données de contact ou de besoin. L’archivage demande un motif et retire le prospect du filtre des actifs ; **Réactiver** le rend à nouveau disponible. L’archivage ne supprime pas les échanges et offres historiques.

### Gérer le parcours commercial

Avec `crm.pipeline.advance`, changez l’étape dans la fiche tant que le prospect n’est ni archivé ni lié à une vente. **Marquer l’opportunité comme perdue** demande un motif ; ne passez pas directement à une étape avancée pour contourner une action métier. Dans **Journal des Échanges & Historique**, `crm.activity.create` permet d’ajouter une note d’**Appel téléphonique**, **Email envoyé**, **Visite Concession** ou **Essai Véhicule** ; le texte ne peut pas être vide.

**Planifier un RDV**, **Reporter le RDV** et **Annuler le RDV** sont proposés selon le statut et les permissions `crm.appointment.create` ou de modification. **Créer un essai** lance le circuit d’essai autorisé, distinct du simple journal d’échange. Depuis une opportunité admissible, **Créer une pro forma** ouvre le module des factures pro forma. **Créer une vente directe** requiert notamment un client lié et un véhicule éligible ; **Créer une vente** à partir d’un devis exige un devis émis, archivé, non expiré et non déjà converti. Ces deux boutons n’effectuent pas une vente avant la confirmation du formulaire de vente.

**Exemple fictif.** « Prospect Recette A » demande un véhicule de 12 000 000 FCFA. Le conseiller crée le prospect, consigne un appel, planifie le rendez-vous, enregistre l’essai réalisé, puis crée une pro forma si une proposition est nécessaire. Il contrôle la fiche et le journal à chaque étape ; une vente directe admissible reste une opération distincte.

## 5.2 Propositions et devis véhicules

**Chemins :** CRM & Prospects → **Fiche Prospect** → **Devis liés à l’opportunité** ; Ventes & Devis → **Devis** (`/sales/quotations`). Le second écran est une liste de consultation, triable par date, référence, client, montant ou validité. Il affiche référence, client, véhicule, commercial, montant, statut et état de l’archive officielle. Le détail CRM ajoute les actions conditionnelles de modification, émission, annulation, transformation et création de vente sur un devis existant.

**Limite actuelle de l’interface.** Le formulaire technique « Créer un devis multivéhicule » existe dans le dépôt, mais aucun écran courant ne l’ouvre. Ce guide ne présente donc pas la création d’un nouveau devis véhicule comme une opération utilisateur disponible. Les devis déjà enregistrés restent consultables et leurs actions de suivi demeurent accessibles selon leurs statuts et les permissions. Pour formaliser une nouvelle proposition depuis l’interface actuelle, utilisez une **facture pro forma** lorsque ce document correspond au besoin ; elle ne remplace pas rétrospectivement un devis existant.

Pour un devis existant dans la fiche prospect, contrôlez les lignes, le total et le statut. **Modifier** est proposé sur un brouillon avec `quotations.update`. **Émettre** est proposé lorsque le devis est admissible et que `quotations.validate` est accordé ; l’émission produit une identité documentaire officielle. **Annuler** demande un motif sous `quotations.cancel` pour les statuts admissibles. **PDF** consulte le document lorsque son archive est disponible ; **Finaliser l’archivage** peut apparaître si la pièce officielle manque. **Transformer en pro forma** crée un brouillon de pro forma distinct. **Créer une vente** depuis l’opportunité exige notamment un devis émis, archivé, non expiré et non déjà converti, ainsi que `quotations.convert` et `sales.create`.

Une ligne de devis liée à un modèle sur commande ne démontre pas qu’un véhicule physique est déjà disponible. Vérifiez la disponibilité du stock avant toute vente ou livraison. Exemple fictif : un devis historique pour deux véhicules est consulté dans **Propositions et devis** ; le responsable contrôle son archive et sa validité, puis crée une pro forma ou une vente seulement si les boutons et préconditions correspondants sont présents. Si aucun devis n’existe, ne créez pas une ligne artificielle dans un autre module pour simuler ce document.

## 5.3 Factures pro forma

**Chemin :** Commercial & Ventes → Factures pro forma (`/proformas`), ou **Créer une pro forma** depuis une opportunité CRM. La liste se recherche par **Numéro ou client**, filtre par **Brouillon**, **Émise**, **Expirée**, **Annulée**, et se trie dans les deux sens. Elle affiche document, client, date, statut, total et actions.

1. Avec `proformas.create`, cliquez sur **Nouvelle pro forma**. Choisissez **Client existant** ou **Prospect CRM**. Pour un prospect, le mécanisme CRM crée ou rapproche le client officiel sans modifier à lui seul l’étape du pipeline.
2. Ajoutez un ou plusieurs véhicules du **Stock physique** ou modèles du **Catalogue**. Saisissez quantité pour les modèles, **Prix HT** et éventuellement **Remise** ; les visuels de modèle proposés peuvent être sélectionnés. **Ajouter un autre véhicule** est limité à vingt lignes.
3. Renseignez **Valide jusqu’au**, requis avant émission, puis éventuellement **Modalités de paiement**, **Garantie**, **Délai de livraison** et **Observations**. Cliquez sur **Enregistrer le brouillon**.
4. Sur une pro forma **Brouillon**, **Modifier** reste possible avec `proformas.update`. Si la date de validité n’est pas passée et que `proformas.issue` est accordé, cliquez sur **Émettre**. **Annuler** est réservé au brouillon avec `proformas.cancel`. **PDF** dépend du droit d’export.
5. Après émission, contrôlez le numéro, le destinataire, les lignes, le total et le statut **Émise**. L’expiration passe le document à **Expirée** lorsque sa validité est dépassée ; elle ne crée pas de facture définitive ni d’encaissement.

Une pro forma formalise une proposition commerciale et ses conditions. Elle ne prouve ni vente conclue, ni paiement. Si la liste affiche **Chargement impossible**, utilisez **Réessayer** ou faites examiner les permissions et le service ; **Aucune pro forma trouvée** est un état vide normal. Exemple fictif : une pro forma de 12 000 000 FCFA émise pour un prospect confirmé sert à présenter le prix et le délai, puis la vente et sa facture définitive suivent leurs circuits propres.

# 6 Showroom & Réception

Le showroom organise l’accueil physique, la file d’attente, l’affectation commerciale et les essais routiers. Il relie une visite à un client ou un prospect déjà connu lorsque cela est pertinent, et permet de créer un prospect CRM depuis une visite admissible. **Chemin :** Showroom & Réception (`/showroom`). Les données et les conseillers proposés suivent le périmètre de l’agence ; les boutons dépendent des permissions `showroom.view`, `showroom.visitor.create`, `showroom.assign`, `showroom.visitor.update` et `showroom.status.update`.

## 6.1 File d’accueil et visites

### Consulter la file

À l’ouverture, la période **Aujourd’hui** est sélectionnée. Choisissez **Tous** ou **Période personnalisée** pour élargir la recherche ; la période personnalisée demande une date de début et une date de fin cohérentes. La recherche porte sur le nom ou le téléphone. Le tri peut se faire par **Heure d’arrivée**, **Statut**, **Commercial affecté** ou **Durée d’attente**, dans l’ordre croissant ou décroissant. L’affichage **Tableau** répartit les visites entre **En attente**, **Affectés**, **En cours** et **Terminées** ; **Liste** présente notamment contact, arrivée, motif, conseiller, véhicule, statut, origine et attente. La pagination affiche six visites par page.

Ouvrez **Voir le détail** dans les actions secondaires `•••` ou cliquez sur le nom en vue Liste. Le détail présente la visite et ses essais. Quand la visite est sélectionnée, les boutons **Fiche visite PDF** et, pour chaque essai lié, **Essai … PDF** donnent accès aux documents correspondants. Une liste vide sous un filtre ne signifie pas qu’aucune visite n’existe : revenez à **Tous** et effacez la recherche avant de conclure.

### Enregistrer un visiteur

1. Avec `showroom.visitor.create`, cliquez sur **Enregistrer un visiteur**. Choisissez **Agence d’accueil** si plusieurs agences sont proposées.
2. Renseignez **Nom et prénom** (obligatoire), puis le **Téléphone** si disponible. Sélectionnez le **Motif** ; ajoutez éventuellement le **Modèle recherché** et un **Véhicule ciblé** disponible dans l’agence.
3. Consultez les rapprochements proposés avec des fiches clients ou prospects existantes. Si la personne est déjà connue, utilisez **Rattacher** à la fiche appropriée au lieu de créer une identité concurrente.
4. Si une visite semblable existe déjà aujourd’hui dans la même agence, ouvrez **Voir la visite existante**. **Enregistrer quand même** ne convient qu’à une nouvelle visite réellement distincte ; une correspondance forte par téléphone demande une confirmation explicite.
5. Cliquez sur **Ajouter à la file** et vérifiez la nouvelle visite, son numéro de file et son statut dans la période du jour.

La création d’une visite ne crée pas d’elle-même une vente, un devis ou un encaissement. Le client ou prospect éventuellement rattaché reste une fiche distincte. Exemple fictif : « Visiteur Recette A » demande à voir un modèle disponible ; l’agent vérifie d’abord la liste des visites du jour, puis l’ajoute à la file de l’agence A.

### Affecter, prendre en charge et clôturer

Pour une visite **En Attente** ou **Affecté**, le sélecteur **Affecter le conseiller / Réaffecter le conseiller** propose les commerciaux actifs de l’agence avec `showroom.assign`. Après affectation, le conseiller reçoit une notification. **Prendre en charge** demande de choisir un véhicule disponible dans l’agence ; la confirmation arrête le chronomètre d’attente et fait entrer la visite dans l’entretien. L’action **Annuler** est présente dans les actions secondaires uniquement avant la prise en charge, sous permission de changement de statut.

Une visite d’origine Showroom **En Entretien**, sans essai actif ou planifié, peut être **Clôturée** avec un **Résultat commercial** : **Relance à prévoir**, **Prospect créé**, **Devis**, **Vente** ou **Sans suite**. Ce choix enregistre le résultat de la visite ; il ne remplace pas la création effective du devis ou de la vente dans leurs modules respectifs. Après clôture, **Créer le prospect CRM** apparaît sur une visite **Terminée** sans prospect lié, si la permission le permet. La conversion crée le prospect et une opportunité associée ; vérifiez le numéro de prospect obtenu dans le CRM. Ne clôturez pas une visite portant encore un essai en cours ; terminez d’abord l’essai et vérifiez son retour.

| État affiché | Signification pratique | Action principale visible selon droits |
| --- | --- | --- |
| En Attente | Visiteur dans la file, avant affectation ou prise en charge. | Affecter, prendre en charge ou annuler. |
| Affecté | Conseiller désigné, visite non encore prise en charge. | Réaffecter ou prendre en charge. |
| En Entretien | Prise en charge commencée. | Organiser un essai ou clôturer sans essai actif. |
| Terminé | Visite clôturée avec résultat commercial, ou essai et visite terminés. | Consulter la fiche et les documents ; créer un prospect CRM si aucun n’est lié et si la visite Showroom est admissible. |
| Annulé | Visite retirée de la file active. | Consulter l’historique disponible. |

## 6.2 Essai routier

Un essai se prépare depuis une visite **En Entretien**, avec `showroom.visitor.update`. Le véhicule doit être disponible et non réservé par un autre essai. Si la visite provient du CRM, le bouton peut être bloqué jusqu’à la planification du rendez-vous préalable ; respectez le message affiché. Une réservation conserve le créneau avant le départ, tandis qu’un lancement immédiat enregistre le départ sans cette étape.

1. Cliquez sur **Planifier un essai** ou **Lancer un essai**. Dans **Organiser un essai routier**, choisissez le **Véhicule**, éventuellement un **Commercial**, puis renseignez la **Durée (minutes)** et le **Numéro du permis** (obligatoires). Contrôlez le **Kilométrage de départ** proposé depuis la fiche véhicule.
2. Pour une réservation, cochez **Programmer pour plus tard** et renseignez **Date et heure** ; cliquez sur **Réserver l’essai**. Pour un départ immédiat, laissez cette case décochée et cliquez sur **Démarrer l’essai maintenant**.
3. Sur un essai planifié, ouvrez **Détail de la visite** pour vérifier heure prévue et durée. Avant le départ, **Modifier** permet de reprogrammer véhicule, conseiller, date et durée ; **Annuler** retire la réservation. Cliquez sur **Démarrer l’essai** ou **Lancer l’essai** pour enregistrer le départ au moment voulu.
4. Au retour, cliquez sur **Clôturer**, renseignez le **Kilométrage de retour** (obligatoire, au moins égal au départ) et éventuellement **Avis du client**, puis confirmez. Le retour enregistre la durée réelle et termine l’essai et la visite.
5. Ouvrez à nouveau le détail pour contrôler les heures prévues et réelles, la durée, le véhicule et les documents PDF de la visite et de l’essai.

**À vérifier avant un départ.** Un véhicule déjà engagé dans un essai ne doit pas être choisi pour un second départ concurrent. Si l’essai ne peut pas être lancé, vérifiez disponibilité du véhicule, permission, état de la visite et éventuel rendez-vous CRM requis. Une fin de visite ne formalise ni commande, ni vente, ni remise de véhicule ; ces étapes se traitent dans le circuit commercial.

# 7 Fiches Clients 360°

Le référentiel client identifie les particuliers et les entreprises de l’agence active. Il relie, selon vos permissions, les contacts, opportunités, véhicules, ventes, devis, ordres de réparation, factures et documents. Un prospect CRM ou un visiteur Showroom n’est pas automatiquement une fiche client : utilisez le parcours commercial prévu pour créer ou lier cette fiche quand une opération l’exige. La création et la modification requièrent respectivement `customers.create` et `customers.update`; la consultation requiert `customers.view`. Le périmètre de lecture et les données connexes dépendent de l’agence active et des permissions de chaque domaine.

## 7.1 Rechercher et créer un client

**Chemin.** Menu **Commercial & Ventes → Fiches Clients 360°** (`/customers`). La liste affiche code, identité, type, coordonnées, ville, conseiller et classification. La recherche porte sur code, nom, entreprise, e-mail et téléphone ; le filtre **Tous types / Particuliers / Professionnels & Flottes** complète la recherche. La pagination serveur propose 15, 30 ou 50 clients par page. Un résultat vide après filtre signifie seulement qu’aucun client du périmètre visible ne correspond aux critères ; retirez les filtres et vérifiez l’agence avant de conclure à l’absence d’une fiche.

### Créer une fiche

1. Recherchez d’abord le nom, l’e-mail ou le téléphone dans l’agence active. Une même identité de contact ne doit pas être créée deux fois dans cette agence.
2. Cliquez sur **Nouveau Client**. Choisissez **Particulier** ou **Professionnel / Entreprise** ; la civilité s’adapte au type.
3. Pour un particulier, renseignez obligatoirement le **Nom** ; pour une entreprise, la **Raison sociale / Société**. Renseignez au moins un **Téléphone** ou un **Email**. Le prénom, l’autre coordonnée, l’adresse, le code postal et la ville sont facultatifs dans ce formulaire. La ville est proposée à partir de l’agence active lorsqu’elle est renseignée.
4. Contrôlez la saisie du téléphone et de l’e-mail. Cliquez sur **Enregistrer le client** une seule fois. L’ERP refuse une identité dont l’e-mail ou le téléphone correspond déjà à une fiche de l’agence ; dans ce cas, ouvrez la fiche existante plutôt que d’altérer les coordonnées pour contourner le contrôle.
5. Vérifiez le message **Client enregistré**, puis recherchez le client ou ouvrez sa **Vue 360°**. Le code client est attribué automatiquement. La création ne constitue ni une vente, ni un encaissement, ni une ouverture d’OR.

**Exemple fictif.** Pour une entreprise souhaitant acheter une flotte, choisissez **Professionnel / Entreprise**, saisissez la raison sociale et un téléphone professionnel. Vérifiez ensuite que la fiche apparaît dans l’agence active avant d’ouvrir une vente depuis la fiche.

**Correction.** Si une coordonnée est erronée, utilisez **Modifier le client** dans la fiche avec `customers.update`. Il n’y a pas de bouton de suppression du client dans ces écrans. Une erreur de doublon doit conduire à vérifier l’identité déjà enregistrée.

## 7.2 Lire et mettre à jour la fiche Client 360°

**Chemin.** Depuis la liste, cliquez sur une ligne ou sur **Vue 360°** (`/customers/:id`). L’en-tête montre le client, son code et son type. **Fiche PDF** ouvre la fiche officielle du client ; elle reprend les informations enregistrées et les notes. **Modifier le client** est affiché avec `customers.update`. **Créer Vente** et **Nouveau RDV / OR** ouvrent les parcours correspondants uniquement avec les permissions de création de ces domaines.

### Modifier l’identité

1. Vérifiez le code client et l’agence de la fiche. Cliquez sur **Modifier le client**.
2. Corrigez les champs utiles : type, prénom, nom, raison sociale, téléphone, téléphone secondaire, e-mail, adresse, code postal, ville, pays ou notes. Le code client n’est pas un champ de saisie de cette fenêtre.
3. Cliquez sur **Enregistrer**. Au moins un téléphone ou e-mail doit rester renseigné. Le serveur contrôle de nouveau les doublons de coordonnées dans l’agence.
4. Rouvrez l’en-tête, les coordonnées et la **Fiche PDF** si une version à jour doit être communiquée. Une modification de la fiche ne réécrit pas les documents historiques déjà émis.

### Gérer les contacts d’une entreprise ou d’un particulier

1. Dans l’onglet **Contacts**, cliquez sur **Ajouter un contact** avec `customers.update`. **Prénom** et **Nom** sont obligatoires ; **Fonction**, **Téléphone**, **E-mail** et **Contact principal** sont facultatifs.
2. Cliquez sur **Enregistrer** et vérifiez la nouvelle ligne. **Modifier** permet de corriger un contact actif, notamment son caractère principal.
3. Pour retirer un contact de l’usage courant, cliquez sur **Désactiver** et confirmez. Le contact reste dans l’historique. **Réactiver** le rend de nouveau actif ; **Historique** affiche les opérations et leurs auteurs.
4. N’utilisez pas la suppression physique : elle est désactivée par l’API. Un contact inactif doit être réactivé avant modification.

### Consulter les relations métier

Les onglets visibles dépendent des permissions : **Timeline Événements** (`customers.history.view`), **Contacts**, **Opportunités** (CRM), **Véhicules Rattachés**, **Ventes & Devis**, **Atelier SAV & OR**, **Facturation** et **Documents**. Les collections paginées proposent 7, 15 ou 30 éléments par page. Chaque domaine reste soumis à sa propre permission et à son propre scope : une fiche client accessible ne garantit pas l’accès à toutes ses ventes ou factures.

Ouvrez la vente, l’OR ou le véhicule depuis sa ligne pour agir dans le module responsable. L’onglet **Documents** répertorie les documents client actifs et propose **Télécharger** avec `ged.view`. La fiche 360° sert à recouper les informations, sans valider à elle seule un paiement, une livraison ou une réparation. Si un onglet attendu manque, vérifiez l’habilitation de ce domaine et l’agence active ; si une liste est vide, contrôlez également les filtres et le rattachement de la ressource.

**Exemple fictif.** Avant une prise en charge atelier, ouvrez la fiche client et l’onglet **Véhicules Rattachés** pour confirmer le véhicule. Utilisez ensuite **Nouveau RDV / OR** si l’action est proposée, puis contrôlez l’OR créé dans **Atelier SAV & OR**. Le dossier client permet le suivi, tandis que la réception et la facturation SAV se traitent dans l’atelier.

# 8 Stock Véhicules (VN/VO)

Ce module suit les unités physiques et les modèles commandés pour l’agence autorisée. Une **commande de modèle** porte une quantité et un reliquat ; une **fiche véhicule** identifie une unité avec son VIN, son statut et son emplacement. Les informations commerciales, photographies et coûts sont distinctes du stock physique. Une vente, une livraison ou un OR se traite dans son module propre. Les droits de consultation, de création, de mise à jour, de statut, de finances et de transfert sont séparés : `vehicles.view`, `vehicles.create`, `vehicles.update`, `vehicles.status.update`, `vehicles.financials.view`, `vehicles.assign_agency`. Les commandes de modèles utilisent `vehicles.catalog.view` et `vehicles.catalog.manage`.

## 8.1 Consulter et enregistrer une unité en stock

**Chemin.** **Commercial & Ventes → Stock Véhicules (VN/VO) → Véhicules en stock** (`/vehicles`). Choisissez **Grille** ou **Tableau**. La liste recherche marque, modèle, VIN et immatriculation ; elle filtre le stock actif, les vendus/livrés ou tous les véhicules, ainsi que VN/VO, marque, modèle, emplacement, statut et énergie. Les compteurs distinguent notamment la présence physique et les véhicules en commande. **Réinitialiser** retire les filtres ; la pagination permet de parcourir la liste. **Inventaire PDF** produit le document correspondant aux filtres courants, pas seulement à la page affichée.

### Enregistrer un véhicule VN/VO

1. Recherchez d’abord le VIN pour éviter une seconde fiche de la même unité. Vérifiez l’agence de rattachement et l’autorisation `vehicles.create`, puis cliquez sur **Entrer en stock**.
2. Dans **A — Identification et rattachement**, choisissez **VN** ou **VO**, un **Statut initial** et renseignez obligatoirement **Marque**, **Modèle** et **VIN**. Le VIN doit comporter exactement 17 caractères valides et rester unique. La version, l’immatriculation, la localisation et les caractéristiques avancées dépendent des données disponibles.
3. Complétez les caractéristiques techniques, la garantie et les informations commerciales utiles. Les montants financiers ne sont proposés que dans le périmètre autorisé. Si un défaut de réception est signalé, renseignez sa description et, lorsqu’une réduction est appliquée, son motif ; contrôlez le prix après réduction avant validation.
4. Ajoutez éventuellement des photographies JPEG, PNG ou WebP. Elles sont facultatives ; l’image illustrative d’une commande de modèle ne remplace pas une photographie réelle de l’unité.
5. Enregistrez puis recherchez la fiche créée. Contrôlez VIN, numéro de stock, agence, statut, prix autorisé et emplacement. La création ne génère pas à elle seule une vente ou une livraison.

**Quand l’utiliser.** Ce parcours sert à identifier une unité commerciale physique. Pour une commande de plusieurs véhicules avant réception, utilisez **Modèles sur commande**. Un véhicule extérieur confié à l’atelier suit le parcours SAV, pas une entrée fictive au stock commercial.

**Exemple fictif.** Enregistrez un VO de recette avec un VIN fictif conforme et le statut **Réceptionné** ; vérifiez ensuite que la fiche apparaît dans **Véhicules en stock** et que son numéro de stock est généré. Une erreur de VIN ou un doublon doit être corrigé avant de poursuivre.

## 8.2 Commander un modèle et enregistrer les réceptions

**Chemin.** **Stock Véhicules (VN/VO) → Modèles sur commande** (`/vehicles?section=models`). L’onglet est accessible avec `vehicles.catalog.view` ou `vehicles.catalog.manage`. La liste affiche référence, marque, modèle, date, quantité commandée, quantité réceptionnée, reste et état ; la recherche et les filtres portent sur référence, marque, modèle et état.

1. Avec `vehicles.catalog.manage`, cliquez sur **Nouvelle commande**. Sélectionnez une **Marque** et un **Modèle** existants. Pour une nouvelle référence, utilisez explicitement **+ Ajouter** après saisie ; une simple saisie libre sans confirmation ne suffit pas. La **Version** est facultative et n’est sélectionnable que pour un modèle existant.
2. Renseignez la **Quantité** entière de 1 à 1 000. Une photographie illustrative JPEG, PNG ou WebP peut être ajoutée ; elle est commune à la commande. Cliquez sur **Créer la commande**.
3. Contrôlez la référence générée et l’état **En commande**. **Consulter** donne les quantités, l’auteur, les réceptions et les véhicules liés. **Voir les véhicules** filtre les fiches individuelles issues de cette commande.
4. À l’arrivée effective d’une partie du lot, cliquez sur **Réceptionner**, saisissez une quantité entière comprise entre 1 et le reliquat, puis **Confirmer la réception**. Contrôlez la nouvelle quantité réceptionnée, le reliquat et les unités correspondantes.
5. Répétez pour les livraisons partielles : l’état devient **Partiellement réceptionnée** tant qu’il reste des unités, puis **Réceptionnée** une fois le reliquat nul. L’historique des réceptions conserve date, responsable et unités liées.

**À éviter.** Ne confirmez pas une réception pour des véhicules non arrivés. Ne confondez pas l’illustration du modèle avec la photo de chaque unité. Si une commande attendue manque, vérifiez agence, filtres et permission avant de la recréer.

**Exemple fictif.** Commandez trois unités d’un modèle de recette. Réceptionnez une unité, vérifiez **1 réceptionnée / 2 restantes**, puis réceptionnez les deux autres et vérifiez l’état final et la liste des trois véhicules.

## 8.3 Fiche véhicule, statut, emplacement et documents

**Chemin.** Cliquez sur un véhicule de la liste pour ouvrir `/vehicles/:id`. L’en-tête présente marque, modèle, version, VIN, immatriculation, numéro de stock et statut. Les onglets **Caractéristiques & Équipements**, **Décomposition des Coûts & Marges**, **Cycle de Vie & Traçabilité** et **GED & Documents Associés** apparaissent selon les permissions financières et documentaires. **Fiche A4** ouvre la fiche du véhicule ; une illustration de modèle doit être identifiée comme telle.

### Modifier une unité et ses photographies

Avec `vehicles.update`, **Modifier** corrige les données d’une unité encore modifiable. Les coûts et marges sont réservés à `vehicles.financials.view`. La galerie permet d’ajouter, choisir comme principale ou retirer des photographies avec `vehicles.images.manage`. Les documents associés s’ajoutent et se téléchargent selon les droits GED. Les unités **Vendues** ou **Livrées** sont verrouillées pour ces modifications courantes : ne créez pas une seconde fiche pour contourner ce verrouillage.

### Changer le statut

Avec `vehicles.status.update`, choisissez une transition proposée dans le sélecteur **Statut actuel** et renseignez le **Motif obligatoire du changement de statut**. Les options manuelles affichées dans la fiche comprennent **En commande**, **En transit**, **Réceptionné**, **En préparation**, **Disponible** et **Démonstration** selon le statut courant ; le serveur valide la transition demandée. Les états **Réservé**, **Vendu** et **Livré** ne figurent pas dans ce sélecteur et relèvent des opérations métier qui les produisent. Vérifiez ensuite le badge et **Cycle de Vie & Traçabilité**. **Créer Vente** n’est proposé que sur un véhicule **Disponible** avec la permission correspondante ; **Générer une pro forma** ouvre le circuit commercial sans vendre l’unité.

### Changer d’emplacement ou d’agence

1. Avec `vehicles.assign_agency`, utilisez **Changer d’emplacement** pour déplacer l’unité dans la même agence. Choisissez un emplacement actif ou **Non affecté**, saisissez un motif, puis validez. Vérifiez le nouvel emplacement et le mouvement.
2. Pour une autre agence, cliquez sur **Transférer vers une agence**, choisissez la destination autorisée et saisissez le motif obligatoire. Référence et observations sont facultatives. **Initier le transfert** ouvre un dossier **En attente d’expédition** ; l’agence source confirme ensuite l’expédition, ce qui met le véhicule **En transit**.
3. L’agence destinataire confirme la réception dans un emplacement actif. La fiche change alors d’agence et le dossier devient **Reçu**. Une annulation avant expédition clôt le transfert ; une annulation après expédition exige un retour physique confirmé par l’agence source. Consultez l’historique des transferts avant de recommencer une opération.

Un véhicule réservé, vendu, livré ou déjà en transit ne peut pas être transféré entre agences par ce parcours. Les habilitations de la destination sont contrôlées ; un simple changement d’agence active ne réalise aucun transfert physique. Les mouvements et documents d’archive restent la preuve de l’opération.

**Exemple fictif.** Déplacez un véhicule disponible du parc vers le showroom de la même agence, puis vérifiez sa localisation dans la fiche et dans la liste filtrée par emplacement. Pour un transfert entre agences, vérifiez séparément l’expédition et la réception : l’initiation seule ne change pas l’agence du véhicule.

# 9 Ventes & Devis

Une vente lie un client de l’agence à une unité disponible et à un conseiller habilité. Elle réserve le véhicule mais ne réalise pas l’encaissement : la facture et chaque règlement suivent le circuit **Facturation & Règlements**. La livraison suit ensuite son propre contrôle. Les devis véhicules déjà enregistrés sont consultables dans le second onglet ; leur création n’est pas actuellement ouverte par l’interface courante (voir § 5.2). Les habilitations distinguent notamment `sales.view`, `sales.create`, `sales.assign`, `sales.discount.manage`, `sales.tax.override`, `sales.confirm`, `sales.update` et `sales.cancel`.

## 9.1 Liste et nouvelle vente

**Chemin.** **Commercial & Ventes → Ventes & Devis → Ventes** (`/sales`). La liste montre numéro, date, client, véhicule, montant TTC, mode de règlement, conseiller et statut. Recherchez par client, numéro ou modèle ; filtrez par statut, triez par date, référence, client, montant ou statut, puis ouvrez **Détail**. La pagination est indépendante des filtres ; une liste vide après filtrage ne prouve pas l’absence du dossier.

### Créer une vente directe

1. Avec `sales.create`, cliquez sur **Nouvelle Vente** depuis la liste, ou **Créer Vente** depuis une fiche client ou un véhicule disponible. Vérifiez l’agence active : le client et le véhicule doivent lui appartenir.
2. Dans l’étape **Client**, sélectionnez une fiche client existante. Dans **Véhicule**, choisissez une unité **Disponible**. Une unité associée à un prospect reste soumise à la disponibilité et au périmètre ; si elle n’est plus éligible, choisissez une autre unité autorisée.
3. Dans **Conditions**, vérifiez le commercial. La réaffectation à un autre commercial exige `sales.assign` dans un périmètre admissible ; sinon la vente utilise l’utilisateur courant. La **Remise commerciale** est disponible avec `sales.discount.manage` et ne peut pas dépasser la marge permise par le prix minimum. La fiscalité est issue de la configuration ; `sales.tax.override` permet, pour une vente directe, de choisir **Soumis à TVA / Sans TVA** et **Prix HT / Prix TTC**.
4. Renseignez une décision explicite de **Garantie contractuelle** : applicable avec durée en mois (et éventuellement plafond kilométrique), ou non applicable. Une décision indéterminée bloque l’enregistrement dans cet assistant. Ajoutez des **Notes** si nécessaire.
5. Dans **Validation**, relisez client, véhicule, conseiller, agence, prix, remise, fiscalité, total et garantie. Cliquez sur **Enregistrer la vente** une seule fois. Contrôlez le numéro du dossier et le véhicule désormais réservé.

**Effet financier.** L’assistant enregistre la vente avec un acompte initial nul. Pour encaisser, il faut émettre ou ouvrir la facture liée puis enregistrer chaque versement séparément avec une permission financière. Ne traitez pas le montant affiché dans la vente comme un paiement reçu.

**Exemple fictif.** Sélectionnez un client de recette et un véhicule disponible affiché à 10 000 000 FCFA HT. Sans remise, contrôlez le total calculé selon la TVA de l’agence et la décision de garantie, puis vérifiez la réservation de l’unité et l’absence de règlement.

## 9.2 Propositions et devis existants

**Chemin.** Onglet **Devis** (`/sales/quotations`). La table **Propositions et devis** affiche référence, client, véhicule, commercial, montant et statut. Triez par date, référence, client, montant ou validité ; ouvrez **PDF** lorsque l’archive est disponible. **Finaliser l’archivage** apparaît pour certains devis émis ou en négociation dont l’archive officielle manque, avec `quotations.validate`. Le détail de l’opportunité CRM expose les actions de suivi et de transformation autorisées par son statut.

**Limite actuelle.** Le composant technique de composition d’un nouveau devis multivéhicule existe, mais aucun écran actif ne l’ouvre. Ne cherchez donc pas un bouton de création dans cette liste et ne confondez pas la pro forma avec un devis. Pour une offre nouvellement saisie depuis l’interface présente, utilisez la **Facture pro forma** si elle correspond au besoin (§ 5.3). Un devis préexistant peut être consulté et traité selon les actions effectivement visibles. Son émission ou son PDF ne constitue ni une vente, ni un encaissement.

## 9.3 Dossier de vente, confirmation et annulation

**Chemin.** Depuis la liste, ouvrez `/sales/:id`. Le dossier présente le bon de commande, le prix et la fiscalité, la garantie, l’état financier, les règlements autorisés et les accès à la facture et au planning de livraison. **Imprimer Bon de Commande** ouvre le PDF officiel ; si son archive manque après confirmation, **Finaliser l’archivage** permet une nouvelle tentative. **Modifier les notes** n’est proposé que dans les premiers états admissibles avec `sales.update`.

### Faire progresser la vente

Avec `sales.confirm`, utilisez uniquement l’action proposée dans l’en-tête : **Confirmer la vente**, puis **Lancer la préparation**, puis **Déclarer prêt à livrer**. Les deux dernières étapes exigent une facture émise et soldée, ou une autorisation financière de livraison active couvrant le solde restant. Si le bouton est désactivé, ouvrez la facture et contrôlez son reste dû ou l’autorisation ; n’enregistrez pas un paiement fictif pour forcer la transition. Une fois **Prêt à livrer**, **Planifier la livraison** ouvre le module Livraisons. Le dossier peut montrer des statuts historiques supplémentaires : utilisez toujours les actions réellement proposées par son état et votre permission.

### Garantie, facture et règlements

La décision de garantie peut être corrigée avant activation de la garantie et avant livraison, avec `sales.update`. **Créer la facture de vente** ouvre Facturation lorsque la vente n’a pas encore de facture et que `billing.invoice.create` est accordée. Si une facture existe, **Voir la facture et les règlements** ou **Enregistrer un règlement** mène à son détail selon `billing.payment.collect`. La liste des paiements et le reste à payer ne sont visibles qu’avec les permissions financières correspondantes. Une livraison physique ne se déduit pas du seul statut financier.

### Annuler une vente admissible

Avec `sales.cancel`, **Annuler la vente** demande un motif obligatoire. Une vente livrée ou déjà engagée dans la livraison ne se corrige pas par cette action. Si des sommes ont été encaissées, l’interface demande une régularisation : créer l’avoir nécessaire sur la facture, rembourser les sommes reçues, puis revenir au dossier. Après annulation acceptée, le statut **Annulée** et le **Justificatif d’annulation** sont consultables ; le paiement, le remboursement et l’avoir gardent leurs propres traces. Ne créez pas une seconde vente pour contourner un blocage financier.

**Vérification.** Après chaque transition, contrôlez le badge, le bon de commande archivé, le statut du véhicule et, selon l’étape, la facture, son solde et le dossier de livraison. Une erreur de permission, de disponibilité, de prix minimum ou de garantie doit être résolue à sa source avant une nouvelle tentative.

# 10 Livraisons

La livraison part d’une **vente prête à livrer**. Elle contrôle le rendez-vous, les étapes de préparation, le règlement ou son autorisation, les documents remis et le procès-verbal (PV). La vente, la facture et la livraison gardent chacune leur propre statut. Une facture émise ne vaut donc pas remise du véhicule.

## 10.1 Planning des livraisons

**Accès.** **Livraisons véhicules** (`/deliveries`), permission `delivery.view` pour consulter et `delivery.schedule` pour planifier, dans l’agence autorisée. Les indicateurs distinguent total, planifiées, en préparation, prêtes et livrées. La recherche porte notamment sur le client, le téléphone et le VIN ; le filtre **Tous les statuts** permet de choisir planifiée, préparation, contrôle qualité, prête, livrée ou annulée. Triez par date prévue, référence, client ou statut ; choisissez **Cartes** ou **Liste** et utilisez la pagination. L’écran sépare une liste vide normale d’une erreur de chargement assortie de **Réessayer**.

### Planifier une vente prête

1. Dans **Ventes à planifier**, choisissez **Planifier maintenant**, ou utilisez **Planifier** en haut de page. Le dossier de vente peut aussi ouvrir ce formulaire directement.
2. Sélectionnez une **Vente prête**. Seules les ventes au statut prêt à livrer, accompagnées d’une facture émise dont le solde est réglé ou couvert par une autorisation financière admissible, sont proposées. Une vente déjà rattachée à une livraison non annulée ne peut pas être planifiée une seconde fois.
3. Choisissez un **Responsable livraison** actif pour cette agence. Indiquez la **Date et heure** locales obligatoires ; ajoutez des **Notes client** si nécessaire.
4. Cliquez sur **Planifier**. Ouvrez le dossier créé et vérifiez le numéro, le client, le véhicule, le responsable et la date. Une checklist est associée à la livraison.

Si aucune vente ou aucun responsable n’est proposé, contrôlez d’abord le statut de vente, sa facture, la couverture du solde, les droits et l’affectation du responsable dans l’agence active. Ne créez pas une deuxième vente pour contourner l’absence d’un candidat.

**Planning PDF.** Choisissez la date dans le champ **Date du planning PDF**, puis **Planning PDF**. Cette date sert à l’impression du planning ; elle ne filtre pas la liste affichée. Le bouton **PV** d’une livraison ouvre son document lorsqu’il est disponible et que l’utilisateur a le droit documentaire requis. Une erreur d’ouverture n’est pas un état vide.

## 10.2 Dossier de livraison

**Accès.** Ouvrez une livraison depuis `/deliveries` (`/deliveries/:id`). La fiche montre le rendez-vous, le responsable, le VIN, le solde si vous avez `billing.payment.view`, la garantie, les étapes, les services et les documents selon vos permissions. Les boutons dépendent du statut et des droits ; `delivery.prepare` commande les transitions, `delivery.checklist.manage` les contrôles, `delivery.schedule` le report, `delivery.cancel` l’annulation, `delivery.signature.capture` et `delivery.complete` la finalisation.

### Préparer et valider

1. À l’état **planifiée**, vérifiez les **Étapes applicables à figer au démarrage**. Cochez les catégories réellement applicables, puis **Démarrer la préparation**. Leurs libellés, leur ordre et leurs obligations sont alors conservés dans le dossier ; au moins une catégorie doit être sélectionnée.
2. À l’état **en préparation**, ouvrez **Checklist par étapes**, marquez chaque contrôle réalisé et vérifiez le compteur des éléments obligatoires. Cliquez sur **Contrôle opérationnel** pour passer au contrôle qualité.
3. Au **contrôle qualité**, terminez tous les points obligatoires, puis **Valider pour livraison**. Cette action est indisponible tant que les obligations ne sont pas complètes. Le dossier devient **prêt**. Les transitions de retour vers la préparation sont gérées par le circuit existant ; ne reprenez pas une livraison finalisée ou annulée.

### Vérifier le solde et les services

La remise exige une facture soldée **ou** une autorisation financière valide qui couvre le solde actuel. L’encadré **Autorisation financière de livraison** affiche le total, le payé, le solde et l’historique. Avec `delivery.financial_override.authorize` en périmètre d’agence, **Autoriser la livraison avec solde** exige un motif ; les informations de garantie, d’échéance et de modalités sont facultatives. Une autorisation insuffisante après évolution du solde doit être renouvelée. **Révoquer l’autorisation** demande aussi un motif. Cette dérogation autorise la livraison ; elle ne constitue pas un règlement et la facture reste encaissable. Les justificatifs associés s’ouvrent dans la GED.

Avec `delivery.service.view`, **Services additionnels** montre les prestations et leurs factures. Avant la remise et avec `delivery.service.add`, sélectionnez un service du catalogue, la quantité positive et **Ajouter et facturer**. Le prix est imposé par le catalogue et la devise doit correspondre au dossier. L’ajout crée une facture complémentaire distincte dans **Facturation & Règlements**, sans encaissement automatique. Vérifiez son solde avant la remise.

### Documents physiques et PV

Dans **Documents de livraison**, le contrôle **remis physiquement** est distinct de la présence d’un fichier **archivé GED**. Marquez chaque document effectivement reçu ; les documents obligatoires doivent tous l’être. **Ajouter au dossier** demande un nom et accepte éventuellement un PDF, un PNG ou un JPEG ; le nouvel élément est obligatoire et initialement non reçu. **Télécharger** récupère une pièce archivée. N’indiquez pas qu’un document a été remis uniquement parce que son fichier existe.

Avant **Finaliser et générer le PV**, vérifiez le statut prêt, les contrôles obligatoires, les documents physiques obligatoires, le règlement ou la dérogation valide et la décision de garantie dans le dossier de vente. Renseignez le **Nom du réceptionnaire** et le **Kilométrage à la remise** (au moins le kilométrage déjà enregistré), puis cochez l’attestation de remise opérationnelle. Un cachet institutionnel peut être choisi si les permissions et une version active le permettent. La finalisation actualise la vente et le véhicule, active la garantie applicable et produit le PV. **Aucune signature numérique du client n’est capturée dans ce formulaire** : imprimez le PV, faites-le signer manuscritement par les parties et archivez le scan dans la GED.

**Reporter** demande une nouvelle date et heure locales et un motif. **Annuler** exige un motif ; une livraison livrée ou annulée est en lecture seule. Le **PV PDF** reste accessible selon le droit documentaire. Exemple fictif : pour une vente de 12 000 000 FCFA dont 10 000 000 FCFA sont encaissés, une dérogation couvrant au moins les 2 000 000 FCFA restants peut lever le blocage de remise ; elle ne réduit pas la créance de 2 000 000 FCFA.

## 10.3 Retour après livraison

Le bouton **Initier un retour post-livraison** n’apparaît que sur une livraison déjà livrée, avec `vehicle.return.create`. Décrivez le motif : l’ERP ouvre un **dossier de retour séparé** (`/vehicle-returns/:id`), sans réécrire la vente, la facture ni le PV d’origine. `vehicle.return.view` permet de consulter le dossier et sa piste d’audit.

| Étape du dossier | Action et contrôle |
| --- | --- |
| Demande | **Inspection contradictoire** : avec `vehicle.return.inspect`, renseignez kilométrage, état général, dommages et notes, puis **Valider l’inspection**. |
| Inspecté | Avec `vehicle.return.approve`, saisissez une justification et choisissez **Approuver** ou **Rejeter**. Le rejet arrête le parcours ; l’approbation ouvre la résolution. |
| Approuvé | Avec `vehicle.return.financial.resolve`, ajoutez au besoin des **Retenues justifiées** (catégorie, libellé, justification et montant). Choisissez explicitement les factures à créditer, saisissez la justification de résolution, puis **Créer les avoirs et remboursements**. Les services complémentaires peuvent être conservés. Le remboursement ne dépasse ni l’avoir ni les sommes encaissées après retenues. |
| Résolu financièrement | Avec `vehicle.return.stock.receive`, choisissez l’emplacement et **Réceptionner** le véhicule physiquement. |
| Véhicule réceptionné | Choisissez l’emplacement et la **Décision de remise en stock** : remise en vente comme occasion, reconditionnement ou maintien hors vente. Cliquez sur **Valider la décision stock**. |
| Stock décidé | **Clôturer et générer le PV** produit un document officiel immuable. **PV officiel** le télécharge lorsqu’il est archivé. |

La fiche conserve le détail des avoirs, retenues, remboursements et événements. Les boutons **PDF de l’avoir** et, dans un cas d’archive manquante ou historique, **Finaliser l’archivage** sont réservés aux états et permissions correspondants. Ne recréez pas une vente ou une livraison pour enregistrer un retour, et ne remettez pas le véhicule en vente avant la décision de stock.

# 11 SAV

Le SAV couvre la réception, le diagnostic, le devis, l’ordre de réparation, les pièces, le pointage, le contrôle qualité, la facture et la restitution.

## 11.1 Accueil SAV et réception d’un véhicule

**Accès.** **SAV / Atelier** (`/service`) affiche, selon les droits, les onglets **Diagnostics SAV**, **Devis SAV**, **Ordres de réparation**, **Facturation SAV**, **Caisse de transit**, **Journal des opérations**, **Reporting SAV** et **Clients extérieurs**. Les permissions séparent la consultation, la création, la préparation, la décision client, la facturation et les finances. Les données suivent l’agence active. Dans **Ordres de réparation**, recherchez par numéro, client, plaque, modèle ou technicien ; filtrez par statut, ouvrez **Détail** et utilisez la pagination. Une liste vide n’équivaut pas à une erreur API.

### Ouvrir un diagnostic

1. Avec `service.diagnostic.create`, choisissez **Nouveau diagnostic**. Sélectionnez **Véhicule interne** ou **Véhicule extérieur** selon l’origine réelle ; ce choix détermine la recherche des clients et véhicules.
2. Pour un véhicule de concession, choisissez le **Client existant** puis le **Véhicule de concession associé**. Une origine historique non renseignée ne peut pas être choisie ici. Pour un véhicule extérieur, saisissez ou confirmez le client et le véhicule proposés après recherche ; réutilisez une fiche existante seulement après vérification explicite. La création d’une fiche client ou d’un véhicule extérieur exige les droits correspondants.
3. Pour un nouveau véhicule extérieur, renseignez marque, modèle, immatriculation et VIN ; la version est facultative. Le VIN comporte exactement 17 caractères alphanumériques sans I, O ni Q. Une immatriculation similaire ou un VIN existant demande une vérification avant toute création.
4. Vérifiez le **Conseiller SAV affecté**, indiquez le **Kilométrage actuel** entier positif ou nul et le **Motif de visite & Symptômes signalés par le client**. La **Fin promise** et les **Observations à la réception** sont facultatives. Le formulaire permet d’ajouter d’autres véhicules au même accueil, chacun avec son kilométrage et son motif.
5. Cliquez sur **Ouvrir un nouveau diagnostic**. Ouvrez la fiche créée et contrôlez le client, le véhicule, le VIN, le conseiller, le kilométrage et les symptômes. Un dossier de réception groupée peut réunir plusieurs diagnostics ; le traitement technique reste individualisé par véhicule.

N’utilisez pas le parcours « véhicule interne » pour un véhicule extérieur : il imposerait une association et une origine incorrectes. Ne recréez ni client ni véhicule pour contourner une correspondance déjà affichée.

## 11.2 Diagnostic gratuit ou payant

**Accès.** **SAV / Atelier** → **Diagnostics SAV**, puis **Ouvrir** (`/service/diagnostics/:id`). La fiche distingue la réception (D01), l’équipe et les conditions tarifaires (D02), le compte rendu (D03), le chiffrage (D04) et le devis avec décision du client (D05). La liste recherche par diagnostic, client, VIN ou immatriculation ; un message spécifique signale une erreur de chargement.

### Équipe, prix et compte rendu

1. À l’étape D02, affectez au moins un technicien et choisissez **Gratuit** ou **Payant**. Pour un diagnostic payant, saisissez le **Tarif HT** positif, choisissez **Avec TVA** ou, avec `service.tax.override`, **Sans TVA — dérogation** avec justification. Indiquez si les frais seront déduits du montant de la réparation acceptée. Enregistrez l’acceptation tarifaire. Ce choix ne vaut ni facture ni paiement.
2. Avec `service.diagnostic.prepare`, **Ouvrir le diagnostic** seulement après acceptation des conditions et affectation d’un technicien. À D03, consignez **Contrôles effectués**, **Constats techniques**, **État de la cause** et **Conclusion du diagnostic** ; précisez la cause quand elle est confirmée ou suspectée. **Enregistrer le brouillon** garde le travail en cours ; **Finaliser le diagnostic** fait progresser le dossier.
3. Ajoutez des **Préconisations structurées** : observation, prestation de main-d’œuvre ou pièce du catalogue. Les quantités positives sont requises pour les lignes valorisées et les pièces utilisent une quantité entière. La ligne recommandée peut être reprise au chiffrage sans être considérée comme déjà facturée.
4. Si le diagnostic est payant et achevé, **Facturer le diagnostic** requiert `billing.diagnostic.invoice`. La facture apparaît séparément avec son état et son solde ; elle peut rester due. Si la réparation est acceptée et l’option de déduction choisie, contrôlez l’imputation dans le chiffrage et la facturation de réparation.

Le chiffrage D04 est décrit au § 11.3. **Clôturer sans réparation** exige un motif et termine ce parcours ; le diagnostic payant conserve sa facturabilité selon les conditions acceptées. Exemple fictif : un diagnostic à 25 000 FCFA HT peut être facturé seul si la réparation n’est pas retenue ; une déduction choisie ne s’applique qu’au parcours de réparation acceptée. Contrôlez toujours la facture effective dans **Facturation SAV**.

## 11.3 Devis SAV

**Accès.** **SAV / Atelier** → **Devis SAV**. L’onglet recherche par devis, client, VIN ou immatriculation et filtre les devis **En attente**, **Acceptés**, **Refusés** ou **En préparation**. **Ouvrir** mène au diagnostic d’origine (`/service/diagnostics/:id`). Ce devis de réparation reste distinct de la facture éventuelle des frais de diagnostic.

### Chiffrer et émettre

1. Après le compte rendu D03, à D04, reprenez les préconisations de pièce ou de main-d’œuvre avec **Reprendre au chiffrage**, ou utilisez **Ajouter la prestation** et **Ajouter une pièce**. Le barème horaire fournit le prix proposé ; saisissez la prestation, les heures et la remise. Une dérogation au prix horaire demande un motif. Vérifiez les quantités, le prix HT, la TVA et les totaux de chaque ligne.
2. Vous pouvez **Modifier** ou **Supprimer** une ligne tant que D04 est actif. Ajoutez au moins une ligne, puis **Valider le chiffrage**. Le dossier passe à D05 ; **Modifier le chiffrage** permet de le rouvrir avant émission lorsque l’action est disponible.
3. Si nécessaire, appliquez une **Remise commerciale globale du devis** dans les limites autorisées. Cliquez sur **Émettre avec TVA** ; **Émettre sans TVA** exige `service.tax.override` et une justification. Pour une réception groupée, tous les diagnostics du groupe doivent être prêts à D05 avant l’émission du devis global.
4. Vérifiez le numéro, le montant et utilisez **Voir le PDF** ou **Télécharger le PDF**. Avec `service.diagnostic.decide`, enregistrez la décision réelle du client par **Enregistrer l’acceptation du devis** ou **Enregistrer le refus**. L’acceptation admissible crée ou relie l’ordre de réparation, ouvrable par **Ouvrir l’OR** ; le refus ne doit pas lancer les travaux.

Un devis exprime un chiffrage soumis au client. Ne le présentez pas comme une facture encaissée ni comme une autorisation de commencer les travaux avant sa décision. Exemple fictif : deux heures à 20 000 FCFA HT et une pièce à 15 000 FCFA HT forment un sous-total de 55 000 FCFA HT avant remise et TVA ; contrôlez les montants réellement calculés à l’écran.

## 11.4 Ordre de réparation

**Accès.** **SAV / Atelier** → **Ordres de réparation** → **Détail** (`/service/repair-orders/:id`), sous `service.order.view`. La liste indique le numéro, le client, le véhicule, les symptômes, le technicien, le montant et le statut. Recherchez et filtrez avant de conclure à l’absence d’un dossier. L’OR créé à partir d’un diagnostic accepté reprend le contexte de réception, le compte rendu, les préconisations et le total accepté ; il ne remplace ni le diagnostic ni le devis archivés.

### Parcours séquentiel de l’OR

Pour les dossiers dotés du parcours actuel, une seule étape opérationnelle est active à la fois ; les étapes terminées restent dans **Historique du parcours**.

| Étape affichée | Action principale | Vérification |
| --- | --- | --- |
| Préparation de l’ordre de réparation | Choisissez l’équipe RH éligible, **Enregistrer l’équipe**, puis **Lancer les travaux**. | Techniciens affectés ; devis et montant acceptés visibles. |
| Réalisation des travaux | Pour chaque intervention, indiquez les heures réelles et **Terminer la tâche**. Quand toutes les tâches et pièces sont traitées, **Terminer les travaux**. | Heures réelles, tâches et consommations. |
| Rapprochement des pièces et travaux | Comparez quantité prévue et réelle, puis **Valider le rapprochement**. | Écarts et pièces réellement utilisées. |
| Contrôle qualité | **Valider** après les contrôles, ou **Refuser** avec motif pour revenir aux travaux. | Résultat et motif dans l’historique. |
| Récapitulatif final | Vérifiez sous-total HT, TVA et total TTC, puis **Finaliser l’ordre**. | Étape **Terminé** et valeurs facturables. |

Les notes d’étape accompagnent l’historique. Une **Remise commerciale supplémentaire**, quand elle est proposée, nécessite un périmètre, une valeur admissible et un motif. Ne corrigez pas un montant accepté par une modification de pièce ou d’heures sans vérifier l’effet sur la facture. Les dossiers historiques peuvent afficher un formulaire d’OR antérieur ; les boutons et préconditions visibles dans ce dossier font foi, avec les mêmes exigences de permission et de traçabilité.

### Facturer et restituer

La facture atelier est émise par le circuit **Facturation SAV**, distinct de la validation opérationnelle. À l’étape **Terminé**, lorsque l’OR est facturé et avec `service.order.handover`, la carte **Restitution du véhicule** apparaît. Renseignez le **Kilométrage de sortie** entier au moins égal à celui de réception et, si nécessaire, les **Observations**. **Remettre le véhicule** est bloqué tant que la facture n’est pas soldée, sauf permission explicite `service.order.handover_unpaid`. Vérifiez ensuite la personne de remise, le kilométrage et le statut. La restitution physique ne doit pas être déduite de la seule émission de la facture.

## 11.5 Techniciens et pointage

Les techniciens opérationnels proviennent des dossiers RH éligibles de l’agence ; l’affectation à un diagnostic ou un OR ne nécessite pas qu’ils possèdent tous un compte utilisateur. À D02, **Enregistrer l’équipe** conditionne l’ouverture du diagnostic. Dans l’OR, l’équipe peut être revue avant le lancement des travaux. Le module **Planning Atelier** (`/workshop`) fournit la planification des interventions et l’historique de leur durée aux utilisateurs habilités.

Sur une fiche d’OR, distinguez **heures prévues**, saisies dans le chiffrage et l’intervention, et **heures réelles**, confirmées à la fin des tâches ou dans les séances de pointage lorsqu’elles sont disponibles. Une tâche non terminée ne doit pas être comptée comme un travail achevé. Contrôlez l’affectation du technicien, le poste ou pont autorisé, la date, le début, la pause éventuelle, la reprise et la fin avant de valider le rapprochement et le contrôle qualité. Les permissions d’affectation, de planning et de pointage sont distinctes ; un bouton absent peut refléter le statut de l’OR ou un droit manquant.

## 11.6 Garantie et prise en charge constructeur

Dans la fiche d’OR, **Prise en charge de cet OR** concerne la décision du constructeur pour les travaux. Elle est distincte du **contrat de garantie du véhicule** et de la répartition financière définitive. Si aucune demande n’existe, la carte l’indique ; ne transformez pas automatiquement l’existence d’un contrat en prise en charge approuvée.

1. Pour une demande en attente, avec `service.warranty.approve`, vérifiez le constructeur. Choisissez **Prise en charge totale** ou **partielle** et saisissez le **N° d’autorisation de prise en charge** avant **Approuver la prise en charge**. Pour **Refuser la prise en charge**, un motif est obligatoire et une confirmation est demandée. Une décision en attente peut bloquer la réception selon le dossier.
2. Après approbation, comparez les **lignes réelles** de pièces et de main-d’œuvre. En mode partiel, indiquez la part HT du constructeur sur chaque ligne ; en mode total, cette part reprend la valeur entière. Avec `service.warranty.manage`, **Enregistrer la répartition**, puis avec le droit d’approbation **Confirmer la répartition finale**. Le récapitulatif sépare prise en charge constructeur et reste du client.
3. La répartition doit être confirmée avant le contrôle qualité lorsque l’OR relève de ce parcours. Après facturation, consultez la **Créance** constructeur : total, montant reçu et solde. Avec `billing.payment.collect`, saisissez montant positif au plus égal au solde, moyen de paiement et référence, puis **Enregistrer le règlement**. Ce règlement ne doit pas être confondu avec un paiement du client.

Les répartitions ne sont plus éditables aux états avancés de l’OR. Exemple fictif : sur 100 000 FCFA HT de travaux, une prise en charge confirmée de 70 000 FCFA HT laisse 30 000 FCFA HT à la charge du client avant les effets fiscaux applicables. Contrôlez les lignes et la créance réelle plutôt que de calculer la part à partir d’un pourcentage supposé.

## 11.7 Facturation, caisses de transit et journal SAV

**Facturation SAV.** L’onglet **Facturation SAV** recherche par facture, OR ou client et filtre **À régler**, **Partiellement réglée**, **Réglée** et **Échue**. Le tableau montre total, encaissé, solde et actions ; la facture reste le support de l’encaissement, tandis que l’OR reste le support des travaux. Les paiements et leurs justificatifs se contrôlent aussi dans **Facturation & Règlements**.

**Caisses opérationnelles.** Dans **Caisse de transit**, les caisses de l’agence portent un nom, les moyens acceptés, un solde et un état. Avec `service.transit.configure`, **Créer une caisse** demande un nom et au moins un moyen de paiement ; **Modifier** adapte la caisse existante. Sous `service.transit.cash.retire`, **Désactiver**, **Réactiver** et **Supprimer** ne sont proposés que si le solde est nul et qu’aucun transfert n’est en attente. Un compte ou moyen non configuré empêche les opérations qui en dépendent.

L’accès direct `/service/transit` ouvre cette section aux utilisateurs disposant de `service.transit.view`, même si les autres onglets SAV ne leur sont pas ouverts.

**Flux et dépenses.** Le paramétrage **Moyen de paiement à configurer** associe le moyen à un compte destinataire, une détention des fonds (service ou trésorerie centrale) et une nature. Pour une dépense opérationnelle autorisée, sélectionnez **Caisse source**, **Moyen de décaissement**, **Montant**, **Nature de la dépense**, **Bénéficiaire**, **Motif** et un **Justificatif** PDF ou image ; l’association à une opération est facultative sauf si un type est choisi. Vérifiez le solde avant d’enregistrer. La caisse de transit conserve la trace de la détention et des mouvements ; elle ne représente pas automatiquement un compte bancaire central.

**Transfert.** Avec `service.transit.initiate`, choisissez la caisse source, le mode, une **Destination comptable** compatible, le montant positif au plus égal au solde, et éventuellement une référence et des observations. **Initier l’opération** crée un mouvement en attente. Les droits de confirmation ou résolution permettent ensuite **Confirmer**, **Refuser** avec motif ou **Annuler** avec motif selon l’état. Vérifiez destination, acteur, date, statut et solde dans le journal des transferts. Une initiation ne vaut pas réception confirmée.

**Factures internes SAV–Magasin.** Ce sous-onglet présente les pièces réellement consommées aux prix du devis accepté, hors TVA. **Détails** affiche les lignes, bons de livraison et règlements ; **Document** et **Reçu PDF** ouvrent les pièces officielles disponibles. Avec `service.transit.internal_pay`, **Émettre et régler** un brouillon ou **Régler le solde** demande une caisse source SAV, un moyen compatible, une caisse destinataire Magasin et un montant borné par le solde de facture et le solde de caisse. **Confirmer le règlement** met à jour les deux caisses et la facture interne ; il ne s’agit pas d’un encaissement client.

**Contrôle.** **Journal des opérations** filtre référence, dates et type ; l’export CSV nécessite les permissions de consultation et d’export en périmètre AGENCY. **Reporting SAV** suit une période et l’agence active, présente notamment les encaissements par moyen et la caisse de transit ; son export obéit aussi au périmètre AGENCY. Consultez ces écrans avant de répéter une opération dont le résultat est incertain.

# 12 Pièces

Le magasin relie catalogue, stock, demandes internes, devis clients, achats, réceptions, réservations, livraisons et retours.

## 12.1 Catalogue, catégories, emplacements et inventaire

**Accès.** **Magasin Pièces de Rechange (PR) & Stocks** (`/parts`). Les onglets visibles selon les droits sont **Catalogue**, **Catégories**, **Emplacements**, **Devis Magasin**, **Ventes directes**, **Achats directs**, **Factures fournisseurs**, **Inventaire** et **Caisse de transit**. Dans **Catalogue → Pièces**, cherchez par référence interne, OEM, désignation, marque ou fournisseur, choisissez une catégorie et activez **Alertes** pour les seuils. Le tableau distingue stock **physique**, **réservé**, **disponible** et **en commande**, par agence et emplacement. Un montant ou une valeur de stock n’est affiché qu’avec le droit financier applicable.

L’accès direct `/parts/transit` ouvre la caisse de transit Magasin avec `parts.transit.view` ; l’ancien chemin `/treasury/parts-transit` y redirige. `/vehicles/catalog` redirige vers **Stock Véhicules → Modèles sur commande** (§ 8.2). Les anciens chemins `/security/devices` et `/security/devices/me` redirigent vers les sections correspondantes du **Centre de sécurité 2FA** (§ 21.3).

### Créer et consulter une référence

1. Avec le droit de gestion du catalogue, cliquez sur **Nouvelle référence**. Renseignez **Référence interne** et **Désignation** obligatoires ; OEM, marque, catégorie, fournisseur principal, emplacement initial, quantité initiale, seuil minimum, maximum, prix d’achat HT, prix de vente HT et description complètent la fiche selon le besoin.
2. Vérifiez l’emplacement de l’agence avant d’inscrire une quantité initiale. **Enregistrer**, puis recherchez la référence et ouvrez **Détails** (`/parts/:id`).
3. Dans **Stock par emplacement**, comparez physique, réservé et disponible. Dans **Historique des mouvements**, filtrez par type, dates ou emplacement et ouvrez le **PDF** du mouvement pour contrôler opérateur, motif, quantité avant/après et référence.

Sur la fiche, **Inventaire** saisit une quantité physique comptée ; **Ajustement** corrige un écart motivé ; **Retour** enregistre une entrée correspondante ; **Transfert** demande la source et la destination. Chaque opération requiert le droit associé, une quantité entière et un **Motif / notes**. N’utilisez pas un ajustement manuel à la place d’une réception fournisseur, d’une livraison atelier ou d’une vente : ces circuits produisent leurs propres mouvements et documents.

**Catégories** permet de chercher, **Nouvelle catégorie**, puis nom et code obligatoires, catégorie parente éventuelle, description et statut actif/inactif. **Emplacements** gère des lieux rattachés à une agence ; **Nouvel emplacement** ou **Modifier** dépend du droit de gestion. Un emplacement actif est nécessaire aux opérations de stock qui le demandent.

**Inventaire** est un état filtrable par dates, type de mouvement, catégorie, pièce, destination, facture, OR ou référence de mouvement. Il présente les quantités, stock avant/après, valorisation et montant commercial séparément. **Exporter CSV**, **Exporter Excel** et **Imprimer** reprennent les filtres ; l’impression peut demander de choisir un cachet autorisé. Vérifiez la période et l’agence avant de comparer un total de flux à la valeur du stock actuel.

## 12.2 Devis Magasin

**Accès.** **Magasin PR & Stocks** → **Devis Magasin**, avec `parts.quotation.view` pour la liste et `parts.quotation.create` pour **Nouveau devis**. Ce chiffrage peut inclure une pièce indisponible ; aucun stock n’est réservé avant l’acceptation.

1. Choisissez **Nouveau devis**, la **Fiscalité** avec ou sans TVA, le **Client** et, si nécessaire, des **Observations**. Recherchez chaque pièce, indiquez la **Quantité demandée** entière positive et la **Remise de la ligne**, puis **Ajouter sans réserver**. Une remise globale après les remises de ligne est possible. **Créer le brouillon** ; vous pouvez encore **Modifier le brouillon**.
2. Ouvrez le dossier et contrôlez, pour chaque ligne, quantité demandée, disponible et manquante. Avec `parts.quotation.decide`, **Émettre le devis** produit un PDF consultable ; ensuite, enregistrez **l’acceptation** ou le **refus** réel du client.
3. Après acceptation, une commande client liée identifie les besoins. **Réserver** depuis un emplacement disponible seulement avec le droit d’exécution. Pour le reliquat, **Commander pour ce besoin** ouvre la préparation d’une commande fournisseur ; **Livrer le reliquat** réalise une livraison partielle lorsque la réservation existe. Vérifiez chaque quantité réservée et livrée dans le dossier.

Le devis n’est ni une facture ni une sortie de stock. Exemple fictif : demander 5 pièces dont 2 sont disponibles permet de chiffrer 5 pièces, puis de réserver 2 et de commander les 3 manquantes après acceptation. Ne marquez pas les 5 comme remises avant leurs mouvements réels.

## 12.3 Commande client, réservation et reliquat

La **commande client** naît d’un devis Magasin accepté (§ 12.2). Ouvrez ce devis : la fiche affiche le numéro de commande, les besoins d’approvisionnement et les quantités demandées, disponibles, manquantes, réservées et livrées. Une commande ne garantit pas que toutes les pièces soient physiquement présentes.

1. Pour une ligne disponible, choisissez **Réserver** sur l’emplacement proposé avec `parts.customer_order.fulfill`. Le stock réservé n’est plus disponible pour une autre vente.
2. Pour la quantité manquante, **Commander pour ce besoin** prépare une commande fournisseur liée au reliquat (§ 12.6). Après réception réelle, revenez dans la commande client pour réserver le stock arrivé.
3. **Livrer le reliquat** confirme les unités prêtes, éventuellement en plusieurs fois. Contrôlez la quantité livrée et le reliquat restant après chaque livraison, ainsi que les bons et les mouvements d’inventaire.

Ne réservez pas une quantité supérieure au disponible et ne considérez pas la commande fournisseur comme une réception. Exemple fictif : pour 5 unités demandées dont 2 disponibles, réservez et livrez 2 ; les 3 restantes attendent la réception fournisseur et une nouvelle réservation.

## 12.4 Ventes directes et retours de pièces

**Accès.** **Magasin PR & Stocks** → **Ventes directes**, avec `parts.sale.view` pour consulter et `parts.sale.create` pour **Nouvelle vente**. Cette opération sert à une vente immédiate de pièces disponibles, distincte d’un devis de pièces indisponibles ou d’une sortie interne pour l’atelier. La vente crée une réservation et une facture centrale ; le stock sort uniquement à la **remise physique**.

1. Choisissez **Nouvelle vente**. Sélectionnez **Client enregistré** ou **Client tiers** ; pour ce dernier, le nom ou la raison sociale est obligatoire, le téléphone et l’adresse de facturation facultatifs. Choisissez la fiscalité **Avec TVA** ou **Sans TVA** suivant la situation autorisée.
2. Sélectionnez chaque **Pièce**, son **Emplacement** disposant d’un stock disponible et sa **Quantité** entière positive. Ajoutez éventuellement une remise de ligne puis **Ajouter la pièce** ; vérifiez les lignes et la remise globale avant **Réserver et facturer**.
3. Ouvrez la vente : la fiche montre facture, total, payé, solde, quantités vendues et remises. **Ouvrir la facture** mène à `/billing/:id`. L’encaissement via le formulaire de paiement requiert `parts.sale.collect` et peut être réparti en plusieurs règlements selon le solde.
4. Avec `parts.sale.release`, **Confirmer la remise physique** devient possible lorsque le solde est nul ou que `parts.sale.release_unpaid` autorise une remise non soldée. Vérifiez alors la quantité remise et le mouvement de sortie dans la fiche pièce et l’inventaire.

**Retour après remise.** Avec `parts.sale.return`, **Retour** apparaît sur une ligne déjà remise. Renseignez quantité, état, motif, éventuelle garantie et justificatif GED. Avec `parts.sale.return_decide`, **Instruire** demande une décision de stock et une décision financière justifiées. Selon le cas, une pièce peut être remise en stock, placée en quarantaine, renvoyée au fournisseur, rebutée ou échangée. Les avoirs, remboursements et encaissements effectifs se contrôlent sur la facture centrale et la trésorerie ; le retour seul ne prouve pas un remboursement.

**Attention à l’interface actuelle.** Les fenêtres de retour demandent de saisir certains codes techniques de décision en texte libre ; vérifiez la valeur attendue dans l’aide du champ et contrôlez le résultat avant de répéter l’action. Exemple fictif : vendre deux filtres à 15 000 FCFA HT chacun réserve deux unités ; la sortie physique de ces deux filtres n’intervient qu’à la remise confirmée.

## 12.5 Demandes internes SAV–Magasin

**Accès.** Depuis **Magasin PR & Stocks**, **Demandes Atelier** ouvre `/parts/repair-orders`. Cette file est distincte d’une vente client. Elle affiche numéro de demande et d’OR, agence, statut, quantités demandées, préparées, livrées et reçues. Recherchez par demande, OR ou agence, filtrez le statut, puis **Traiter** (`/parts/repair-orders/:id`). **Bon PDF** imprime la demande.

1. Dans **Pièces demandées**, avec `parts.reservation.create`, cliquez sur **Préparer** et choisissez l’**Emplacement** dont le disponible suffit, puis **Confirmer**. La réservation prépare la pièce sans encore diminuer le stock physique.
2. Avec `parts.internal_delivery.dispatch`, **Remettre les pièces préparées** crée le bon de livraison interne et diminue le stock physique des quantités effectivement remises. Ouvrez **Bon de livraison PDF**.
3. Le SAV, avec `service.parts.receive`, utilise **Confirmer les quantités reçues** : la remise Magasin et la réception Atelier sont deux étapes distinctes. Le dossier affiche ensuite demandé, préparé, livré, reçu, utilisé et retourné.
4. Avec `parts.reservation.consume`, l’Atelier saisit la quantité et **Utiliser** pour les pièces réellement consommées. Avec `service.parts.return`, il choisit l’état et **Retourner** les unités non utilisées ; le **Bon de retour PDF** en garde la trace.
5. Avec `parts.return.receive`, le Magasin **Réintégrer** une pièce en bon état, ou choisit **Quarantaine** ou **Rebut** selon son état. Une pièce défectueuse ne doit pas rentrer comme disponible sans contrôle.

La facture interne SAV–Magasin porte les pièces réellement consommées, au prix du devis SAV accepté, hors TVA (§ 11.7). Une demande ou une réservation seule ne prouve ni consommation ni règlement interne.

## 12.6 Fournisseurs et commandes d’approvisionnement

Le référentiel **Fournisseurs** se gère dans **Paramètres Concession** avec la permission correspondante. Dans **Magasin PR & Stocks → Catalogue → Commandes fournisseurs**, `parts.purchase_order.view` donne accès à la liste ; `parts.purchase_order.create` à **Commander**. Une commande fournisseur s’utilise pour un approvisionnement prévu, notamment le reliquat d’une commande client. Pour un vendeur occasionnel ou une urgence hors de ce circuit, voir § 12.7.

1. Cliquez sur **Commander** et choisissez le fournisseur, la pièce, la quantité entière positive, le prix d’achat unitaire et le taux de taxe. Si le bouton provient de **Commander pour ce besoin**, vérifiez l’association à la ligne de commande client et l’agence avant de confirmer. **Créer le brouillon**.
2. Dans la liste, contrôlez fournisseur, statut, reste à recevoir et total selon vos droits. Avec `parts.purchase_order.approve`, **Envoyer** fait progresser le brouillon. Une commande envoyée ne met pas le stock à jour.
3. Avec `parts.purchase_order.receive`, **Réceptionner** demande l’**Emplacement**, la **Ligne** encore ouverte et la **Quantité reçue**. Validez puis consultez le **PDF** du bon de réception. Les réceptions partielles laissent un reliquat ; vérifiez la quantité avant une nouvelle réception.
4. **Annuler la commande** ou **Annuler le reliquat** demande confirmation et motif selon l’état. Les quantités déjà réceptionnées restent conservées dans le second cas.

Une réception fournisseur produit le mouvement d’entrée ; la facture fournisseur et son règlement suivent le circuit distinct du § 12.8.

## 12.7 Achats directs et urgents

**Accès.** **Magasin PR & Stocks** → **Achats directs**. Utilisez **Nouvel achat** (`parts.direct_purchase.create`) pour un achat direct, urgent ou occasionnel, y compris auprès d’un vendeur sans fiche fournisseur obligatoire. Ce circuit distingue dette vendeur, avance personnelle de l’agent connecté et décaissement central existant à rapprocher. Il ne crée pas silencieusement un paiement de trésorerie.

1. Saisissez le **Vendeur**, la **Nature** (direct, urgent, occasionnel) et le **Financement** adapté à l’opération réelle. Choisissez la **Pièce**, la **Quantité** entière positive, le **Coût HT** et la **Taxe %**. Relisez le total estimé, puis **Créer**.
2. Recherchez l’achat par numéro ou vendeur ; filtrez statut, nature ou financement. **Ouvrir** indique quantité commandée, reçue et dette ou avance restante.
3. Avec `parts.direct_purchase.receive`, **Réceptionner** chaque ligne à l’emplacement réel ; **Valider la réception** met le stock à jour. Avec `parts.direct_purchase.settle`, **Rapprocher un règlement réel** lie un mouvement de trésorerie effectivement comptabilisé au solde. Un montant avancé ou dû n’est considéré réglé qu’après ce rapprochement.

Un achat direct est à réserver aux opérations sans commande fournisseur préalable correspondante. Ne le saisissez pas une seconde fois comme commande fournisseur : cela doublerait l’approvisionnement et l’obligation financière.

## 12.8 Factures, dettes et avoirs fournisseurs

**Accès.** **Magasin PR & Stocks** → **Factures fournisseurs**. Les filtres portent sur fournisseur, statut, dates, **Échues** et **Soldées** ; la liste montre référence, échéance, total, payé, solde et agence. Les droits `supplier.invoice.*`, `supplier.credit.*` et `supplier.payment.create` conditionnent les actions.

1. **Nouvelle facture** demande fournisseur et référence fournisseur ; indiquez date de facture, réception, échéance, devise, nature marchandises ou service, commande et réception associées si elles existent, description de ligne, quantité, prix HT et taxes saisies. Un motif d’exception sert aux écarts admissibles. **Créer le brouillon**.
2. **Détails** présente la commande, la réception, les écarts de **Rapprochement**, les avoirs, les paiements de trésorerie et les justificatifs GED. Examinez un écart avant **Soumettre**. Avec les droits correspondants, **Valider** reconnaît la dette ; **Rejeter** demande un motif. Un brouillon ou une soumission ne vaut pas dette validée.
3. Sur une facture validée, **Avoir** crée une correction soumise à validation propre. **Imputer** lie la facture à un budget approuvé lorsqu’elle n’est pas encore imputée. **Régler** n’est disponible que pour une facture validée, imputée et avec solde positif. Choisissez une origine de fonds (trésorerie centrale ou caisse opérationnelle autorisée), le compte, la catégorie, éventuellement la réservation, le montant, la date de valeur et la référence ; contrôlez le mouvement réel de trésorerie après confirmation.

La validation reconnaît une dette ; elle ne décaisse rien. L’avoir validé réduit la créance du fournisseur selon son montant ; le paiement doit provenir d’un mouvement de trésorerie réel. Exemple fictif : sur une facture de 200 000 FCFA et un avoir validé de 20 000 FCFA, vérifiez un solde de 180 000 FCFA avant tout règlement.

# 13 Facturation

La facturation établit ce qui est dû. L’encaissement enregistre ce qui a réellement été payé ; ce sont deux événements distincts.

## 13.1 Liste et création des factures clients

**Accès.** **Facturation, Encaissements & Règlements** (`/billing`). `billing.invoice.view` donne accès aux factures de l’agence ; `billing.invoice.create` affiche **Créer facture**. Recherchez par numéro, client, vente ou OR ; filtrez par statut (**Émise**, **Partiellement payée**, **Soldée**, **Échue**, **Annulée**), type (véhicule, atelier, pièces, manuelle) et dates. Les indicateurs séparent facturé, encaissé, dû et échu. Les montants encaissés et restants sont masqués si le droit de consulter les paiements manque. **Exporter les opérations de facturation** dépend de la permission d’export.

### Créer un brouillon

1. Cliquez sur **Créer facture**. Choisissez le **Client** et le **Type** ; pour **Vente véhicule**, sélectionnez la vente correspondante. Les conditions commerciales, le véhicule, la remise et la fiscalité sont repris de cette vente et ne se modifient pas dans la facture. Pour une facture manuelle ou de pièces créée ici, indiquez les lignes nécessaires.
2. Renseignez **Date émission** obligatoire et **Échéance** éventuelle. La TVA et la devise proviennent de la configuration ; les dérogations fiscales ne sont disponibles qu’avec le droit correspondant. Pour chaque ligne libre, indiquez **Description**, **Quantité**, **Prix unitaire**, **Remise** et **Taxe %** ; **Ajouter une ligne** et **Retirer** adaptent le brouillon.
3. Vérifiez HT net, taxes et total, ajoutez des **Notes** si nécessaire, puis **Créer une facture**. L’ERP enregistre un **brouillon** et recalcule les montants côté serveur. Ouvrez la fiche créée avant toute émission.

Une configuration TVA ou devise indisponible bloque la création. Ne créez pas une facture manuelle pour doubler une facture déjà générée depuis une vente, un OR ou une vente de pièces. Exemple fictif : une ligne de 2 unités à 10 000 FCFA HT donne 20 000 FCFA HT avant remise et taxe ; contrôlez le total serveur sur la fiche.

## 13.2 Détail, émission, avoir et annulation

**Accès.** Ouvrez **Détails** dans la liste (`/billing/:id`). La fiche présente client, type, source, dates, lignes, HT net, taxes, total, encaissements et reste dû selon les droits. Une facture en **BROUILLON** peut être **Modifiée**, puis **Émise** par les utilisateurs autorisés. Une facture émise possède un document officiel archivé ; **Imprimer** et **Télécharger** l’ouvrent quand l’archive est disponible. **Finaliser l’archivage** n’est proposé qu’en cas d’archive historique ou incomplète récupérable, sans réécrire le document déjà archivé.

**Créer avoir** sert à corriger une facture selon le circuit des avoirs. La carte **Avoirs** montre numéro, motif, montant, part utilisée pour les remboursements, montant encore disponible et état de l’archive ; son **PDF** est disponible après archivage. Un avoir n’est pas un paiement. **Annuler** la facture entière n’est affiché que si aucun montant n’a été encaissé et si la facture n’est pas déjà annulée ; un motif et des contrôles métier s’appliquent. Après annulation, **Justificatif d’annulation** permet de consulter la trace officielle. Pour une facture encaissée, traitez les avoirs et remboursements admissibles au lieu de supprimer l’historique.

Vérifiez toujours l’agence, le document source, la TVA, le solde, les écritures et les documents officiels avant de corriger. Les opérations de paiement ne sont pas effacées par la création d’un avoir.

## 13.3 Encaissements, remboursements et corrections

Avec `billing.payment.collect`, **Encaisser** est proposé sur une facture admissible présentant un reste dû. Dans **Enregistrer un règlement**, saisissez le **Montant** positif au plus égal au solde, la **Date du règlement** (non future), le **Moyen de paiement** et le **Compte destinataire** ou la **Caisse du service** compatible. Une **Référence transaction** est obligatoire lorsque le moyen l’exige ; un **Justificatif externe** PDF, PNG ou JPEG peut être exigé par sa configuration. Les **Notes** sont facultatives. Confirmez une fois, puis contrôlez le règlement dans **Historique des règlements**, le nouveau solde et le reçu officiel.

Un même montant peut être encaissé en plusieurs règlements sans dépasser le solde. Si le paiement est confirmé mais que l’association de son justificatif échoue, l’écran affiche **Paiement enregistré — justificatif à finaliser** : vérifiez l’historique avant de réessayer, pour éviter un doublon. Une caisse SAV ou Magasin peut être la destination selon l’affectation du moyen ; un compte non compatible bloque l’encaissement.

L’**Historique des règlements** permet, selon les droits et l’état, de retrouver les reçus, **Annuler le règlement** avec motif et contrepassation, ou ouvrir un remboursement. Un **Remboursement** exige un avoir disponible : choisissez le paiement concerné, le montant admissible et le motif ; contrôlez ensuite le **Justificatif PDF**, l’avoir consommé et la trace de trésorerie. La liste des remboursements indique auteur, date, paiement et avoir. Une annulation ou un remboursement ne doit jamais se faire par effacement d’une ligne historique.

# 14 Trésorerie

La trésorerie décrit les fonds disponibles et leurs mouvements réels dans les caisses et comptes bancaires.

## 14.1 Vue d’ensemble financière

**Accès.** **Comptabilité & Trésorerie** → **Vue d’ensemble** (`/treasury`), sous `treasury.view`. Les comptes et mouvements visibles suivent l’agence et les permissions. Les indicateurs séparent par devise **Solde interne net**, **Entrées internes**, **Sorties internes** et **Transactions internes** ; aucune conversion automatique ne fusionne des devises différentes. **Comptes accessibles** indique nom, rattachement, activité et solde. Une caisse opérationnelle SAV ou Magasin a son propre circuit de détention et transfert ; vérifiez son origine avant d’interpréter le solde central.

Les chiffres de la vue d’ensemble sont dérivés des mouvements enregistrés. Ils ne valent ni relevé bancaire ni rapprochement avec la banque. Pour investiguer un écart, ouvrez **Opérations → Journal financier** (§ 14.2), filtrez le compte, la date et le sens, puis comparez au **Rapprochement bancaire** (§ 14.4) lorsqu’un relevé existe. Les comptes inactifs restent visibles selon le droit, mais ne doivent pas servir à une nouvelle opération.

## 14.2 Opérations et journal financier

**Accès.** **Comptabilité & Trésorerie** → **Opérations** (`/treasury/operations`) comprend **Journal financier** et **Transferts et comptes**. Le journal liste les mouvements accessibles par date de valeur, compte, sens, montant, catégorie, référence et source. Filtrez par compte, sens, catégorie et dates ; **Exporter en CSV** reprend les filtres selon la permission. Une entrée de caisse ou un paiement client apparaît avec sa source métier ; ne créez pas une seconde entrée manuelle pour le même fait.

### Entrée ou sortie manuelle

1. Avec le droit correspondant, cliquez sur **Nouvelle entrée** ou **Nouvelle sortie**. Choisissez un **Compte actif** central, un **Montant** positif, une **Catégorie compatible** avec le sens et un **Motif / description**. Renseignez la **Date de valeur** non future et la **Provenance / payeur** pour l’entrée ou le **Bénéficiaire / destination** pour la sortie.
2. Le moyen de paiement, la référence et, pour une sortie, **Fonds remis à** sont facultatifs selon le contexte. Relisez le compte, la devise, la catégorie et le bénéficiaire, puis **Comptabiliser l’entrée** ou **Confirmer la sortie**.
3. Contrôlez le mouvement dans le journal et ses **Justificatifs**. Une opération validée est définitive : en cas d’erreur admissible, **Contrepasser** avec motif crée la trace inverse ; la ligne initiale reste marquée **Contrepassée**.

**Transférer** dans **Transferts et comptes** déplace des fonds entre comptes autorisés ; choisissez source, destination, montant et description, puis contrôlez les deux mouvements et les soldes. Un transfert interne n’est ni une recette ni une dépense de l’entreprise. L’onglet montre aussi les comptes configurés, leur type (caisse, banque, autre), devise, rattachement et état ; leur configuration est détaillée au § 14.5.

Exemple fictif : une sortie manuelle de 50 000 FCFA réduit le solde du compte choisi ; une contrepassation motivée ajoute une opération de sens inverse et conserve la sortie initiale dans le journal. Elle ne supprime pas le justificatif historique.

## 14.3 Engagements, couverture et réservations

**Accès.** **Comptabilité & Trésorerie** → **Engagements** (`/treasury/commitments`) contient **Couverture et réservations** et **Budgets et engagements**. `treasury.coverage.view` conditionne le premier écran. **Budgets et engagements** partage ses données avec RH : enveloppe, engagé, décaissé et disponible ne sont pas synonymes. Soumission, approbation, rejet motivé, rallonge et clôture suivent les permissions RH existantes. Une clôture définitive est bloquée par des demandes, engagements, réservations ou rallonges encore actifs.

**Couverture des engagements** compare, séparément pour chaque devise, les liquidités des comptes actifs de type caisse ou banque, les réservations actives et les engagements restant à payer. L’**Insuffisance globale indicative** signale un besoin de couverture ; elle n’est pas un décaissement. **Budgets approuvés** détaille enveloppe initiale, allocations, engagé, décaissé, reste à payer et disponible pour de nouveaux engagements.

### Réserver des liquidités

1. Avec `treasury.reservation.create`, cliquez sur **Réserver**. Choisissez un **Compte Caisse ou Banque actif**, puis une **Dépense approuvée à réserver** du même périmètre et de la même devise. Le montant restant à réserver est proposé **intégralement** et en lecture seule ; les dépenses déjà totalement réglées ou réservées n’apparaissent pas.
2. Indiquez **Motif de la réservation**, **Bénéficiaire**, **Échéance** et éventuellement une référence. La réservation est refusée si les liquidités libres du compte ne couvrent pas ce montant. **Confirmer la réservation** crée un dossier, sans mouvement d’argent.
3. Selon le statut et les droits, **Soumettre**, **Approuver**, **Rejeter** avec motif, **Réduire** avec motif, **Libérer**, **Annuler** ou **Expirer** la réservation. Une augmentation exige une nouvelle demande et une nouvelle approbation. **Historique** conserve les décisions.

Exemple fictif : un compte affiche 1 000 000 FCFA et 300 000 FCFA sont déjà réservés ; une dépense approuvée de 800 000 FCFA ne peut pas être réservée intégralement sur les 700 000 FCFA libres. Aucun virement n’a lieu tant qu’un règlement ou décaissement effectif n’est pas enregistré.

## 14.4 Rapprochement bancaire

**Rôle.** Le relevé est une preuve bancaire externe comparée aux mouvements de trésorerie déjà enregistrés. Son importation ne crée pas silencieusement un encaissement ou un décaissement. Le rapprochement lie des montants compatibles ; un écart reste à examiner séparément.

**Chemin :** Comptabilité & Trésorerie → Rapprochement bancaire (`/treasury/reconciliation`). **Prérequis :** compte de trésorerie actif de type banque et fichier autorisé. Les actions affichées dépendent des permissions `treasury.reconciliation.view`, `import`, `validate_import`, `reconcile`, `discrepancy.manage`, `cancel`, `export` ou `profile.manage` selon l’opération.

Les cinq sous-sections sont, dans l’ordre : **Relevés et opérations** (ouverte par défaut), **Rapprochements groupés**, **Écarts bancaires**, **Mouvements non rapprochés** et **Historique des rapprochements groupés**. Le titre, les boutons **Profils d’import** et **Importer**, ainsi que les quatre indicateurs restent au-dessus des onglets. Chaque tableau occupe la largeur disponible ; un défilement horizontal apparaît dans le tableau si l’écran est étroit.

### Préparer un profil d’import

Avec la permission de gestion des profils, cliquez sur **Profils d’import**. Un profil indique notamment banque, nom, format et ordre des dates. Les formats présents dans la liste sont CSV, XLSX, PDF texte, PDF numérisé avec OCR et image avec OCR. Un profil doit être validé avant d’être proposé dans le formulaire d’import. N’utilisez un profil que si sa correspondance de colonnes et son ordre de dates conviennent au fichier réel ; le choix **Format standard sans profil** reste disponible.

### Importer et contrôler l’aperçu

1. Cliquez sur **Importer** et choisissez le **compte bancaire** destinataire. Sélectionnez, s’il y a lieu, un profil d’import validé.
2. Choisissez le fichier. Les formats annoncés dans la fenêtre sont **CSV 5 Mo**, **XLSX et images 10 Mo**, **PDF 15 Mo**. Les images acceptées sont JPEG, PNG, TIFF et WebP. Un PDF numérisé requiert les composants OCR disponibles sur le serveur ; l’écran signale leur indisponibilité.
3. Si l’ordre jour/mois et mois/jour est ambigu, choisissez explicitement **Ordre des dates si ambigu**. Cliquez sur **Analyser et prévisualiser**. Cette analyse n’enregistre pas encore un relevé métier.
4. Dans l’aperçu, vérifiez la banque, le titulaire, le compte, la devise, la période, les soldes et les totaux lorsqu’ils ont été reconnus. Comparez les données au document source original.
5. Examinez chaque opération : date d’opération, éventuelle date de valeur, référence, libellé, débit, crédit et solde. Corrigez les lignes interprétées, les candidats OCR et les correspondances de colonnes lorsque l’écran le permet. Une colonne non utile peut être ignorée explicitement.
6. Traitez les anomalies bloquantes indiquées près des actions de l’aperçu. Confirmez seulement lorsque les opérations sont exploitables et que les totaux concordent. La confirmation crée le relevé et conserve le document original.

**Attention.** Une prévisualisation OCR est une proposition de lecture. Un montant, un signe, une date ou une colonne mal reconnus doivent être corrigés avant confirmation ; un candidat incertain n’est pas une opération bancaire validée. Le choix du compte LCA ne doit pas être déduit automatiquement du nom de banque lu dans le fichier.

### Lire le relevé et décider de son statut

Dans **Relevés et opérations**, la liste **Relevés** apparaît au-dessus du tableau **Opérations et écarts**. Elle affiche compte, devise, période, statut et nombre d’opérations rapprochées. Sélectionnez un relevé pour afficher ses opérations ; avant la sélection, un message vous invite à choisir un relevé. Le tableau distingue **Date d’opération**, **Date de valeur**, **Référence**, **Libellé**, **Débit**, **Crédit**, **Solde** et **État** ; le signe est présenté dans la bonne colonne sans changer le montant enregistré.

Un relevé en brouillon peut être **Validé** ou **Rejeté** par un utilisateur habilité. **Annuler le relevé** n’est proposé que pour les statuts admissibles et exige un motif ; des rapprochements ou allocations actifs peuvent bloquer l’annulation. Un relevé refusé ou annulé éligible peut être **Supprimé** de la liste, avec confirmation, tout en conservant l’archive et l’audit. Le même fichier peut alors être réimporté conformément aux contrôles de doublon actif. Ouvrez **Historique du relevé** pour vérifier les transitions. **Document source**, **Exporter** et **Rapprochement PDF** sont des actions distinctes, conditionnées par la sélection et les permissions.

### Rapprocher une opération

Sur une ligne éligible d’un relevé validé, cliquez sur **Candidats**. La fenêtre rappelle l’opération bancaire, signale la recherche en cours, présente les mouvements compatibles ou explique qu’aucun n’a été trouvé. Une erreur de recherche est indiquée séparément. Si la liste est vide, vérifiez qu’un mouvement ERP compatible existe sur le même compte, dans le même sens et dans le périmètre autorisé ; ne créez pas de mouvement pour remplir la liste. Examinez les mouvements proposés. Vérifiez montant, sens, date, référence et compte avant de confirmer un rapprochement simple. Avec la permission correspondante, **Écart** permet de qualifier une différence ; cette qualification ne crée pas une correction financière silencieuse. Une annulation de rapprochement exige un motif et libère le lien sans supprimer le mouvement de trésorerie initial.

Pour répartir plusieurs montants, ouvrez la sous-section **Rapprochements groupés**, puis cliquez sur **Préparer**. Ajoutez une allocation par couple ligne bancaire / mouvement de trésorerie, renseignez un montant positif, puis cliquez sur **Valider le groupe**. Le système refuse la surallocation. La sous-section **Historique des rapprochements groupés** permet de voir les allocations et d’annuler un groupe autorisé avec motif.

| Exemple fictif | Ligne(s) bancaire(s) | Mouvement(s) de trésorerie | Contrôle attendu |
| --- | --- | --- | --- |
| Simple | Crédit de 100 000 FCFA | Encaissement de 100 000 FCFA | Les deux montants sont rapprochés intégralement. |
| Groupé | Crédits de 60 000 et 40 000 FCFA | Encaissement de 100 000 FCFA | Deux allocations totalisent 100 000 FCFA, sans reste. |
| Partiel | Crédit de 100 000 FCFA | Encaissement de 40 000 FCFA | 40 000 FCFA sont alloués ; 60 000 FCFA restent à rapprocher sur la ligne bancaire. |

Les sous-sections **Écarts bancaires** et **Mouvements non rapprochés** sont paginées séparément. Après chaque opération, contrôlez le montant restant et l’historique ; une liste vide n’autorise pas à inventer un mouvement.

Le bouton **Rapprochement PDF** du relevé validé ouvre l’état courant. Le document A4 reprend l’identité LCA, les informations bancaires, les totaux de débit et de crédit, la situation des rapprochements, puis un tableau des opérations avec dates, référence, libellé, débit, crédit, solde et état. Les dates et montants sont présentés en français ; une date de valeur absente reste non renseignée. Les écarts qualifiés et mouvements ERP non rapprochés du même compte et de la période figurent dans la suite. Le solde interne historique, les soldes ajustés et l’écart résiduel ne sont pas affichés comme calculés lorsque les données ne permettent pas un calcul fiable. L’archive GED émise lors de la validation demeure inchangée.

## 14.5 Paramétrage de la trésorerie

**Chemin :** Comptabilité & Trésorerie → Paramétrage de la trésorerie (`/treasury/settings`). Trois onglets sont présents : **Comptes financiers**, **Catégories** et **Flux automatiques**. Ces paramètres préparent les opérations futures ; leur simple enregistrement ne crée ni encaissement, ni décaissement, ni solde d’ouverture.

### Comptes financiers

La liste **Comptes de trésorerie** indique code, nom, type (**Caisse**, **Banque** ou **Autre**), devise, rattachement, état et solde indicatif. Les caisses opérationnelles **SAV** et **Magasin** portent une mention distincte. Consultez le rattachement avant toute opération : le compte choisi doit appartenir au périmètre de l’agence de travail.

Avec `treasury.account.manage`, cliquez sur **Configurer** pour créer un compte. Renseignez **Nom** (obligatoire, 150 caractères maximum), **Type de compte** et **Agence** (obligatoires), puis éventuellement **Description** (1 000 caractères maximum). Cliquez sur **Créer** et vérifiez la nouvelle ligne. Le serveur contrôle le rattachement ; le formulaire n’accepte aucun solde d’ouverture. Pour un compte ordinaire déjà créé, **Modifier** permet de changer les informations autorisées, puis **Désactiver** ou **Activer** exige une confirmation. Un compte désactivé reste consultable dans l’historique et n’est plus proposé pour de nouvelles opérations. Les boutons de modification et de changement d’état ne sont pas proposés sur les caisses opérationnelles dans cette liste.

Le bouton **Transférer** visible dans cet onglet ouvre le même circuit de transfert que l’espace des opérations, sous la permission de transfert. Un transfert ne sert pas à créer un compte ou à corriger un solde affiché ; il produit un flux de fonds traçable. Voir le § 14.2 et le circuit transversal financier.

### Catégories

L’onglet **Catégories** classe les entrées et sorties de trésorerie. Chaque ligne montre code, nom, sens autorisé, description éventuelle, nombre d’utilisations et état. Avec `treasury.category.manage` dans le périmètre AGENCY, cliquez sur **Ajouter**, renseignez **Nom** (obligatoire), **Sens** (**Entrées**, **Sorties** ou **Entrées et sorties**) et, si utile, une **Description**, puis enregistrez. Le code est attribué par le système. **Modifier** et **Désactiver / Activer** agissent sur le référentiel ; ils ne réécrivent pas les mouvements historiques. Lorsqu’une catégorie déjà utilisée change de sens, l’écran signale ses utilisations : vérifiez les opérations dépendantes avant de confirmer. Une catégorie inactive n’est pas un moyen de contrepasser une opération.

### Flux automatiques

L’onglet **Flux automatiques**, réservé à `treasury.account.manage` dans le périmètre AGENCY, affiche l’état **Intégration active** ou **Intégration inactive** et les associations entre agence, moyen de paiement et compte financier. Pour créer une association, sélectionnez successivement **Agence**, **Moyen de paiement** et **Compte**, puis cliquez sur **Enregistrer**. Le choix des comptes est limité aux comptes actifs compatibles : les moyens de paiement de type caisse utilisent une caisse ; les autres moyens proposent les types compatibles Banque ou Autre. Examinez les associations affichées, puis cliquez sur **Activer explicitement** lorsque la configuration est prête ; **Désactiver** suspend ce circuit automatique. Une association manquante ou une intégration inactive peut empêcher l’acheminement attendu d’un paiement, remboursement ou règlement constructeur. Vérifiez l’association et le journal financier après une opération fictive autorisée ; la configuration seule n’enregistre aucun fonds.

**Exemple fictif.** Pour les encaissements bancaires de l’agence A, configurez d’abord un compte Banque actif rattaché à cette agence, puis associez le moyen de paiement bancaire de l’agence A à ce compte. Lorsqu’un encaissement de recette de 100 000 FCFA est ensuite enregistré par son module métier, contrôlez séparément son mouvement dans le **Journal financier** et, s’il y a lieu, son traitement comptable. Ne créez pas une deuxième entrée manuelle pour compenser une association absente.

# 15 Comptabilité

La comptabilité classe les conséquences économiques en écritures équilibrées, journaux, grand livre et balances.

## 15.1 Référentiels, journaux et écritures

**Accès.** **Comptabilité & Trésorerie** → **Comptabilité** (`/treasury/accounting`). Les onglets apparaissent selon les permissions : **Écritures**, **Grand livre & balances**, **Contrôles & clôtures**, **États & échanges**, **Intégrations**, **Schémas**, **Plan comptable**, **Exercices**, **Journaux**, **Liaisons** et **Acquisitions internes**. La comptabilité en partie double est distincte du journal financier de trésorerie (§ 14.2) : un mouvement financier ne prouve pas à lui seul qu’une pièce comptable est validée et comptabilisée.

### Préparer les référentiels

1. Dans **Plan comptable**, cherchez par numéro, intitulé ou classe. Avec les droits concernés, créez un compte imputable sous une subdivision valide, importez un plan CSV ou exportez CSV/Excel. Vérifiez les comptes modifiés et leurs historiques avant de les utiliser.
2. Dans **Exercices**, configurez l’exercice et les périodes nécessaires ; l’écriture manuelle demande une **Période ouverte**. Dans **Journaux**, créez et gérez les journaux autorisés. Dans **Liaisons**, reliez un compte de trésorerie au compte comptable imputable de classe 5 pour les intégrations financières.
3. Dans **Schémas**, un utilisateur habilité définit le domaine, l’événement, le journal, la date d’effet et les lignes de débit/crédit avec compte fixe ou liaison trésorerie. **Intégrations** affiche les événements en attente, comptabilisés, en échec ou à régulariser ; **Rechercher les nouveaux événements** et **Relancer** exigent les droits associés. Contrôlez la pièce créée ou l’erreur avant toute relance.

Ne créez pas une écriture manuelle pour « réparer » un événement automatique sans rechercher d’abord la pièce et son statut, sous peine de comptabilisation en double. Une liaison absente ou un schéma inactif doit être régularisé dans sa configuration.

### Créer une écriture manuelle

1. Dans **Écritures**, avec `accounting.entry.create`, cliquez sur **Nouvelle écriture**. Choisissez **Journal**, **Période ouverte**, date comptable, **Référence** et **Libellé de la pièce**.
2. Saisissez au moins deux lignes : pour chaque ligne, choisissez un **Compte imputable**, un libellé et un montant au **Débit** ou au **Crédit**. **Ajouter une ligne** complète la pièce. Le bouton **Enregistrer le brouillon** reste bloqué si débit et crédit ne sont pas égaux ou si le montant total est nul.
3. Dans la liste, recherchez et filtrez par statut. Ouvrez le brouillon, vérifiez les lignes et le **Pièce PDF**. Avec les droits distincts, **Valider** le brouillon, puis **Comptabiliser** la pièce validée. Une pièce comptabilisée peut être **Contrepassée** avec un motif ; l’écriture d’origine reste dans l’historique.

Exemple fictif : un débit de 100 000 FCFA au compte de charge et un crédit de 100 000 FCFA au compte de trésorerie équilibrent la pièce. Choisissez les numéros réels du plan configuré ; ne supposez pas qu’un exemple fixe correspond au plan LCA. Les exports Excel et CSV d’écritures suivent `accounting.entry.export`.

## 15.2 Grand livre, balance, contrôles et clôture

Dans **Grand livre & balances**, choisissez les dates de début et de fin, puis **Grand livre**, **Balance générale**, **Auxiliaires** ou **Journaux**. Le grand livre montre compte, date, pièce, débit, crédit et solde progressif ; la balance montre ouverture, mouvements et clôture. Les auxiliaires avertissent si des écritures sont sans tiers identifié. Les journaux signalent si la séquence des pièces est continue. Les exports **PDF**, **Excel** et **CSV** sont proposés pour grand livre et balance. Contrôlez le périmètre et la période avant de comparer les totaux.

Dans **Contrôles & clôtures**, **Exécuter les contrôles** (`accounting.control.execute`) produit un résultat consultable avec le nombre et le détail des anomalies. Avec `accounting.closure.manage`, pour une période ouverte, **Préparer** la clôture, lire les anomalies, puis **Clôturer** lorsque les conditions sont satisfaites. **Rouvrir** une période clôturée exige un motif explicite d’au moins dix caractères et laisse une trace d’audit. Le **Journal des clôtures** montre préparations, clôtures et motifs. Une période fermée ne doit pas servir à une nouvelle écriture datée de cette période.

La **Clôture annuelle et report à nouveau** et **Préparer le report à nouveau** sont, dans l’interface actuelle, des analyses préparatoires : elles calculent des soldes mais ne génèrent pas d’écriture de report tant que journal d’ouverture, contreparties et règles d’affectation du résultat ne sont pas validés. Ne présentez pas cette préparation comme une clôture annuelle réglementaire complète. **États & échanges** affiche des états préparatoires et profils d’échange en consultation ; aucun état officiel SYSCOHADA ni adaptateur Sage actif n’est promis sans nomenclature, source et format validés. **Acquisitions internes** renvoie à la valorisation du stock patrimonial RH (§ 18.4).

# 16 Rapports et indicateurs

Le module **Rapports & BI** (`/reports`) sert à lire des agrégats et à exporter les sections autorisées ; il ne modifie aucune vente, facture, opération de trésorerie ou écriture. L’écran courant fixe les rapports à **l’agence active** : le sélecteur d’agence consolidée est désactivé dans l’interface. Changer d’agence active actualise le périmètre ; il ne donne pas accès aux autres agences sans habilitation. `reporting.view` est nécessaire, puis chaque section demande ses propres droits métier. Les agrégats collectifs sont réservés au scope `AGENCY` côté serveur ; `OWN` n’est pas applicable à ces totaux.

## 16.1 Choisir la période et lire les indicateurs

1. Ouvrez **Rapports et indicateurs**. En haut, choisissez **Mensuel**, **Trimestre** ou **Annuel**. Ces boutons définissent respectivement le mois, le trimestre ou l’année civils en cours, selon la date locale du poste ; le sous-titre affiche les dates de début et de fin.
2. Vérifiez l’agence active et les cartes disponibles. Selon les permissions, l’écran présente **Facturation nette TTC**, **Marge véhicules**, **Ventes avec véhicule livré**, **Encaissements nets**, les courbes de facturation, les volumes VN/VO, la performance commerciale, le stock, les créances, l’atelier, les garanties, les pièces, la fiscalité et les rapports consolidés.
3. Lisez la définition de chaque carte avant de comparer deux montants. Le **stock véhicules actuel** et les **pièces et stocks** décrivent l’état présent, même si une période de rapport est sélectionnée. Une facturation nette, un encaissement et une marge ne sont pas la même mesure. La marge peut porter la mention **estimation selon coûts actuels** pour des ventes anciennes dépourvues de coûts historisés.
4. Une carte absente peut correspondre à une permission métier manquante. **Aucune donnée pour cette période** est un résultat vide, tandis qu’un message d’erreur rouge signale une requête échouée. Ne déduisez pas d’une carte vide que l’opération source n’existe pas.

**Exemple fictif.** Pour un contrôle de décembre 2026, choisissez **Mensuel** pendant ce mois et comparez **Facturation nette TTC** et **Encaissements nets**. Un écart peut être normal en présence de factures impayées ; ouvrez les factures et règlements pour expliquer la différence, sans créer de transaction depuis le rapport.

## 16.2 Lire les rapports spécialisés

**Atelier et service après-vente** est visible avec les permissions de facturation, de paiements et de productivité. Le filtre **Filtrer l’Atelier par origine commerciale** distingue **Concession**, **Extérieur** et **Inconnue**. Les OR sont comptés par date de création, les interventions par date de clôture et les flux financiers à leur date propre. Le **reste à encaisser actuel** est le solde courant des factures de la période : il peut donc évoluer après la période sélectionnée.

**Garanties constructeur** propose des filtres par constructeur, décision et statut de créance. **Fiscalité d’entreprise** résume obligations, montant déclaré, montant réglé, reste, dossiers à traiter et échus ; l’ERP ne présume pas un taux réglementaire. **Commercial consolidé**, **Retours post-livraison**, **Trésorerie**, **Budgets et décaissements**, **Ressources humaines** et **Activité ERP** apparaissent selon les permissions de leurs sources. Les retours, avoirs, remboursements et retours au stock restent des mesures distinctes ; les transferts internes ne sont pas des flux économiques.

Dans **Reporting financier consolidé**, choisissez parmi les sections réellement autorisées : **Trésorerie**, **Facturation clients**, **Budgets**, **Dettes fournisseurs**, **Rémunérations** et **Couverture financière**. Ajustez la **Date de référence** et, si besoin, la **Devise**. Les flux suivent la période, les soldes la date de référence ; les devises sont séparées et ne sont pas additionnées par conversion implicite. Les éventuelles **Limites historiques** affichées doivent être lues avec le résultat.

## 16.3 Exporter et contrôler un rapport

Avec `reporting.export` et les permissions de la section, cliquez sur **Exporter en CSV** pour la synthèse ; **Exporter l’Atelier** est disponible dans sa carte avec les droits requis. **Reporting financier consolidé** possède son propre **Exporter en CSV**. Le fichier inclut le périmètre et les dates ; les exports de stock véhicules et de pièces portent **stock-actuel** car ils correspondent à une photographie actuelle.

Après téléchargement, ouvrez le CSV dans un tableur configuré pour l’UTF-8 et contrôlez intitulés, agence, dates, devise et total par rapport à l’écran. Un export indisponible demande de vérifier `reporting.export`, les permissions de la section et l’agence active. Les rapports ne remplacent pas les documents officiels ni la piste des opérations sources.

# 17 GED

La **GED (Gestion Électronique des Documents)** centralise les justificatifs déposés par les utilisateurs et les documents que l’ERP produit et archive lors de certaines opérations. Elle conserve le fichier, sa catégorie, son type, son éventuel dossier métier, son agence, son auteur, ses dates et son empreinte. Un document généré automatiquement n’est pas un fichier à redéposer manuellement. L’accès dépend de `ged.view`, `ged.upload` ou `ged.archive`, de l’agence, du dossier rattaché et des droits métier associés aux archives officielles.

## 17.1 Documents

**Chemin :** **Documents & GED** (`/documents`). La liste affiche titre, nom et taille du fichier, catégorie et type, rattachement, agence, auteur, date, expiration et actions. Recherchez par titre, référence ou dossier ; combinez si besoin les filtres **Catégorie**, **Type**, **Rattachement**, **Avec / sans rattachement**, **Documents actifs / Archivés / Tous** et dates de création. L’accès aux archives exige `ged.archive`. Le tableau est paginé ; **Aucun document trouvé** est un état vide, tandis qu’une erreur de chargement est affichée séparément.

### Déposer un justificatif

1. Avec `ged.upload`, cliquez sur **Déposer un document**. Choisissez un fichier accepté par le contrôle de dépôt, puis saisissez un **Titre**.
2. Sélectionnez une **Catégorie** active et un **Type de document** de cette catégorie. Ces trois éléments et le fichier sont obligatoires. **Référence**, **Date du document**, **Date d’expiration** et **Description / commentaire** sont facultatifs.
3. Pour un document autonome, laissez **Rattachement : Aucun**. Pour une pièce liée à un véhicule, client ou autre dossier proposé selon vos droits, choisissez le type de rattachement, saisissez au moins deux caractères dans **Rechercher le dossier**, puis sélectionnez une fiche exacte. Choisir seulement le type sans dossier bloque l’enregistrement.
4. Contrôlez l’agence et la fiche cible, puis cliquez sur **Enregistrer le document**. Recherchez-le ensuite dans la liste ou depuis la fiche liée. Le serveur vérifie le fichier et les droits sur le dossier ; une erreur réelle de dépôt reste affichée. Le système calcule une empreinte du fichier et peut signaler un doublon, sans présumer que deux dossiers différents sont identiques.

**Exemple fictif :** déposez une attestation d’assurance de formation sous une catégorie appropriée et rattachez-la au véhicule exact. Vérifiez le titre, le type, la date d’expiration et le rattachement dans **Détails**. Un justificatif reçu d’un tiers se dépose ici ; une facture officielle émise par l’ERP se récupère depuis son dossier métier ou ses archives.

### Consulter, télécharger et archiver

**Aperçu** ouvre le fichier dans une fenêtre adaptée à son type ; **Télécharger** récupère le fichier ; **Détails** affiche notamment référence, date, description, type MIME et empreinte SHA-256. Une empreinte invalide sur une archive officielle bloque la lecture du fichier. L’aperçu n’altère pas l’original ; l’impression se fait depuis l’aperçu ou le document PDF lorsqu’elle est disponible.

Avec `ged.archive`, **Archiver** retire un dépôt de la liste active sans effacer son historique ; le filtre **Archivés** le retrouve. **Restaurer** rend un document archivé à nouveau actif lorsque l’action est autorisée. Les documents officiels issus des circuits métier conservent leurs règles d’intégrité et de droits propres. Ne remplacez ni ne redéposez un document signé, cacheté ou archivé pour changer son contenu : utilisez le circuit de correction du module d’origine. L’API dispose d’un mécanisme de version de dépôt, mais aucun bouton de version n’est exposé dans cette liste ; il ne fait donc pas partie de la procédure utilisateur courante.

**Contrôle final :** après chaque dépôt ou archivage, vérifiez filtre, agence, rattachement et présence du document. Une absence peut résulter du filtre **Documents actifs**, d’un périmètre d’agence ou d’une permission métier, sans prouver une suppression.

# 18 RH

Les RH gèrent les personnes, contrats, absences, prestataires, rémunérations et ressources internes selon des permissions renforcées.

**Organisation de l’écran.** Les onglets visibles sont **Vue d’ensemble**, **Personnel**, **Congés & absences**, **Primes**, **Configuration salariale**, **Salaires et rémunérations**, **Stocks internes**, **Budgets & Dépenses**, **Fiscalité** et **Reporting**, selon les droits. **Vue d’ensemble** présente des indicateurs de consultation ; ouvrez les dossiers métier pour effectuer une action. Les listes RH appliquent l’agence et le périmètre autorisés, et les rémunérations requièrent des permissions de confidentialité spécifiques. Une liste vide sous filtre n’autorise pas à conclure que les données d’une autre agence n’existent pas.

## 18.1 Personnel et dossiers employés

**Chemin :** RH & Administration → Personnel (`/hr`). La liste rassemble salariés et prestataires, avec recherche et filtres ; elle affiche catégorie, référence, fonction ou services, agences, statut et actions. La liste est paginée. Le dossier employé est accessible aux utilisateurs habilités dans leur agence, avec des droits distincts pour gestion du personnel, contrats, salaire, compte ERP, habilitation de technicien et GED. Un salarié peut avoir un dossier RH sans compte ERP.

### Créer et modifier un dossier employé

1. Cliquez sur **Nouvel employé** dans **Personnel**. Dans **Créer un dossier employé**, renseignez **Prénom**, **Nom**, **Date d’embauche** et **Agence** (obligatoires). Ajoutez éventuellement **E-mail**, **Téléphone**, **Fonction** et une photographie.
2. Si vous détenez `hr.employee.technician.manage` et que la personne intervient réellement à l’atelier, cochez **Cet employé est un technicien**. Ce choix le rend éligible aux nouvelles affectations Atelier de son agence ; il ne crée pas de compte ERP.
3. Enregistrez, puis vérifiez le matricule généré, l’agence, le statut et la fiche. La création ne définit ni mot de passe, ni contrat actif, ni salaire applicable.
4. Pour corriger une donnée courante, ouvrez **Modifier le dossier employé**. Le matricule affiché est conservé. La modification propose **Actif**, **Inactif** ou **Sorti** comme statut, ainsi que les coordonnées, la fonction, la date d’embauche et l’habilitation technicien si autorisée.
5. Si l’employé intervient pour le SAV ou l’atelier dans plusieurs agences autorisées, utilisez **Agences d’intervention**. L’agence principale reste obligatoire ; ces rattachements de travail sont distincts du dossier personnel principal.

**Attention.** Le bouton de création et celui de modification dépendent des permissions de gestion des employés. Une fiche **Inactif** ou **Sorti** ne doit pas être utilisée comme salarié actif pour une nouvelle préparation sans vérifier les règles de la période. Ne créez pas un deuxième dossier pour modifier l’agence ou le statut d’une identité existante.

### Consulter le dossier, les documents et le compte ERP

Ouvrez **Dossier employé** pour lire identité, fonction, embauche, agence, coordonnées, statut et éventuellement le badge **Technicien**. Choisissez **Fiche standard** ou, avec `hr.salary.view`, **Fiche complète (confidentielle)** ; les boutons **Prévisualiser**, **Imprimer** et **Télécharger le PDF** utilisent le mode sélectionné. La fiche complète expose des informations salariales : vérifiez le destinataire et l’habilitation avant tout partage.

Dans **Documents GED**, **Ajouter** est proposé avec `ged.upload`. Les pièces rattachées peuvent être **Vues** et **Téléchargées** selon les droits documentaires. La fenêtre d’aperçu ne modifie pas le document archivé. Un message **Aucun document rattaché** signifie qu’aucune pièce n’est dans la liste, tandis qu’une erreur de chargement exige une vérification distincte.

Dans **Compte ERP facultatif**, un compte actif non lié peut être sélectionné puis **Lié** avec `hr.employee.account.manage`. Un compte déjà lié peut être **Dissocié** ; **Voir l’activité** ouvre la piste correspondante si `activity.view` est accordé. La liaison ne remplace pas l’attribution des rôles et permissions. Lorsque le compte ERP est lié, la photographie relève du profil utilisateur plutôt que de l’édition RH de la fiche.

### Attribuer et gérer un contrat salarié

Dans **Contrats**, avec `hr.contract.manage`, cliquez sur **Attribuer un contrat**. Choisissez un **Contrat** parmi les types actifs et une **Date de début**. La **Date de fin calculée** est en lecture seule ; un contrat à durée indéterminée n’a pas de fin calculée. Cliquez sur **Créer** : le contrat individuel commence en **Brouillon**. Les types de contrat se configurent séparément dans **Paramètres Concession → Contrats** ; un type absent ou inactif empêche une nouvelle attribution.

Sur le brouillon, **Activer** ou **Annuler** sont proposés selon permission ; sur un contrat **Actif**, **Terminer** et **Renouveler** ; sur un contrat **Terminé**, **Renouveler**. Les statuts effectivement affichés comprennent **Brouillon**, **Planifié**, **Actif**, **Échu**, **Terminé** et **Annulé**. Consultez la date d’effet et **GED contrat** avant une transition ; le modèle inactif n’efface pas les caractéristiques déjà enregistrées dans un contrat individuel. La rémunération de base reste gérée dans l’historique salarial, et non dans le formulaire d’attribution du contrat.

Le dossier inclut aussi **Cotisations affectées**, congés, absences et primes. Voir le § 18.5 pour les cotisations et le § 18.6 pour la préparation mensuelle. Exemple fictif : « Employé Recette A » est créé dans l’agence A, reçoit un contrat en brouillon, puis un gestionnaire habilité contrôle les pièces et l’active avant de renseigner le salaire applicable et de préparer la paie. Vérifiez séparément la fiche, le contrat, les documents et l’historique salarial après chaque étape.

## 18.2 Prestataires et contrats de prestation

**Chemin :** RH & Administration → Personnel → **Nouveau prestataire** ou dossier d’un prestataire. Les prestataires peuvent être des personnes physiques ou morales. Leur dossier, leur rattachement à une ou plusieurs agences et leurs contrats sont distincts d’un dossier salarié. La création d’un prestataire ne crée ni compte ERP, ni contrat salarié, ni rémunération.

### Créer et contrôler l’identité

1. Cliquez sur **Nouveau prestataire** et choisissez **Type** : **Personne physique** ou **Personne morale**. Choisissez l’**Agence initiale** active.
2. Pour une personne physique, renseignez **Prénom** et **Nom** (obligatoires). Pour une personne morale, renseignez **Raison sociale** (obligatoire) et, si utile, **Nom commercial**.
3. Complétez éventuellement **E-mail**, **Téléphone**, **Identifiant administratif**, **Adresse** et la **Photo / logo privé** ; renseignez obligatoirement **Nature des services**.
4. Dans **Contrôle des doublons**, cliquez sur **Rechercher**. Si une identité existante correspond, sélectionnez-la explicitement ; une identité déjà prestataire n’est pas sélectionnable à nouveau. Ne cochez **Confirmer une identité distincte malgré une correspondance probable** que si la personne est réellement différente.
5. Cliquez sur **Créer le prestataire**. Ouvrez le dossier pour vérifier le code, l’agence, le type, le statut et la nature des services.

Avec les droits de gestion, le dossier permet de modifier les coordonnées et la nature des services, d’ajouter ou retirer la photo ou le logo, et d’**Imprimer la fiche**. La photo ou le logo privé n’est pas une signature contractuelle. Exemple fictif : « Prestataire Recette A » fournit un service de transport ; l’administrateur cherche d’abord les identités connues, puis crée le dossier dans l’agence A si aucun doublon n’existe.

### Rattachements et statut global

La zone **Rattachements agences** liste chaque agence **Actif** ou **Suspendu**. Avec la permission de gestion applicable, **Ajouter** crée un rattachement vers une agence active autorisée. **Suspendre** et **Réactiver** demandent un **Motif obligatoire** ; le motif et la décision sont conservés. La zone **Statut global** permet également **Suspendre** ou **Réactiver** le prestataire avec motif. Un rattachement suspendu et un statut global suspendu sont deux contrôles différents : vérifiez les deux avant de chercher à attribuer un nouveau contrat ou à préparer une prestation. Ne créez pas un second prestataire pour contourner une suspension.

### Attribuer un contrat prestataire

Dans **Contrats prestataires**, cliquez sur **Attribuer un contrat** avec `hr.provider.contract.manage`. Un **rattachement agence** actif est nécessaire. Les modèles sont configurés dans **Paramètres Concession → Contrats** ; l’absence de modèle actif configuré est signalée dans le formulaire.

1. Choisissez **Agence contractante** et **Modèle de contrat prestataire**. Le modèle fournit notamment durée, mode de rémunération, périodicité et exigences documentaires.
2. Renseignez **Date de début**, **Objet de la prestation** et **Montant par période** ou **Montant forfaitaire global** selon le modèle. La **Date de fin calculée** est en lecture seule ou indique une durée indéterminée.
3. Si le modèle prévoit des échéances, ouvrez **Modalités de rémunération** et contrôlez chaque date, montant et description. Ouvrez **Exigences documentaires** pour distinguer les pièces exigées **À l’activation** de celles exigées **Avant paiement**.
4. Cliquez sur **Créer le brouillon**. Vérifiez la référence, l’agence, le montant, les échéances et le statut **Brouillon** dans la liste. **Modifier** reste possible tant que le contrat est brouillon ; le contrat actif ne se corrige pas par réécriture du modèle historique.
5. Déposez les pièces nécessaires dans **GED contrat** avec les permissions documentaires. Consultez **Détails et historique**, puis cliquez sur **Activer** lorsque les préconditions sont réunies.

Le cycle exposé dans la liste est : **Brouillon → Actif** par activation ; **Brouillon → Annulé** avec motif ; **Actif → Suspendu** ou **Terminé** avec motif ; **Suspendu → Actif** par réactivation ou **Terminé** avec motif. Les détails du contrat indiquent le statut effectivement applicable, les échéances et les exigences documentaires. Une rémunération de prestataire et son traitement financier s’effectuent ensuite dans **Salaires et rémunérations → Rémunérations des prestataires**, selon les droits et statuts propres à ce circuit. Le contrat seul n’est pas un paiement.

**À contrôler avant paiement.** Vérifiez l’identité, le rattachement à l’agence, le statut global, le contrat actif, l’échéance et les documents exigés avant paiement. En cas de bouton absent, examinez d’abord le statut et la permission ; une erreur de chargement doit être traitée comme telle, et non comme une liste vide.

## 18.3 Salaires, prestations et budgets

Les espaces **Salaires et rémunérations** et **Budgets & Dépenses** sont liés : une rémunération préparée ou constatée n’est pas automatiquement payée. Le paiement passe par une validation, une dépense ou demande financière admissible, puis un décaissement autorisé. Les données salariales restent confidentielles et les actions dépendent des permissions dynamiques et de l’agence active.

### Salaires des employés

**Chemin :** RH & Administration → Salaires et rémunérations → **Salaires des employés**. Voir le § 18.6 pour le choix de la période et le détail du calcul. La liste distingue **Statut**, **Employé**, **Agence**, montants, paiements et reste. **Préparer la période** peut viser tous les employés admissibles ou une **Préparation ciblée (facultative)**. Une liste vide sous les filtres s’affiche comme telle ; **Chargement impossible** indique une erreur réelle.

Après préparation, la ligne **Brouillon** peut être **Ajustée** avec motif avant soumission. **Annuler** exige un motif et n’est proposé que sur un brouillon non soumis et non imputé. Une rémunération annulée éligible peut être **Supprimée** de la liste avec confirmation, tout en conservant ses traces historiques. **Soumettre** mène à la décision ; une rémunération **Soumise** peut être **Validée** ou **Rejetée** par le droit de validation. Une ligne **Validée** peut être **Imputée au budget** si un budget actif compatible existe. La dépense créée suit ensuite ses propres étapes **Soumettre** et **Approuver**. Le bouton **Payer** n’est proposé qu’après approbation de la dépense, pour un reste positif et une permission de paiement.

Dans **Décaisser la rémunération**, choisissez un compte de trésorerie actif et compatible, une catégorie de sortie, la date de valeur, le bénéficiaire, la description et un montant positif au plus égal au reste à payer ; une réservation dédiée peut être choisie si elle existe. Le paiement modifie le montant payé et le reste, sans réécrire le calcul initial. **Historique** permet de vérifier chaque transition. Ne confondez pas l’ajustement motivé du montant payable d’un brouillon avec le recalcul automatique des cotisations : les instantanés de calcul restent la référence de la préparation.

### Rémunérations des prestataires

**Chemin :** RH & Administration → Salaires et rémunérations → **Rémunérations des prestataires**. Le bouton **Nouvelle constatation** requiert `hr.provider.remuneration.prepare` et propose les contrats actifs éligibles. Sélectionnez le contrat, puis renseignez les champs adaptés au mode contractuel : **Période** avec dates de début et de fin pour une rémunération périodique, **Montant brut** pour un forfait, ou **Échéance non utilisée** pour un échéancier. Sans règle de prorata validée, seules les périodes mensuelles complètes sont admises. Une **Retenue explicite** est facultative mais exige une justification si elle est positive. Cliquez sur **Créer la préparation** et vérifiez contrat, service, agence, brut, retenue et net.

Les statuts affichés sont **Préparation**, **Soumise**, **En attente de traitement financier**, **Rejetée** et **Annulée**. Une préparation ou une constatation rejetée peut être **Soumise** à nouveau ou **Annulée** avec motif selon les droits. Une ligne **Soumise** peut être **Validée** ou **Rejetée** par l’utilisateur habilité. Une ligne validée passe à la section **Traitement financier des prestations** ; la validation n’est pas le décaissement. Une liste vide affiche **Aucune rémunération prestataire enregistrée** ; une erreur API affiche **Chargement impossible** et doit être traitée distinctement.

### Traitement financier des prestations

Cette section affiche les rémunérations de prestataires validées. Pour chacune, **Créer la demande financière** choisit un budget actif, disponible et compatible lorsque la demande n’existe pas encore. La demande crée une **dépense budgétaire en brouillon** : soumettez-la et faites-la approuver dans **Budgets & Dépenses** avant tout paiement. Lorsque la dépense budgétaire est liée, **Décaisser** ouvre un formulaire distinct : **Moyen de règlement prestataire**, **Compte de trésorerie autorisé**, **Catégorie de dépense**, **Moyen de paiement central**, **Montant**, **Date de valeur**, **Bénéficiaire**, **Référence** et **Description**. Le compte et la catégorie proposés doivent être actifs, compatibles avec la devise et le périmètre. **Moyen de règlement** permet, selon droit, d’enregistrer par exemple un virement bancaire, Mobile Money, un chèque ou des espèces ; les coordonnées sensibles sont traitées par le serveur.

Vérifiez le contrat et les documents exigés **Avant paiement** ; pour une personne morale, une facture typée rattachée au contrat est obligatoire. Puis contrôlez la dépense et le mouvement de trésorerie après décaissement. Ne créez pas une seconde demande financière si la ligne porte déjà une dépense. Une absence de rémunération validée est un état vide normal ; **Chargement impossible** signale un incident d’accès ou de service qui ne doit pas être interprété comme l’absence de prestations.

### Budgets, dépenses et approbations

**Chemin :** RH & Administration → **Budgets & Dépenses**, onglets **Budgets**, **Dépenses** et **Approbations** selon droits. **Nouveau budget** ouvre le formulaire avec libellé, périmètre concession ou agence autorisé, montant initial positif, catégorie éventuelle et dates de début et de fin. **Catégories budgétaires** gère le référentiel associé. Chaque budget affiche montant initial, fonds ajoutés, dotation totale, dépensé, disponible, période, catégorie et statut ; **Historique des décisions** et **Historique des fonds** éclairent son évolution.

Un budget **Brouillon** peut être modifié, annulé avec motif ou soumis ; un budget **Rejeté** peut être modifié, rouvert ou soumis ; un budget **Soumis** peut être approuvé ou rejeté ; un budget **Actif** peut recevoir une **Demande de rallonge** ou être clôturé avec motif. La clôture est définitive et bloquée par une dépense en attente, un engagement non soldé, une réservation active ou une rallonge soumise. Ne considérez pas une demande de rallonge comme des fonds disponibles avant sa décision.

**Ajouter une dépense** n’est proposé que pour un budget actif autorisant la création et présentant un disponible positif. Les onglets **Dépenses** et **Approbations** permettent recherche, filtre budgétaire, statut et période ; la liste affiche date, budget, libellé, montant, état, décaissé et reste. Une dépense **Brouillon** ou **Rejetée** peut être modifiée puis soumise ; une dépense **Soumise** attend approbation ou rejet ; une dépense non annulée peut être annulée selon droit. **Décaisser / Historique** devient un décaissement possible seulement si la dépense est admissible, le reste positif et les droits de dépense et de trésorerie réunis. Une approbation engage la dépense ; elle ne prouve pas un paiement. Consultez séparément l’historique des décaissements et le journal financier.

**Exemple fictif.** Un budget de 1 000 000 FCFA est approuvé. Une dépense salariale de 400 000 FCFA y est imputée puis approuvée : le disponible budgétaire diminue selon l’engagement, tandis que le montant payé reste nul avant décaissement. Un premier paiement autorisé de 150 000 FCFA laisse 250 000 FCFA à payer. Le budget, la dépense, la rémunération et le mouvement de trésorerie doivent être contrôlés dans leurs écrans respectifs.

## 18.4 Stocks internes, affectations et valorisation

**Chemin :** RH & Administration → **Stocks internes**. Les onglets sont **Articles et stocks**, puis, avec `hr.stock.acquisition.view`, **Valorisation patrimoniale** et **Acquisitions historiques**. Il s’agit du matériel interne de LCA ; les pièces vendues ou consommées par un ordre de réparation relèvent du module **Pièces de rechange**.

### Articles et stocks

La liste **Articles et stocks** propose recherche et filtre d’agence, ainsi que **Voir les inactifs / Masquer les inactifs**. Chaque ligne montre désignation, référence, catégorie, agence, stock courant, seuil minimum et état. Un stock au seuil ou en dessous est signalé. La liste est paginée ; **Historique** reste accessible pour un article inactif, alors que les nouveaux mouvements sont réservés aux articles actifs.

Avec `hr.stock.manage`, préparez d’abord une **Catégorie** active. Cliquez sur **Nouvel article**, renseignez **Désignation**, **Catégorie**, **Unité de mesure** et **Agence** (obligatoires), puis éventuellement **Référence** et **Seuil minimum**. L’unité décrit le comptage réel, par exemple « pièce » ou « carton ». Cliquez sur l’action d’enregistrement, puis vérifiez l’article et son agence. **Modifier** permet de corriger les informations courantes d’un article actif ; **Désactiver / Réactiver** change son admissibilité aux nouveaux mouvements sans effacer l’historique.

Pour une variation de quantité, ouvrez **Mouvement** sur l’article actif. Choisissez **Entrée** avec `hr.stock.entry` ou **Sortie** avec `hr.stock.exit`, puis renseignez une **Quantité** positive. Pour une entrée, complétez si applicable le **Prix unitaire d’acquisition** ; ajoutez un **Motif**, une **Référence** et une **Référence justificatif ou facture** lorsque disponibles. Cliquez sur **Enregistrer** et vérifiez le mouvement, son signe et le solde de quantité. Une modification du seuil minimum ne remplace pas un mouvement de stock. Une sortie ne doit pas être saisie pour simuler une affectation à un employé : utilisez le circuit d’affectation décrit ci-dessous.

### Valorisation patrimoniale et affectations

L’onglet **Valorisation patrimoniale** affiche, par article et agence, les quantités **Acquises**, **Disponibles**, **Affectées**, **Retournées**, **Sorties définitivement** et **Détenues par LCA**. Il présente aussi les valeurs historiques démontrables et les articles à **Coût incomplet**. Un coût moyen affiché est indicatif : il ne remplace pas le prix propre à chaque acquisition.

Cliquez sur **Affectations** pour lire à quel employé de l’agence un matériel a été remis, avec date, quantité et état **Affecté**, **Retour partiel** ou **Retourné**. Avec `hr.stock.assignment.manage`, **Nouvelle affectation** demande un employé de l’agence, une quantité disponible positive, une date et des notes facultatives. **Retourner** demande une quantité au plus égale au reste et une date de retour. Après chaque action, vérifiez les quantités disponibles et affectées ; un retour partiel laisse un reste affecté. L’affectation de matériel n’est ni une vente ni une charge salariale automatique.

### Acquisitions historiques et référence comptable

L’onglet **Acquisitions historiques** présente date, référence, article, catégorie, agence, quantité, prix unitaire, total, justificatif et état **Associée** ou **À traiter** pour la référence comptable. La recherche porte sur article, agence et références ; **CSV** exporte les lignes filtrées avec des libellés français. Un coût absent apparaît comme **Coût inconnu** ; ne remplacez pas cette absence par une estimation non justifiée.

Avec `hr.stock.acquisition.manage`, **Associer** ou **Modifier** ouvre **Référence comptable de l’acquisition**. Saisissez une référence de pièce ou d’opération comptable déjà connue, puis enregistrez. Cette association documentaire ne génère **aucune écriture comptable** et ne transforme pas automatiquement l’article en immobilisation. Vérifiez la référence de la pièce correspondante dans la comptabilité avant de conclure que l’acquisition est rapprochée.

**Exemple fictif.** L’agence A crée un article « Ordinateur de recette » en unités « pièce », enregistre une entrée de deux unités avec un coût de 300 000 FCFA chacune et une référence de facture fictive, puis affecte une unité à un employé. Le stock disponible est d’une unité et une unité est affectée ; l’historique conserve les deux unités acquises et le coût d’origine. Une référence comptable peut ensuite être associée sans créer une nouvelle écriture.

## 18.5 Cotisations : référentiel et affectation individuelle

La **cotisation générale** définit un calcul et une répartition par défaut. Elle n’est appliquée à un salarié qu’au travers d’une **affectation individuelle** applicable à la période préparée. La configuration du référentiel ne prépare aucune rémunération à elle seule.

### Définir une cotisation

**Chemin :** RH & Administration → Configuration salariale → Cotisations. **Droit d’écriture :** `hr.contribution.manage` avec périmètre AGENCY. Les autres droits de consultation sont distincts.

1. Dans **Nouvelle cotisation**, renseignez l’**Intitulé** obligatoire. La description est facultative.
2. Choisissez le **Mode de calcul** : **Montant fixe** ou **Pourcentage**. Renseignez un montant positif ou un taux positif. Pour un pourcentage, choisissez l’**Assiette de calcul** proposée : salaire de base ou salaire brut.
3. Choisissez la **Périodicité** : **Mensuelle** ou **Ponctuelle**.
4. Choisissez le **Mode de prise en charge** : salarié, employeur ou partagée. En mode partagé, renseignez les deux parts positives dont la somme est 100 %.
5. Lisez l’aperçu des parts lorsqu’il est affiché, puis cliquez sur **Ajouter la cotisation**. Vérifiez le code, les parts et le statut dans le tableau.

**À ne pas faire :** ne saisissez pas le montant patronal comme une retenue salariale. Le mode de calcul produit le montant total ; la prise en charge détermine qui le supporte. La modification du référentiel ne réécrit pas les rémunérations déjà préparées.

### Affecter une cotisation à un employé

**Chemin :** RH & Administration → Personnel → dossier employé → Cotisations affectées. **Droits :** `hr.contribution.view` pour consulter et `hr.contribution.assign` avec périmètre AGENCY pour agir. L’employé doit appartenir à l’agence active et la cotisation doit être active dans la concession correspondante.

1. Choisissez une cotisation active et contrôlez le montant ou le taux, la périodicité et le mode de prise en charge.
2. Conservez la **configuration par défaut** si le salarié doit suivre le référentiel. Pour une exception explicitement voulue, modifiez la répartition : l’affectation sera **personnalisée**.
3. Renseignez le **Début d’application** obligatoire et, si nécessaire, une **Fin d’application** qui ne précède pas le début.
4. Contrôlez l’aperçu des parts pour les montants fixes, puis cliquez sur **Affecter la cotisation**.
5. Vérifiez la nouvelle ligne, sa période et la mention **Configuration par défaut du référentiel pour les nouvelles préparations** ou **Configuration personnalisée**. Une affectation active chevauchante de la même cotisation est refusée.

Pour modifier la répartition d’une affectation active, cliquez sur **Répartition**. **Enregistrer la personnalisation** fixe une exception individuelle ; **Rétablir la répartition par défaut** fait à nouveau suivre la répartition actuelle du référentiel lors des prochaines préparations. La configuration historique peut nécessiter ce choix explicite lorsqu’elle ne correspond plus au référentiel.

### Terminer, annuler ou supprimer une affectation

**Terminer aujourd’hui** fixe la fin d’une affectation en cours lorsque cette action est proposée. **Annuler** s’affiche à côté de **Répartition** pour une affectation en cours, sous réserve de `hr.contribution.assign`. Confirmez dans la fenêtre modale : le badge devient **Annulée**, les boutons **Annuler** et **Répartition** disparaissent et **Supprimer** apparaît. Une affectation annulée est exclue des nouvelles préparations salariales. Les instantanés déjà créés demeurent inchangés.

Après annulation, cliquez sur **Supprimer**, puis confirmez. La suppression est logique : la ligne quitte la liste opérationnelle, mais ses références historiques et l’audit restent conservés. Une suppression directe d’une affectation en cours est refusée. Une cotisation annulée ou supprimée peut être réaffectée au même salarié, si les autres conditions sont remplies. Aucune de ces actions ne désactive le référentiel général ni les affectations d’autres employés.

### Exemple de répartition

Pour un salaire de base fictif de **400 000 FCFA** et une prime approuvée de **50 000 FCFA**, le brut vaut **450 000 FCFA**. Une cotisation mensuelle fixe de **25 000 FCFA**, sans autre retenue, produit :

| Prise en charge | Cotisation salariale | Charge patronale | Salaire net |
| --- | ---: | ---: | ---: |
| Salarié 100 % | 25 000 FCFA | 0 FCFA | 425 000 FCFA |
| Employeur 100 % | 0 FCFA | 25 000 FCFA | 450 000 FCFA |
| Partagée 50/50 | 12 500 FCFA | 12 500 FCFA | 437 500 FCFA |

Pour un taux de **10 % sur le salaire brut**, l’assiette est **450 000 FCFA** et la cotisation totale **45 000 FCFA**. En prise en charge patronale à 100 %, le net reste **450 000 FCFA** et la charge patronale est **45 000 FCFA**. Si l’assiette choisie est le salaire de base, le total se calcule sur **400 000 FCFA**.

## 18.6 Rémunérations par période

**Chemin :** RH & Administration → Salaires et rémunérations → Salaires des employés → Rémunérations par période. La consultation requiert les droits de rémunération et de confidentialité salariale applicables ; la préparation requiert `hr.remuneration.prepare` avec périmètre AGENCY. Une permission OWN ne permet que la consultation dans son périmètre.

1. Vérifiez que l’employé est actif, qu’un contrat actif et un salaire applicable existent pour la période choisie.
2. Utilisez le calendrier du champ **Période** pour choisir un jour. Le mois et l’année de cette date constituent la période salariale transmise au calcul. Le champ est initialisé à la date locale du poste.
3. Si nécessaire, filtrez par statut, employé et agence. Cliquez sur **Préparer la période** lorsque l’action est autorisée.
4. Lisez le retour de préparation : un employé déjà préparé, sans contrat actif, sans salaire applicable ou avec un net non positif peut être exclu.
5. Contrôlez le tableau : salaire de base, primes, brut, absences non rémunérées, cotisations salariales, charges patronales, net, montant payé, reste à payer, statut et budget ou dépense. Les retenues sont affichées sans signe négatif artificiel ; un zéro est **0 FCFA**.

Le net est le brut diminué des absences non rémunérées et **de la part salariale seulement**. Les charges patronales sont enregistrées séparément. La préparation crée un instantané ; modifier ensuite un référentiel ou une affectation ne recalcule pas cet instantané. Les actions ultérieures de soumission, validation, imputation, paiement, annulation et suppression sont conditionnées par les statuts et permissions visibles dans le tableau.

**En cas de blocage.** Une affectation historique dont l’origine est inconnue et dont la répartition diffère du référentiel peut empêcher la préparation. Dans le dossier de l’employé, ouvrez **Répartition** et confirmez la personnalisation ou rétablissez le défaut selon la décision métier. Ne modifiez pas une rémunération historique pour contourner ce contrôle.

## 18.7 Congés et absences

**Chemin :** RH & Administration → **Congés & absences** affiche les demandes autorisées avec filtres **Employé / matricule**, **Statut**, **Type**, **Agence**, dates **Du / Au** et pagination. Le tableau montre la période, le nombre de jours **calendaires**, l’origine **Employé** ou **RH**, et le statut **Brouillon**, **En attente**, **Approuvée**, **Refusée** ou **Annulée**. Les motifs et justificatifs sensibles ne figurent pas dans cette liste générale. Elle ne calcule pas de solde légal de congés.

Pour agir, ouvrez **Personnel → dossier employé → Congés & absences**. Avec le droit de demande ou de gestion, **Nouvelle demande** propose un **Type actif**, une date de début et de fin obligatoires, puis un motif facultatif. **Enregistrer** crée le brouillon ; **Modifier** reste possible sur ce brouillon. **Soumettre** passe en attente. Un utilisateur ayant `hr.leave.approve` peut **Approuver** ou **Refuser** la demande ; **Annuler** est proposé dans les états admissibles avec le droit correspondant. Un type configuré avec **Justificatif obligatoire avant approbation** exige un dépôt dans **Justificatifs GED** du dossier avant la décision. Un type inactif reste lisible sur les demandes historiques, sans être proposé pour une nouvelle demande.

Le bouton **Configurer les types de congé** du dossier employé, réservé à `hr.leave.type.manage`, permet de créer un libellé et une description, puis de définir **Justificatif obligatoire avant approbation** et **Approbation requise**. Le code est stable et l’historique demeure après désactivation d’un type. **Exemple fictif :** une absence du 4 au 6 décembre compte trois jours calendaires ; une approbation valide la demande RH, sans calcul automatique d’un solde réglementaire. Contrôlez le statut et le justificatif dans la fiche, puis l’effet éventuel sur la préparation salariale (§ 18.6).

## 18.8 Primes et paramètres salariaux

**Primes** dans la navigation RH est une liste filtrable par employé ou matricule, statut et agence ; elle affiche type, date de référence, montant et état **Brouillon**, **En attente**, **Approuvée**, **Refusée** ou **Annulée**. Les documents sensibles ne sont accessibles que dans la fiche employé. Pour attribuer une prime, ouvrez **Personnel → dossier employé → Primes** avec `hr.bonus.manage` : cliquez sur **Attribuer une prime**, sélectionnez un **Type actif**, saisissez **Montant** positif, **Date de référence** et **Description ou motif** obligatoires, puis éventuellement début et fin de période. **Enregistrer** crée un brouillon ; **Modifier** et **Soumettre** sont proposés sur ce brouillon. Avec `hr.bonus.approve`, **Approuver** ou **Refuser** une prime en attente ; **Annuler** demande un motif selon le droit. Une prime approuvée peut participer à une nouvelle préparation de paie applicable, mais la décision RH seule ne crée ni paiement ni écriture financière.

Avec `hr.bonus.type.manage`, **Configurer les types de prime** dans le dossier crée un libellé de type et une description facultative. **Désactiver / Réactiver** règle la sélection des nouvelles primes ; les anciens dossiers conservent leur type et leur code. **GED prime** reçoit les justificatifs rattachés selon les permissions GED.

Dans **Configuration salariale**, **Cotisations** suit le § 18.5. **Paramètres salariaux** liste par employé le matricule, la fonction, l’agence, le compte ERP, le statut et le salaire actuel, selon `hr.salary.view`. La fiche employé et les actions de gestion du salaire courant ou historique sont distinctes ; avant de préparer un mois, vérifiez la période d’effet du salaire et le contrat. Ne corrigez pas une rémunération historique en changeant le salaire actuel : la préparation antérieure conserve son instantané (§ 18.6).

## 18.9 Fiscalité et reporting RH

**Fiscalité** (`fiscal.obligation.view`) affiche **Fiscalité d’entreprise** : natures fiscales, obligations, échéances, déclarations, paiements, montant déclaré et reste. Avec `fiscal.catalog.manage`, **Configurer une nature** exige code, libellé et autorité. Avec `fiscal.obligation.manage`, **Nouvelle obligation** exige nature, référence, début et fin de période et date d’échéance ; l’assiette et le montant déclaré sont saisis selon les données validées, sans taux présumé par le guide. Une obligation **Brouillon** ou **Rejetée** peut être **Soumise** ; une obligation **Soumise** peut être **Validée** ou **Rejetée** avec motif ; une obligation validée ou partiellement réglée peut être **Réglée** avec la permission de paiement. Contrôlez chaque règlement et le reste dans l’historique financier ; une validation de déclaration n’est pas un décaissement.

**Reporting** (`hr.reporting.view`) propose **Ce mois**, **Ce trimestre**, **Cette année** ou des dates **Du / Au**. Les flux suivent les dates filtrées ; les effectifs, salaires et stocks représentent l’état actuel. Vérifiez cette différence avant de comparer une période ancienne au stock présent. Cet écran est consultatif : corrigez un dossier dans son module source, puis relisez le rapport. Les agrégats de rémunération restent soumis à la confidentialité et au périmètre d’agence.

# 19 Centre de notifications

Les notifications signalent des événements métier sans réaliser elles-mêmes l’opération. Le **Centre de notifications** (`/notifications`) nécessite `notifications.view`. Le compteur de l’en-tête montre les notifications personnelles non lues dans le contexte autorisé ; l’ouverture de la ressource liée exige aussi la permission du module destinataire. L’auteur, l’agence d’origine, la date, la catégorie et la priorité sont consultables dans chaque ligne ou dans **Consulter les détails**.

## 19.1 Lire, filtrer et traiter les notifications

1. Ouvrez **Centre de notifications**. Choisissez **Mes notifications** ; **Agence** n’est proposé que si `notifications.view` a le scope `AGENCY`. Les filtres **Toutes / Non lues** et **Catégorie** limitent la liste ; seules les catégories dont vous pouvez consulter la ressource sont proposées.
2. Lisez le titre, le message, la priorité, l’auteur et l’agence. Ouvrez **Consulter les détails** dans le menu d’actions pour retrouver la référence métier et la date. Les listes paginent par 10 ou 20. Une liste vide sous un filtre n’est pas une erreur de chargement.
3. Si un bouton d’accès à la ressource apparaît, cliquez dessus pour ouvrir le module lié. Son absence peut venir de la permission de navigation ou d’un lien historique indisponible ; elle ne supprime pas la notification.
4. Pour **votre** notification non lue, choisissez **Marquer comme lue** avec `notifications.update`. **Tout marquer comme lu** traite vos notifications non lues accessibles. **Archiver**, avec `notifications.archive`, retire votre notification de la liste courante sans effacer l’opération métier.
5. En cas de message **Impossible de charger les notifications**, utilisez **Réessayer** ; ne confondez pas cet incident avec **Aucune notification pour le moment**.

Les actions individuelles ne sont pas proposées sur les notifications d’autrui visibles via **Agence**. Une notification archivée n’annule ni la vente, ni l’OR, ni le paiement qu’elle signale. Exemple fictif : après une demande de transfert de véhicule, ouvrez la notification de l’agence destinataire, contrôlez la référence et accédez au transfert avec un compte habilité ; la réception physique se confirme dans le dossier de transfert, pas dans le centre de notifications.

# 20 Activité utilisateurs

**Activité utilisateurs** (`/activity`) consulte les actions métier auditées dans le périmètre de `activity.view`. Avec `OWN`, seules les actions de l’utilisateur sont accessibles ; avec `AGENCY`, celles de l’agence active le sont. La mention **Administration globale** dans la colonne **Contexte** décrit l’origine d’un événement : elle n’est pas un scope RBAC actif. Les détails sensibles d’une activité liée à un autre domaine peuvent rester masqués si sa permission métier manque.

## 20.1 Rechercher, lire et imprimer une activité

1. Ouvrez **Activité utilisateurs**. Recherchez une action, un module, une ressource ou un acteur. Combinez au besoin les filtres **Utilisateur**, **Module**, **Action**, **Opération**, **Contexte**, **Agence**, **Concession**, **Date de début** et **Date de fin**. Les options d’agence et de concession sont limitées à votre périmètre.
2. Lisez les colonnes **Date**, **Acteur**, **Action**, **Ressource** et **Contexte**. La date est affichée selon le fuseau configuré pour la concession, avec un repli sur Africa/Brazzaville. Un compte devenu inactif reste identifiable dans l’historique.
3. Cliquez sur **Voir** pour ouvrir le détail : action, auteur, contexte, sections descriptives et, si autorisées, modifications avant/après. Une information restreinte ne doit pas être déduite du titre seul. **Imprimer cette activité** crée la fiche PDF correspondante.
4. **Imprimer les activités filtrées** produit un PDF sur l’ensemble du résultat filtré, dans la limite de 1 000 événements ; affinez les filtres si cette limite est dépassée. La pagination de l’écran ne réduit pas le périmètre du rapport imprimé. **Réinitialiser** retire les critères.
5. Si la liste indique **Aucune activité ne correspond aux filtres**, élargissez les dates et critères. Si elle affiche une erreur, utilisez **Réessayer**. Un utilisateur ne peut pas corriger ou supprimer une action historique depuis cet écran.

**Exemple fictif.** Après la confirmation d’un transfert de véhicule de recette, filtrez le module **Véhicules**, la date et l’agence. Ouvrez l’activité concernée, vérifiez l’auteur et le contexte, puis imprimez sa fiche si un justificatif est nécessaire. L’activité prouve l’action tracée ; elle ne remplace pas la consultation du véhicule et de son mouvement.

# 21 Administration des utilisateurs et des accès

L’écran **Utilisateurs et habilitations** (`/users`) rassemble **Collaborateurs**, **Rôles et permissions** et **Sécurité du compte** selon les habilitations. Les permissions sont dynamiques et liées à l’agence ; le nom d’un rôle n’accorde pas seul l’accès. Les périmètres métier configurables sont **OWN** (ses propres dossiers selon le droit) et **AGENCY** (dossiers de l’agence autorisée). Un changement d’agence active recalcule menus, actions et données accessibles (§ 2.3).

## 21.1 Collaborateurs

**Accès :** **Utilisateurs et habilitations** → **Collaborateurs**. Avec `users.view`, recherchez par nom ou adresse électronique, puis filtrez par statut, agence et rôle. Le tableau indique le collaborateur, ses rôles, son agence, son rattachement éventuel à un employé, son état 2FA et son état actif. La pagination évite de conclure qu’un compte est absent après la première page.

### Créer un collaborateur et définir ses agences

1. Avec `users.create`, `users.assign_role` et `users.assign_agency`, cliquez sur **Ajouter un collaborateur**. Saisissez **Prénom(s)**, **Nom**, **E-mail** et **Mot de passe initial** (au moins huit caractères). **Téléphone** et **Fonction** sont facultatifs.
2. Dans **Agences d’affectation**, cochez au moins une agence active. Pour chaque agence retenue, attribuez au moins un rôle métier actif. Indiquez une **Agence principale** : elle sera le contexte initial de connexion. Un rôle d’une agence ne doit pas être présumé applicable aux autres.
3. Si vous disposez de `hr.employees.manage` et que la personne fait partie du personnel, choisissez **Employé de la concession**. Les champs RH proposés sont matricule, fonction RH, date d’embauche et statut ; un matricule laissé vide est généré. Un compte ERP et une fiche RH ne doivent pas être confondus pour un intervenant extérieur.
4. Cliquez sur **Enregistrer**. Retrouvez le compte dans la liste et contrôlez agence principale, affectations, rôle et état 2FA. Le formulaire refuse une agence sans rôle ou un mot de passe initial trop court.

**Modification et sécurité.** **Modifier** ajuste l’identité et, selon les droits distincts, les affectations d’agence et de rôle. **Photo** accepte JPEG, PNG ou WebP. **Mot de passe** réinitialise le secret et révoque toutes les sessions du compte. **Désactiver** empêche les nouvelles connexions et affectations sans supprimer l’historique ; **Réactiver** rend l’accès possible selon les droits courants. La désactivation de son propre compte actif est bloquée par l’écran. **Activité** ouvre la piste d’audit filtrée sur l’utilisateur. Ne créez pas un doublon pour remplacer un compte à corriger.

**Exemple fictif :** un vendeur habilité dans deux agences reçoit un rôle adapté dans chacune et l’agence A comme principale. Après connexion, il vérifie l’agence A et ses menus ; en choisissant B, il contrôle à nouveau ses accès. Une donnée de A ne doit pas apparaître dans B hors autorisation explicite.

## 21.2 Rôles et permissions

**Accès :** **Utilisateurs et habilitations** → **Rôles et permissions** (`/users?tab=matrix`). Recherchez un rôle, filtrez son état, ouvrez sa fiche et vérifiez ses permissions. Un rôle système est protégé et ses privilèges natifs sont en lecture seule ; les opérations de création, modification, désactivation et suppression visent les rôles métier selon les permissions `roles.*`.

1. Avec `roles.create`, cliquez sur **Créer**, saisissez un **Nom** obligatoire et une **Description** facultative, puis **Créer et configurer**. Le code interne stable est généré.
2. Avec `roles.permissions.manage`, ouvrez **Permissions du rôle**. Recherchez une permission ou filtrez par domaine, cochez uniquement les actions voulues et choisissez le périmètre compatible proposé pour chacune : **OWN** ou **AGENCY**. Une ancienne valeur incompatible empêche l’enregistrement jusqu’à correction ou désactivation de la permission.
3. Cliquez sur **Enregistrer les modifications**. Les habilitations deviennent immédiatement effectives ; contrôlez le rôle sur un compte de recette dans l’agence concernée. **Annuler les changements** restaure le brouillon local avant enregistrement.
4. **Désactiver** suspend les permissions configurées en conservant les affectations ; **Réactiver** les rend à nouveau effectives. **Supprimer** un rôle attribué demande un rôle de remplacement actif avant confirmation ; les utilisateurs eux-mêmes ne sont pas supprimés.

Les politiques 2FA par rôle apparaissent également dans cet onglet. Une permission non délégable reste inaccessible même si un administrateur peut voir son libellé. Vérifiez le périmètre sur chaque permission et le résultat réel dans l’agence active avant d’élargir un rôle.

## 21.3 Sécurité du compte et double authentification

**Accès :** **Utilisateurs et habilitations** → **Sécurité du compte** (`/security/2fa`). Le centre affiche selon les droits **Vue d’ensemble**, **Paramètres généraux**, **Politiques par rôle**, **Politiques individuelles**, **Appareils de confiance** et **Mes appareils**. La vue d’ensemble distingue comptes protégés, obligations et appareils actifs, expirés ou révoqués. Elle ne donne pas accès aux secrets ni aux codes de récupération des utilisateurs.

Dans **Politiques par rôle**, un administrateur autorisé recherche le rôle puis **Imposer la double authentification** ou **Retirer l’obligation** ; l’obligation du rôle système protégé ne peut pas être retirée. Dans **Politiques individuelles**, il consulte un utilisateur de son périmètre et peut imposer ou retirer l’obligation autorisée. Depuis la ligne du collaborateur, **Double authentification** montre son état ; la réinitialisation exige un motif d’au moins trois caractères et révoque ses sessions. Certaines opérations sensibles exigent une authentification renforcée récente ; si elle a expiré, confirmez votre identité puis relancez explicitement l’action.

**Appareils de confiance** permet de révoquer une confiance dans le périmètre autorisé ; **Mes appareils** concerne les siens. Révoquer une confiance impose à nouveau le code TOTP à la prochaine connexion, sans fermer automatiquement la session en cours. La gestion de son propre TOTP, des codes de récupération et de l’enrôlement est décrite au § 2.2. Ne communiquez jamais ces codes pour résoudre un incident d’administration.

# 22 Paramètres Concession

**Paramètres Concession** (`/settings`) rassemble les référentiels communs. Les onglets visibles dépendent de permissions distinctes ; la lecture d’un onglet n’autorise pas sa modification. Configurez d’abord l’identité et les agences, puis les référentiels requis par les opérations. Une modification d’un paramètre n’altère pas silencieusement les documents officiels ou données historiques déjà figés.

## 22.1 Identité, fiscalité et agences

Dans **Identité & fiscalité**, consultez ou, avec `settings.general.manage`, modifiez **Nom commercial** (obligatoire), **Raison sociale**, **Forme juridique**, **NIU**, **RCCM**, adresse, ville, pays, site web, **RIB**, **Devise ISO** et **Fuseau horaire** (obligatoires). Le même formulaire contient **TVA par défaut**, durée par défaut des rendez-vous et essais, ainsi que l’autorisation de main-d’œuvre forfaitaire supplémentaire au SAV. Cliquez sur **Enregistrer les modifications**, puis relisez les valeurs ; ces paramètres alimentent notamment les nouveaux documents commerciaux et comptables. Le logo commercial accepte PNG ou JPEG jusqu’à 2 Mio ; son remplacement concerne les nouveaux documents, pas le logo de l’interface.

Dans **Agences**, avec `settings.agencies.manage`, cliquez sur **Créer l’agence**, saisissez **Nom de l’agence** et **Code agence** obligatoires, puis, si utiles, adresse, ville, téléphone et e-mail. Le code doit être unique. **Modifier** corrige les coordonnées ; **Désactiver / Réactiver** change la disponibilité sans détacher l’historique métier. Contrôlez l’agence dans la liste avant d’affecter des utilisateurs (§ 21.1). Une agence inactive ne doit pas être proposée pour une nouvelle affectation.

## 22.2 Référentiels commerciaux, véhicules et atelier

| Onglet | Procédure et contrôle |
| --- | --- |
| **Constructeurs** | **Créer un constructeur** avec nom obligatoire ; définir si la garantie constructeur est disponible, la durée et limite kilométrique par défaut, et les marques rattachées. Le code interne est généré. **Modifier**, **Désactiver** ou **Réactiver** selon les droits ; vérifier l’usage dans les véhicules et garanties. |
| **Services de livraison** | Créer ou modifier nom, prix par défaut positif, devise, ordre et description ; **Enregistrer** puis contrôler l’état actif. Le code est généré. Le tarif TTC est figé lors de l’ajout du service à un dossier de livraison : modifier le référentiel ne réécrit pas les dossiers existants. |
| **Checklist livraison** | Configurer les points et modèles proposés aux nouveaux dossiers ; relire les intitulés et leur ordre avant usage. Les contrôles d’une livraison déjà préparée suivent son instantané (§ 10.2). |
| **Atelier & Ponts** | Dans **Barèmes horaires atelier**, créer un code, un libellé et un tarif HT/h de concession ; **Surcharger** le tarif d’une agence ou **Hériter** pour revenir au tarif concession. Vérifier la colonne **Effectif** avant un nouveau chiffrage SAV. |
| **Fournisseurs** | Créer ou modifier une fiche fournisseur, notamment nom et téléphone dans leurs champs dédiés ; vérifier son état avant une commande ou facture Magasin. |
| **Parcs, Showrooms & Garages** | Choisir l’agence, le type **Parc automobile**, **Showroom** ou **Garage**, puis saisir le nom ; **Créer**. **Renommer** ou **Désactiver / Réactiver** selon les droits. Vérifier agence et type avant un transfert de véhicule. |
| **Contrats** | Créer et maintenir les modèles de contrat salarié ou prestataire (intitulé, durée et paramètres proposés). Le code est généré ; l’attribution et l’activation individuelles se font dans les dossiers RH (§ 18.1–18.2). |

**Exemple fictif :** une nouvelle agence de recette exige une agence active, des emplacements de véhicules de cette agence, des utilisateurs avec rôles adaptés et, si le SAV y chiffre, un tarif horaire effectif. Un barème de concession seul peut être surchargé localement ; vérifiez la valeur réellement affichée dans **Effectif**.

## 22.3 Documents, signatures et cachets

Dans **Documents et GED**, avec `settings.documents.manage`, créez d’abord une **Catégorie** (nom obligatoire), puis un **Type de document** rattaché à cette catégorie (nom obligatoire). Le code technique est généré et stable ; **Modifier** change le nom ou l’ordre d’affichage, **Désactiver / Réactiver** règle la disponibilité pour les nouveaux dépôts. Recherchez les référentiels par nom ou code. Les documents anciens conservent leurs liens (§ 17).

Dans **Signatures & Cachets**, **Mon profil · Ma signature** permet, selon le droit, d’importer ou remplacer son fac-similé personnel. Il est versionné ; les documents déjà émis restent inchangés. Le profil personnel possède aussi un accès à **Ma signature**. Les **Catégories de cachets** classent les cachets institutionnels. Lors de la création d’un cachet, choisissez son image, sa catégorie, son agence propriétaire et les **Documents autorisés** ; une sélection vide interdit sa création. Les droits peuvent aussi limiter les rôles et les agences autorisés à l’utiliser. **Nouvelle version**, **Activer / Désactiver** et **Révoquer** sont des opérations distinctes. La révocation demande un motif ; la suppression définitive n’est admissible que si le cachet n’a jamais été utilisé, après vérification des références historiques par le serveur.

La section **Documents officiels · Règles d’émission** définit les marques permises ou requises selon le type de document. Une autorisation de cachet n’impose pas à elle seule son apposition. Avant une émission de recette, contrôlez le type de document, le rôle, l’agence et les marques réellement retenues. Ne remplacez pas une image pour modifier un PDF déjà émis : sa signature, son cachet et son empreinte historiques restent figés.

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

Pour un paiement partiel fictif de 4 000 000 FCFA sur une facture de 10 000 000 FCFA, l'encaissement est 4 000 000 FCFA et le restant dû 6 000 000 FCFA. Ne pas ressaisir ce règlement en entrée manuelle : cela créerait un doublon économique.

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

Le SAV possède son propre circuit : les paiements d'atelier confirmés déterminent un montant disponible par moyen de paiement ; un utilisateur habilité initie un transfert vers une destination compatible, puis une décision **Confirmé**, **Refusé** ou **Annulé** est enregistrée. Ce circuit utilise les permissions `service.transit.*` et se consulte aussi dans le journal SAV. Il ne faut pas le confondre avec le bouton de transfert direct entre comptes de trésorerie.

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

Cliquer **Réserver**, choisir un compte Caisse/Banque et une dépense approuvée compatible. Le montant restant à réserver est proposé intégralement et n’est pas modifiable dans ce formulaire. Saisir motif, bénéficiaire, échéance et, si utile, référence. Une insuffisance disponible bloque la création. La demande commence en brouillon ; elle ne diminue pas le solde.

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
2. Choisir le compte, éventuellement un profil validé, puis un CSV (5 Mo), XLSX ou image (10 Mo), ou PDF (15 Mo).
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
- les permissions d'administration, d'export et d'import existent côté serveur, mais aucun parcours complet d'édition ou d'import d'échange n'est exposé dans cet écran.

Le plan et la partie double s'inspirent du référentiel SYSCOHADA. Cela ne constitue pas une certification de conformité réglementaire complète.

## 15. Scénarios de formation

### A — Vente réglée intégralement

Facture véhicule fictive : 18 000 000 FCFA. Depuis la facture, enregistrer 18 000 000 FCFA avec le moyen et la destination proposés. Contrôler : solde facture à zéro, paiement confirmé, entrée de 18 000 000 FCFA dans Journal financier, puis événement/pièce dans Comptabilité → Intégrations/Écritures si le schéma est actif.

### B — Encaissement partiel

Facture 10 000 000 FCFA ; régler 4 000 000 FCFA. Vérifier paiement de 4 000 000 FCFA, reste dû 6 000 000 FCFA et une seule entrée en trésorerie. Un second paiement pourra solder le reliquat.

### C — Entrée indépendante

Cliquer **Nouvelle entrée**, compte Caisse XAF, catégorie Recettes diverses, 250 000 FCFA, date, motif et référence. Valider puis rechercher la référence dans le journal. Ne pas utiliser cette procédure pour reproduire un paiement de facture.

### D — Sortie avec justificatif

Cliquer **Nouvelle sortie**, compte Banque XAF, catégorie appropriée, 125 000 FCFA, bénéficiaire, motif et référence. Valider, ajouter le document depuis la ligne manuelle, puis vérifier le nouveau solde. En cas d'erreur, contrepasser avec motif.

### E — Transfert

Transférer 500 000 FCFA d'une Caisse vers une Banque compatible. Vérifier la sortie et l'entrée liées ; le total en FCFA reste identique.

### F — Encaissement SAV et transit

Enregistrer le règlement sur la facture atelier. Il produit le paiement et le flux automatique selon la configuration. Le circuit SAV peut ensuite initier un transfert en transit par moyen de paiement vers une destination compatible, soumis à décision. Contrôler le journal SAV et le Journal financier ; ne pas saisir une entrée manuelle doublon.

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
| `treasury.reconciliation.cancel` | Annuler un rapprochement | Annulation motivée sans mouvement de trésorerie |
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
| `accounting.mapping.view` | Consulter les liaisons | Trésorerie vers classe 5 |
| `accounting.mapping.manage` | Administrer les liaisons | Création/gestion avec date d'effet |
| `accounting.scheme.view` | Consulter les schémas | Règles d'automatisation |
| `accounting.scheme.manage` | Administrer les schémas | Création et activation/désactivation |
| `accounting.integration.view` | Consulter les intégrations | File d'événements comptables |
| `accounting.integration.error.view` | Consulter les erreurs | Détail du dernier échec |
| `accounting.integration.retry` | Relancer une intégration | Découverte et nouvelle tentative |
| `accounting.integration.export` | Exporter les intégrations | Autorisation d'export côté serveur |
| `accounting.ledger.view` | Consulter le grand livre | Lignes et soldes courants |
| `accounting.balance.view` | Consulter la balance | Ouverture, mouvements et clôture |
| `accounting.control.view` | Consulter les contrôles | Exécutions et anomalies |
| `accounting.control.execute` | Exécuter les contrôles | Contrôles non destructifs |
| `accounting.closure.manage` | Gérer les clôtures | Préparer, clôturer, rouvrir |
| `accounting.carryforward.manage` | Préparer les reports | Calcul préparatoire sans écriture |
| `accounting.statement.view` | Consulter les états financiers | Modèles préparatoires seulement |
| `accounting.statement.manage` | Gérer les modèles d'états | Permission côté serveur ; interface d'administration incomplète |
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

- **Compte financier** : caisse, banque ou réserve suivie dans la trésorerie.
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
- pas de création générique de créance ou de dette directement depuis la trésorerie : elles proviennent des factures clients, fournisseurs et autres modules ;
- la modification détaillée d'un brouillon comptable existe côté autorisation/API mais n'est pas un parcours complet mis en avant dans l'écran actuel ;
- les exports ne constituent pas, à eux seuls, une validation réglementaire ou fiscale.

## 20. Contrôle de fin d'opération

Après toute opération sensible : conserver la référence, vérifier le message de succès, rechercher la ligne dans son historique métier, contrôler le Journal financier, puis Intégrations/Écritures si un impact comptable automatique est attendu. Ne jamais compenser une anomalie par une seconde saisie sans avoir identifié la première.


# Choisir la bonne fonction

| Situation | Utiliser | Vérification essentielle |
| --- | --- | --- |
| Une personne manifeste un intérêt commercial avant vente. | **Prospect** dans CRM & Prospects ; **visiteur** dans Showroom & Réception si elle arrive physiquement à l’accueil. | Rechercher une fiche existante ; une visite peut être rattachée à un prospect ou client. |
| Il faut identifier un acheteur et suivre ses transactions. | **Fiche Client 360°**. | Contrôler les doublons et les coordonnées avant la vente. |
| Il faut proposer un prix avant engagement. | **Devis** ou **facture pro forma** selon le document demandé. | Aucun des deux ne remplace la facture définitive et son règlement. |
| Un véhicule arrive pour examen. | **Diagnostic SAV** avant un ordre de réparation lorsque le parcours le prévoit. | Vérifier l’origine du véhicule, le compte rendu et la décision du client. |
| Le SAV a besoin d’une pièce de stock. | **Demande interne** vers le Magasin ; utiliser une **commande fournisseur** pour approvisionner le stock. | Vérifier disponibilité, réservation, livraison et consommation séparément. |
| Une pièce est acquise sans commande fournisseur préalable selon le circuit autorisé. | **Achat direct** du Magasin. | Contrôler financement, réception et entrée en stock dans ce circuit. |
| Une pièce est vendue à un client sans OR. | **Vente directe** du Magasin. | Ne pas la confondre avec une sortie interne pour l’atelier. |
| L’argent est encaissé dans une activité opérationnelle. | **Caisse SAV ou Magasin** selon l’activité ; transférer ensuite si le circuit le prévoit. | Le transfert et la réception par la trésorerie centrale sont des étapes distinctes. |
| Une facture est réglée. | **Encaissement** de la facture. | Vérifier le solde de facture et le mouvement financier ; un transfert entre comptes ne règle pas la facture. |
| Il faut suivre des fonds et leurs contreparties comptables. | **Mouvement de trésorerie** pour les fonds ; **écriture comptable** pour les comptes. | Vérifier les deux journaux et les liaisons, sans présumer de leur simultanéité. |
| Une opération doit être neutralisée. | L’**annulation** métier ou la **contrepassation** financière proposée par l’écran et le statut. | Ne pas effacer ou modifier directement un document historique. |
| Un relevé comporte un débit et un mouvement candidat. | **Rapprochement simple** ; **groupe** si plusieurs allocations liées ; **allocation partielle** si seule une part est rapprochable. | Vérifier le montant restant de chaque côté. |
| Il faut définir une cotisation commune. | **Référentiel de cotisation** ; créer ensuite une **affectation individuelle** pour l’employé concerné. | Contrôler la part salariale, la part patronale et l’origine par défaut ou personnalisée. |
| Il faut planifier une dépense. | **Budget** pour l’enveloppe ; **dépense** pour l’engagement ; **approbation** pour la décision autorisée. | Vérifier la disponibilité et le statut avant le décaissement. |

# Parcours métier de bout en bout

## Visiteur jusqu’à la livraison d’un véhicule

1. Enregistrez le visiteur dans **Showroom et Réception** et recherchez une fiche existante.
2. Affectez ou prenez en charge la visite selon les permissions.
3. Créez le prospect CRM lorsque la visite devient une opportunité commerciale.
4. Qualifiez le besoin, planifiez les relances et, si nécessaire, l’essai routier.
5. Si un devis véhicule existe déjà, consultez-le et contrôlez son statut ; l’écran courant ne propose pas la création d’un nouveau devis véhicule (§ 5.2). Une facture pro forma peut formaliser une proposition selon son propre circuit (§ 5.3).
6. Après accord, créez la vente et vérifiez la garantie ainsi que les conditions financières.
7. Émettez la facture puis enregistrez chaque règlement réel séparément.
8. Planifiez la livraison, complétez la checklist et obtenez les autorisations requises.
9. Remettez physiquement le véhicule et vérifiez les mises à jour de stock, vente et garantie.

## Réception SAV jusqu’à la restitution

1. Recherchez le client et le véhicule, puis créez ou ouvrez le dossier SAV.
2. Enregistrez la réception et le kilométrage.
3. Ouvrez le diagnostic, choisissez gratuit ou payant et affectez les techniciens autorisés.
4. Finalisez le diagnostic, ajoutez main-d’œuvre et pièces, puis validez le chiffrage.
5. Émettez le devis. Un refus clôt le parcours prévu ; une acceptation crée l’OR selon le circuit métier.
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

## Modèle commandé puis véhicule entré en stock

Créez ou recherchez la référence dans **Stock Véhicules → Modèles sur commande**, saisissez la commande avec quantité et fournisseur, puis contrôlez son statut. Enregistrez chaque réception physique avec sa quantité réelle : une réception partielle laisse un reliquat. Pour chaque unité effectivement reçue, vérifiez son identité et sa fiche de stock VN/VO avant toute vente. Ne confondez pas quantité d’un modèle commandé et VIN d’un véhicule individuel. Le suivi est décrit au § 8.2 et la recette associée est `REC-VEH-002`.

## Prospect, client et prévention des doublons

Recherchez d’abord l’identité dans **CRM**, **Showroom** et **Clients 360°**. Une visite physique peut être liée à un prospect ou client existant ; la conversion d’une visite terminée crée, selon les droits, un prospect et une opportunité. La fiche client identifie l’acheteur et ses transactions. Avant une vente ou une facture, sélectionnez le client exact ou créez-le après le contrôle de doublon ; n’utilisez pas un second dossier pour contourner une identité probable. Contrôlez les références liées dans les trois modules (§ 5–7).

## Diagnostic payant seul ou suivi d’une réparation

La réception ouvre le dossier SAV. Un **diagnostic payant** suit ses conditions, son compte rendu et sa facture propre ; il peut être clôturé sans travaux. Si le client accepte ensuite un devis de réparation, vérifiez la règle de déduction du diagnostic applicable dans le chiffrage et la facture de réparation. Ne créez pas un second encaissement pour la même facture de diagnostic. Contrôlez les deux documents et le solde du client (§ 11.2–11.4 et § 13).

## Pièce indisponible demandée par l’atelier

Depuis l’OR, le SAV émet la demande de pièce ; le Magasin vérifie le stock et prépare la quantité disponible. Le reliquat déclenche un approvisionnement par commande fournisseur ou achat direct admissible (§ 12.6–12.7). Après réception, le Magasin réserve puis remet la quantité à l’atelier ; le SAV confirme réception et consommation effective. Un retour non consommé rétablit le stock selon son circuit. Comparez quantité demandée, livrée, consommée et retournée, puis la facture interne et la facture SAV éventuelles (§ 11.7 et § 12.5).

## Commande fournisseur et achat direct de pièces

La **commande fournisseur** formalise un achat prévu, avec décision, réceptions partielles et reliquat. L’**achat direct** sert au parcours sans commande préalable lorsque la fonctionnalité le permet ; il requiert son financement et sa réception propres. Dans les deux cas, contrôlez la facture fournisseur, son imputation et son règlement distinct. Une réception physique augmente le stock selon le mouvement prévu ; un règlement seul ne prouve pas la réception (§ 12.6–12.8).

## Facture client, encaissement et comptabilité

Émettez la facture depuis son dossier ou un brouillon admissible, puis vérifiez numéro, TVA et montant TTC. Enregistrez chaque règlement réel sur la facture : un paiement partiel réduit le reste sans solder la créance. La destination de paiement alimente la caisse ou le compte configuré. Dans **Trésorerie**, retrouvez le mouvement ; dans **Comptabilité**, contrôlez l’événement et la pièce selon les schémas actifs. Ne déduisez pas de la facture émise que les fonds ont été reçus, ni d’un mouvement financier que l’écriture est comptabilisée (§ 13–15).

## Caisse opérationnelle SAV ou Magasin vers trésorerie centrale

Une facture encaissée dans une caisse opérationnelle accroît le solde de cette caisse. Une dépense ou un règlement fournisseur admissible la réduit. Pour remettre des fonds à la trésorerie centrale, préparez le transfert depuis la caisse ; **l’émission débite la caisse opérationnelle et place les fonds en transit**. La trésorerie destinataire est créditée seulement après **confirmation de réception** par l’acteur habilité. Une annulation admissible traite le transit selon l’historique et les droits ; elle ne doit pas être remplacée par une entrée manuelle indépendante. Exemple fictif : une caisse SAV de 200 000 FCFA émet 80 000 FCFA ; elle affiche 120 000 FCFA disponibles et 80 000 FCFA en transit. Après confirmation, le compte central gagne 80 000 FCFA et le transit est soldé (§ 11.7, § 12 et § 14).

## Écriture, grand livre, balance et clôture

Préparez exercice, période, journal et comptes imputables. Une écriture manuelle équilibrée est enregistrée en brouillon, validée puis comptabilisée selon les droits. Son débit et son crédit apparaissent dans le grand livre et la balance de la même période ; les contrôles précèdent la clôture. Une période clôturée refuse une nouvelle pièce et une réouverture exige un motif tracé. Les flux automatiques requièrent schémas et liaisons ; vérifiez leur statut dans **Intégrations** avant toute correction manuelle (§ 15).

## Relevé bancaire et rapprochements

Configurez un profil adapté ou utilisez le format standard, puis prévisualisez le fichier. Pour un PDF numérisé, examinez attentivement les lignes OCR et corrigez dates, colonnes et montants avant confirmation. Validez le relevé admissible. Rapprochez une ligne avec son mouvement, utilisez un groupe pour plusieurs allocations ou une allocation partielle lorsqu’un montant reste ouvert. Contrôlez les restes et écarts avant toute annulation. Un relevé importé ne crée pas de mouvement de trésorerie (§ 14.4).

## Employé, contrat, agence et rémunération

Créez le dossier employé dans son agence, attribuez le contrat issu d’un modèle actif et activez-le. Le compte ERP, s’il existe, reçoit séparément ses rôles et agences ; l’habilitation technicien est encore un autre réglage. Configurez salaire, primes, absences et cotisations individuelles, puis préparez la période mensuelle. Contrôlez brut, retenues salariales, charges patronales et net avant soumission. L’approbation du budget et le décaissement constituent des étapes distinctes (§ 18 et § 21).

## Documents et habilitations à travers les modules

Un justificatif importé est déposé dans la GED puis rattaché au dossier autorisé. Un document officiel émis est généré et archivé par son module métier ; signatures et cachets autorisés dépendent de la configuration, du rôle, de l’agence et du type. Le destinataire peut consulter ou télécharger seulement avec les permissions GED et métier adéquates. Une archive historique n’est pas réécrite par un changement de logo ou de cachet (§ 17, § 21 et § 22).

# Résolution des erreurs courantes

Commencez par noter le message exact, l’agence active, la référence et le statut de la ressource. Les causes ci-dessous sont des vérifications possibles, pas un diagnostic certain. Une erreur de chargement affichée par l’application ne doit pas être interprétée comme une liste vide.

| Symptôme | Vérifications par l’utilisateur | Suite si le problème persiste |
| --- | --- | --- |
| Connexion ou deuxième facteur refusé | Vérifier e-mail, mot de passe, code TOTP courant et heure de l’appareil ; attendre un nouveau code après expiration. | L’administrateur peut examiner le compte, l’obligation 2FA et une réinitialisation motivée ; un incident de service va au support technique. |
| Session expirée après une saisie | Se reconnecter, rechercher la référence et vérifier si l’opération a déjà été enregistrée avant toute nouvelle saisie. | Contacter le support si la même action échoue à répétition après vérification de l’historique. |
| Menu ou bouton absent | Contrôler agence active, rôle, permission OWN/AGENCY, statut et préconditions du dossier. | L’administrateur vérifie l’affectation du rôle et la permission ; il ne faut pas emprunter le compte d’un collègue. |
| Fiche introuvable | Retirer filtres et dates, rechercher par référence stable, contrôler l’agence et le statut d’archive. | L’administrateur vérifie le périmètre ; le support examine une erreur de recherche affichée, sans créer de doublon. |
| Doublon probable | Comparer identité, téléphone, e-mail, VIN ou référence avec la fiche existante. | Faire décider le responsable métier avant toute création distincte. |
| Stock indisponible | Comparer physique, réservé et disponible, agence, emplacement, réception et reliquat. | Le Magasin traite approvisionnement ou retour ; le support intervient si les mouvements et soldes divergent. |
| Vente ou livraison bloquée | Lire le statut du véhicule, la facture émise, le reste dû, l’autorisation financière et les points obligatoires de la checklist. | Le responsable de vente ou livraison régularise dans le module source ; ne pas saisir un faux règlement. |
| Chiffrage SAV ou OR bloqué | Vérifier diagnostic finalisé, décision client, technicien, barème effectif, disponibilité des pièces et étape courante. | Le gestionnaire SAV ou le Magasin corrige le prérequis ; signaler au support un blocage sans diagnostic affiché. |
| Paiement ou transfert refusé | Vérifier montant restant, devise, compte ou caisse actif, moyen compatible, justificatif et liquidités libres. | Le responsable financier vérifie les associations et décisions ; le support examine une erreur API persistante. |
| Écriture automatique absente | Contrôler d’abord l’événement dans **Intégrations**, le schéma, la liaison et le journal ; chercher la pièce avant toute relance. | Le gestionnaire comptable corrige le paramétrage autorisé ; le support analyse l’échec technique. Ne pas créer de double écriture. |
| Import bancaire ou OCR incorrect | Contrôler format, profil, ordre des dates, compte bancaire, document source, colonnes, montants et anomalies bloquantes de l’aperçu. | Refaire une prévisualisation corrigée ; demander une intervention technique si les composants OCR sont signalés indisponibles. |
| Paie ou prestation absente | Vérifier contrat et statut actifs, salaire ou échéance applicable, agence, cotisations et filtres. **Chargement impossible** est une erreur distincte. | Le gestionnaire RH corrige les prérequis ; le support analyse une erreur de service, sans substituer un état vide. |
| PDF ou document GED absent | Vérifier émission, validation, filtre actif/archivé, catégorie, rattachement, droit GED et droit métier. | Le responsable du document vérifie la génération ; le support examine une archive illisible ou un contrôle d’intégrité échoué. |
| Rapport ou export inattendu | Vérifier dates, agence, devise, droits, définition de l’indicateur et différence entre flux de période et état actuel. | Le responsable métier confronte aux opérations sources ; le support examine un écart reproductible. |

Un administrateur peut modifier une configuration ou une permission seulement dans son périmètre. Les anomalies techniques, archives illisibles ou erreurs API persistantes relèvent du support ; conservez le message exact et la référence sans transmettre mot de passe, code TOTP ou document confidentiel par un canal non autorisé.

# Glossaire et index fonctionnel

| Terme | Sens dans l’ERP LCA |
| --- | --- |
| **Acompte** | Versement partiel avant le règlement complet d’une facture. |
| **Agence active** | Agence choisie dans l’en-tête ; elle détermine le périmètre des listes et permissions effectives. |
| **AGENCY** | Périmètre de permission portant sur les dossiers de l’agence autorisée. |
| **Allocation partielle** | Montant rapproché inférieur au montant encore ouvert d’une ligne bancaire ou d’un mouvement. |
| **Assiette de cotisation** | Montant servant de base au calcul d’un pourcentage, notamment salaire de base ou salaire brut selon la configuration. |
| **Avoir** | Document qui réduit ou neutralise une facture sans effacer l’original. |
| **Balance** | État des soldes et mouvements des comptes comptables sur une période. |
| **Brouillon** | Dossier modifiable avant soumission, émission ou validation selon son circuit. |
| **Caisse opérationnelle** | Caisse d’une activité comme le SAV ou le Magasin, distincte du compte financier central. |
| **Charge patronale** | Part de cotisation supportée par l’employeur, séparée de la retenue salariale. |
| **Créance** | Somme que LCA doit recevoir d’un client ou tiers. |
| **Débit / crédit** | Deux côtés d’une écriture comptable dont les totaux doivent être égaux. |
| **Décaissement** | Sortie de fonds réellement exécutée. |
| **Dette** | Somme que LCA doit payer à un fournisseur ou tiers. |
| **Devis** | Proposition chiffrée ; sa consultation ou décision ne vaut ni facture définitive ni paiement. |
| **Encaissement** | Entrée de fonds réellement reçue. |
| **Engagement** | Montant approuvé ou réservé dans un circuit budgétaire, avant paiement effectif. |
| **GED** | Gestion électronique des documents déposés ou générés, avec rattachement et permissions. |
| **Grand livre** | Détail chronologique des mouvements sur les comptes comptables. |
| **Mouvement de trésorerie** | Trace d’entrée, sortie ou transfert de fonds, distincte d’une écriture comptable. |
| **OCR** | Reconnaissance optique de texte dans un PDF numérisé ou une image ; le résultat doit être contrôlé avant import. |
| **OR** | Ordre de réparation suivant les travaux SAV autorisés. |
| **OWN** | Périmètre de permission limité aux ressources personnelles ou attribuées selon le module. |
| **RBAC** | Gestion des accès par rôles, permissions et périmètres. |
| **Reliquat** | Quantité ou montant restant à recevoir, livrer, rapprocher ou payer selon le dossier. |
| **Réservation** | Affectation de liquidités ou de stock, sans décaissement ou consommation physique immédiats. |
| **Salaire brut** | Salaire de base plus primes applicables avant absences non rémunérées et cotisations salariales. |
| **Salaire net** | Montant après absences non rémunérées et part salariale des cotisations ; les charges patronales sont distinctes. |
| **TOTP** | Code temporaire produit par une application d’authentification. |
| **TVA** | Taxe calculée selon le régime et le taux configurés pour l’opération. |
| **VIN** | Identifiant international unique d’un véhicule. |

**Index rapide.** Connexion et agence : § 2 ; navigation et recherche : § 3–4 ; prospect et showroom : § 5–6 ; client et véhicule : § 7–8 ; vente et livraison : § 9–10 ; SAV et magasin : § 11–12 ; facture et fonds : § 13–14 ; comptabilité et banque : § 14–15 ; rapports et GED : § 16–17 ; RH : § 18 ; notifications et activité : § 19–20 ; habilitations et paramètres : § 21–22 ; circuits complets : **Parcours métier de bout en bout**.

# Conclusion

Une utilisation fiable repose sur quatre contrôles constants : l’agence active, l’identité de la ressource, son statut et l’historique après action. Les opérations financières, comptables, logistiques et de sécurité doivent toujours être validées par une personne habilitée et compétente.
