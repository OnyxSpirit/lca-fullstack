# Matrice des preuves de qualification

| Domaine | Preuve disponible | Résultat observé | Couverture ouverte |
| --- | --- | --- | --- |
| Remises | [Calcul et TVA](preuves/remises-tests-final.tap), [SAV](preuves/http-remises-sav-final.log), [Magasin](preuves/http-remises-magasin.log) | Neuf tests ciblés réussis. Remises de ligne et globale observées au devis et à la facture. Garde sur facture émise et rejeu OR vérifiés | Recette Chromium des entrées et ventilation comptable détaillée |
| GED et Checklist | [Migration fraîche](preuves/migration143-neuve.log), [copie historique](preuves/migration143-historique-representatif.log), [empreintes](preuves/migration143-historique-empreintes.log), [rejeu](preuves/migration143-rejeu.log), [collision et reprise](preuves/migration143-injection.log) | Niveau 143. Empreintes identiques sur 52 documents et 43 lignes d’instances. Collision bloquée et reprise DML réussie | Permissions fonctionnelles complémentaires et écrans Chromium |
| Contrats et réglages | [HTTP](preuves/http-contrats.log), [Chromium](preuves/chromium/execution.log) | Code stable, conflits, pagination, filtres et refus hors concession. Libellés et sélecteurs observés | Variantes restantes de création |
| Pro forma | [Échec reproduit](preuves/chromium/cor14-avant.log), [concurrence](preuves/chromium/cor14-concurrence.log) | Même véhicule préexistant reconnu. Un double clic produit un POST. Clé partagée, brouillon unique, PDF 200 | Chaîne jusqu’à facturation et livraison |
| PDF véhicule | [Fiche](preuves/fiche-vehicule-formats-reels.pdf), [illustration](preuves/fiche-vehicule-illustration.pdf), [inventaire](preuves/inventaire-vehicules-restructure.pdf) | WebP, JPEG et PNG, légendes et pagination relus | Cas complémentaires selon les filtres |
| CRM et Showroom | [Essai](preuves/http-essais-lies.log), [PDF prospect](preuves/http-notes-crm.log), [vente](preuves/http-vente-directe.log) | Retour immédiat, indicateurs convergents, contrôle OWN, vente directe sans devis et rejeu | Actualisation Chromium multi-session et cycle de vente complet |
| Transport | [WSS](preuves/wss-mysql-reprise.tap) | HTTPS/WSS sur proxy, test dédié MySQL réussi | Recette de propagation inter-agences |

## Scénarios individualisés

| ID | Exigence et objectif | Préconditions et données | Action | Attendu | Obtenu | Type | Verdict et preuve |
| --- | --- | --- | --- | --- | --- | --- | --- |
| G04-001 | COR-01 · Appliquer la remise avant TVA | Ligne taxable et remise commerciale | Recalculer la ligne | Base TVA réduite | Assertion de calcul satisfaite | Unitaire | Réussi · [TAX-04](preuves/remises-tests-final.tap#L21) |
| G04-002 | COR-01 · Exclure le cumul des modes | Une remise exprimée en montant et en pourcentage | Soumettre les deux modes | Validation en erreur | Refus vérifié | Unitaire | Réussi · [TAP](preuves/remises-tests-final.tap#L45) |
| G04-003 | COR-01 · Ventiler une remise globale | Lignes déjà remisées et taux de TVA distincts | Appliquer le rabais global | Ventilation après rabais de ligne, avant TVA | Égalité des bases et des taxes vérifiée | Unitaire | Réussi · [TAP](preuves/remises-tests-final.tap#L51) |
| G04-004 | COR-01 · Conserver les totaux du devis SAV | Deux lignes remisées et diagnostic de 25 000 FCFA | Accepter le devis et relire les lignes SQL | Lignes remisées et total cohérent | HTTP 201, TTC 304 800 FCFA | HTTP/MySQL | Réussi · [Trace SAV](preuves/http-remises-sav-final.log#L14) |
| G04-005 | COR-01 · Séparer remise OR et diagnostic | OR accepté, remise additionnelle 27 900 FCFA | Émettre la facture puis relire ses lignes | Déduction du diagnostic individualisée | TTC 271 320 FCFA, ligne diagnostic 25 000 FCFA | HTTP/MySQL | Réussi · [Trace SAV](preuves/http-remises-sav-final.log#L13) |
| G04-006 | COR-01 · Protéger une facture émise | Facture SAV définitive | Tenter une modification de remise | Conflit, devis source intègre | HTTP 409, devis source intègre | HTTP/MySQL | Réussi · [Trace SAV](preuves/http-remises-sav-final.log#L13) |
| G04-007 | COR-01 · Reporter les remises Magasin en facture | Deux lignes, remise 71 000 FCFA, TVA 18,9 % | Enregistrer le devis puis facturer la vente | TTC et remises concordants | TTC 331 731 FCFA aux deux étapes, remise 71 000 FCFA en facture | HTTP/MySQL | Réussi · [Trace Magasin](preuves/http-remises-magasin.log#L7) |
| G04-008 | COR-09 · Empêcher les doublons de type | Deux requêtes concurrentes sur le même code | Créer le type simultanément | Une création et un conflit | HTTP 201 et 409 | HTTP/MySQL/concurrence | Réussi · [Trace contrats](preuves/http-contrats.log#L2) |
| G04-009 | COR-09 · Stabiliser le code au renommage | Type existant avec code stable | Renommer puis tenter de changer son code | Renommage accepté, changement refusé | HTTP 200 puis 409, code d’origine conservé | HTTP/MySQL | Réussi · [Trace contrats](preuves/http-contrats.log#L2) |
| G04-010 | COR-10 · Paginer côté serveur | Douze contrats de recette | Demander les deux pages et un filtre sans résultat | Dix puis deux lignes, filtre vide | 10, 2 et 0 lignes | HTTP/MySQL | Réussi · [Trace contrats](preuves/http-contrats.log#L1) |
| G04-011 | COR-10 · Protéger le référentiel inter-concessions | Session authentifiée dans une autre concession | Consulter le référentiel protégé | Refus de lecture | HTTP 403 | HTTP/MySQL | Réussi · [Trace contrats](preuves/http-contrats.log#L1) |
| G04-012 | COR-14 · Créer une pro forma pour un véhicule existant sans version | Véhicule 34, agence 8, version absente, session TOTP | Soumettre puis rouvrir le brouillon et son PDF | Une pro forma lisible avec le véhicule sélectionné | HTTP 201, brouillon rouvert, PDF HTTP 200, véhicule 34 confirmé | Chromium/HTTP/PDF | Réussi · [Trace pro forma](preuves/chromium/cor14-concurrence.log#L6) |
| G04-013 | COR-14 · Éviter les brouillons doublons | Formulaire valide et deux appels avec clé commune | Double-cliquer puis rejouer deux créations concurrentes | Un POST navigateur et un identifiant commun au rejeu | Un POST et même pro forma pour les deux réponses 201 | Chromium/HTTP/concurrence | Réussi · [Trace pro forma](preuves/chromium/cor14-concurrence.log#L8) |
| G04-014 | COR-17 · Unifier la détection entre CRM et Showroom | Essai actif puis terminé | Interroger les deux suivis et tenter un doublon | États concordants et doublon refusé | Actif puis inactif dans les deux, HTTP 409 pour le doublon | HTTP/MySQL | Réussi · [Trace essais](preuves/http-essais-lies.log#L7) |
| G04-015 | COR-18 · Clore en avance et conserver les informations | Essai prévu pour 30 min, véhicule et conseiller affectés | Clore l’essai et relire essai et véhicule | Retour immédiat, kilométrage et observations persistés | HTTP 200, une seconde écoulée, véhicule disponible à 102 km, observations conservées | HTTP/MySQL | Réussi · [Trace essais](preuves/http-essais-lies.log#L8) |
| G04-016 | COR-23 · Empêcher l’accès au PDF d’un autre propriétaire | Acteur sous habilitation OWN | Demander le document d’un autre propriétaire | Document inaccessible | HTTP 404 | HTTP/MySQL | Réussi · [Trace PDF prospect](preuves/http-notes-crm.log#L1) |
| G04-017 | COR-24 · Vendre depuis une opportunité sans devis | Opportunité ouverte avec véhicule disponible | Créer puis rejouer la vente directe | Une vente sans devis, opportunité gagnée et véhicule réservé | HTTP 201 au rejeu, même vente, devis nul, véhicule réservé | HTTP/MySQL | Réussi · [Trace vente](preuves/http-vente-directe.log#L1) |
| G04-018 | COR-02 à 05 · Installer le référentiel sur une base neuve | Base MySQL 8.4 vide | Appeler le bootstrap normal | Installation au niveau 143 | Niveau 143 atteint | MySQL/migration | Réussi · [Journal](preuves/migration143-neuve.log) |
| G04-019 | COR-02 à 05 · Préserver les données historiques | Copie de recette avec 52 documents et 43 lignes d’instances | Migrer puis relire les empreintes | Égalité des empreintes des données historiques | Égalité observée sur les trois séries | MySQL/migration | Réussi · [Migration historique](preuves/migration143-historique-representatif.log) · [Empreintes](preuves/migration143-historique-empreintes.log) |
| G04-020 | COR-02 à 05 · Rejouer le bootstrap | Copie déjà au niveau 143 | Lancer de nouveau le runner | Niveau 143 stable | Niveau 143 conservé | MySQL/migration | Réussi · [Journal](preuves/migration143-rejeu.log) |
| G04-021 | COR-15 · Rendre les formats de photographie utilisés | Véhicule 39 avec WebP, JPEG et PNG | Générer et relire la fiche | Images visibles dans le PDF A4 | Fiche générée et images relues | HTTP/PDF | Réussi · [Trace](preuves/pdf-vehicules.log) · [Fiche](preuves/fiche-vehicule-formats-reels.pdf) |
| G04-022 | COR-15 · Identifier une illustration de repli | Véhicule sans photographie individuelle avec illustration catalogue | Générer la fiche | Illustration légendée | Libellé et illustration relus | HTTP/PDF | Réussi · [Fiche](preuves/fiche-vehicule-illustration.pdf) |
| G04-023 | COR-16 · Contrôler la portée des états | Inventaire avec véhicules vendus | Exporter la vue vendue | HTTP 200 et total filtré | PDF reçu et total 32 | HTTP/PDF | Réussi · [Trace](preuves/http-inventaire.log) |
| G04-024 | COR-16 · Protéger l’export du stock | Acteur OWN et acteur demandant une agence extérieure | Demander l’inventaire PDF | Refus pour les deux demandes | HTTP 403 dans les deux cas | HTTP/RBAC | Réussi · [Trace](preuves/pdf-vehicules.log) |
| G04-025 | COR-19 à 23 · Reprendre une note historique | Prospect avec note historique et demande de véhicule électrique | Exporter la fiche | Note historique et demande relisibles | Textes retrouvés dans le PDF | HTTP/PDF | Réussi · [PDF](preuves/notes-prospect-historique.pdf) · [Trace](preuves/http-notes-crm.log) |
| G04-026 | COR-19 à 23 · Afficher les modifications de note | Même prospect, note révisée par un acteur habilité | Enregistrer puis exporter | Note révisée affichée | Nouvelle note relue | HTTP/PDF | Réussi · [PDF](preuves/notes-prospect-modifie.pdf) · [Trace](preuves/http-notes-crm.log) |
| G04-027 | COR-19 à 23 · Respecter l’effacement volontaire | Même prospect, note vidée explicitement | Enregistrer puis exporter | PDF sans reprise de l’ancienne note | Ancien texte absent, demande véhicule conservée | HTTP/PDF | Réussi · [PDF](preuves/notes-prospect-efface.pdf) · [Trace](preuves/http-notes-crm.log) |
| G04-028 | COR-06 · Préserver les coordonnées de l’interlocuteur | Fournisseur fictif avec contact et téléphone | Créer puis mettre à jour le fournisseur | Coordonnées historiques conservées | HTTP 201 puis 200, nom et téléphone relus | HTTP/MySQL | Réussi · [Trace fournisseur](preuves/http-mysql.log#L1) |
| G04-029 | COR-07 à 08 · Préserver la saisie lors du changement de type | Formulaire avec nom déjà saisi | Changer le type et le filtre de liste | Nom conservé et sélecteurs indépendants | Saisie conservée, aucun couplage des sélecteurs | Chromium | Réussi · [Trace](preuves/chromium/execution.log) |
| G04-030 | COR-11 · Clarifier le motif | Dialogue de statut ouvert | Lire le libellé du champ | Libellé « Motif » | Libellé visible avant validation | Chromium | Réussi · [Capture](preuves/chromium/vehicule-dialogue-motif.png) |
| G04-031 | COR-12 · Refléter la validité du formulaire | Prospects, formulaire vierge | Compléter les données obligatoires | Bouton désactivé puis actif | Transition observée | Chromium | Réussi · [Capture](preuves/chromium/prospect-bouton-actif.png) |
| G04-032 | COR-13 · Bloquer un brouillon incomplet | Dialogue pro forma vierge | Observer l’action de soumission | Bouton désactivé | Désactivation initiale observée | Chromium | Réussi · [Capture](preuves/chromium/proforma-vide.png) |
| G04-033 | COR-19 à 23 · Distinguer zéro et valeur absente | Prospect avec budget et probabilité à zéro | Générer puis relire le PDF | Zéros affichés avec leurs unités | Budget et probabilité à zéro présents | HTTP/PDF | Réussi · [Valeurs de test](preuves/http-mysql.log#L3) · [PDF](preuves/fiche-prospect-zero.pdf) |
| G04-034 | COR-02 à 05 · Bloquer une collision de code personnalisé | Copie MySQL 8.4 au niveau 142, catégorie personnalisée avec le code cible | Lancer le runner normal | Unicité protégée, version et identifiants stables | Collision refusée, 142 préservée | MySQL/migration | Réussi · [Trace](preuves/migration143-injection.log) |
| G04-035 | COR-02 à 05 · Reprendre après une interruption sur DML | Copie 142, interruption injectée après l’instruction de l’étape 2 | Lancer, contrôler le journal, reprendre puis rejouer | Transaction 2 annulée, reprise à cette étape, identifiants stables | Étape 1 préservée, étape 2 rejouée, cinq étapes appliquées au niveau 143 | MySQL/migration | Réussi · [Trace](preuves/migration143-injection.log) |

## Cas unitaires de calcul des remises

Les 27 cas ci-dessous appellent les fonctions de calcul utilisées par le backend sous Node.js 22. Les montants sont en FCFA. Le code de sortie du lot est 0. [Données et assertions](preuves/qualification-calculs-remises.cjs) · [Journal TAP des cas G04-036 à G04-062](preuves/calculs-remises-individualises.tap)

| ID | Exigence et objectif | Préconditions et données | Action | Résultat attendu | Obtenu | Type et verdict |
| --- | --- | --- | --- | --- | --- | --- |
| G04-036 | COR-01 · Rendre le rabais facultatif | Base 750, champs absents | Calculer la remise | 0 | 0 | Unitaire · Réussi |
| G04-037 | COR-01 · Accepter la saisie décimale | Base 750, montant texte « 11.25 » | Calculer la remise | 11,25 | 11,25 | Unitaire · Réussi |
| G04-038 | COR-01 · Arrondir un taux décimal | Base 333,99, taux 12,5 % | Calculer la remise | 41,75 | 41,75 | Unitaire · Réussi |
| G04-039 | COR-01 · Autoriser la remise fixe maximale | Base 750, remise 750 | Calculer la remise | 750 | 750 | Unitaire · Réussi |
| G04-040 | COR-01 · Traiter une ligne gratuite | Base 0, taux 40 % | Calculer la remise | 0 | 0 | Unitaire · Réussi |
| G04-041 | COR-01 · Rejeter une base négative | Base −1 | Calculer la remise | Validation 400 | 400, base invalide | Unitaire · Réussi |
| G04-042 | COR-01 · Rejeter une base infinie | Base infinie, taux 5 % | Calculer la remise | Validation 400 | 400, base invalide | Unitaire · Réussi |
| G04-043 | COR-01 · Rejeter un taux négatif | Base 750, taux −2 % | Calculer la remise | Validation 400 | 400, pourcentage invalide | Unitaire · Réussi |
| G04-044 | COR-01 · Rejeter un taux non numérique | Base 750, taux texte | Calculer la remise | Validation 400 | 400, pourcentage invalide | Unitaire · Réussi |
| G04-045 | COR-01 · Rejeter un montant non numérique | Base 750, montant texte | Calculer la remise | Validation 400 | 400, montant invalide | Unitaire · Réussi |
| G04-046 | COR-01 · Empêcher un net sous zéro | Base 0, remise 0,01 | Calculer la remise | Validation 400 | 400, remise supérieure à la base | Unitaire · Réussi |
| G04-047 | COR-01 · Préserver l’exclusivité du mode avec zéro | Base 750, montant 0 et taux 5 % | Calculer la remise | Validation 400 | 400, un seul mode accepté | Unitaire · Réussi |
| G04-048 | COR-01 · Traiter un document sans ligne | Tableau vide, taux 5 % | Ventiler la remise globale | Tableau vide | Tableau vide | Unitaire · Réussi |
| G04-049 | COR-01 · Traiter un document gratuit | Deux lignes à zéro, taux 50 % | Ventiler la remise globale | Deux parts nulles | 0 et 0 | Unitaire · Réussi |
| G04-050 | COR-01 · Préserver la ligne gratuite | Bases 100, 0 et 300, remise 40 | Ventiler la remise globale | 10, 0 et 30 | 10, 0 et 30 | Unitaire · Réussi |
| G04-051 | COR-01 · Appliquer un rabais global intégral | Bases nettes 30,01, 0 et 50,06, taux 100 % | Ventiler la remise globale | Parts égales aux bases | 30,01, 0 et 50,06 | Unitaire · Réussi |
| G04-052 | COR-01 · Régler le cas d’une seule ligne facturée | Bases 0 et 72,12, remise 2,25 | Ventiler la remise globale | 0 et 2,25 | 0 et 2,25 | Unitaire · Réussi |
| G04-053 | COR-01 · Répartir deux centimes sur trois lignes égales | Trois bases de 0,01, remise 0,02 | Ventiler la remise globale | 0,01, 0 et 0,01 | 0,01, 0 et 0,01 | Unitaire · Réussi |
| G04-054 | COR-01 · Départager deux lignes égales | Deux bases de 5, remise 0,01 | Ventiler la remise globale | 0,01 et 0 dans l’ordre des lignes | 0,01 et 0 | Unitaire · Réussi |
| G04-055 | COR-01 · Donner le centime à la ligne majoritaire | Bases 0,01 et 500, remise 0,01 | Ventiler la remise globale | 0 et 0,01 | 0 et 0,01 | Unitaire · Réussi |
| G04-056 | COR-01 · Arrondir une remise sous un demi-centime | Base 0,01, taux 10 % | Ventiler la remise globale | 0 | 0 | Unitaire · Réussi |
| G04-057 | COR-01 · Conserver la somme avec des bases à trois décimales | Bases 1,004 et 1,005, remise 0,01 | Ventiler la remise globale | 0,01 et 0, somme 0,01 | 0,01 et 0 | Unitaire · Réussi |
| G04-058 | COR-01 · Appliquer la remise hors TVA sur une ligne exonérée | 2 × 500, remise 75, régime exonéré | Calculer HT, taxe et TTC | 925, 0 et 925 | 925, 0 et 925 | Unitaire · Réussi |
| G04-059 | COR-01 · Calculer la remise en saisie TTC | Prix TTC 120, rabais 12, taxe 20 % | Calculer HT, taxe et TTC | 90, 18 et 108 | 90, 18 et 108 | Unitaire · Réussi |
| G04-060 | COR-01 · Appliquer une TVA non entière après remise | 3 × 49,95, remise 0,03, taxe 18,9 % | Calculer HT, taxe et TTC | 149,82, 28,32 et 178,14 | 149,82, 28,32 et 178,14 | Unitaire · Réussi |
| G04-061 | COR-01 · Annuler la taxe après une remise intégrale | 2 × 25, remise 50, taxe 18,9 % | Calculer HT, taxe et TTC | 0, 0 et 0 | 0, 0 et 0 | Unitaire · Réussi |
| G04-062 | COR-01 · Réconcilier un document aux deux régimes | Base taxable 1 000 à 20 %, base exonérée 3 000, remise 400 | Ventiler puis agréger | Brut 4 000, remise 400, TVA 180, TTC 3 780 | Totaux égaux aux attendus | Unitaire · Réussi |

## Rejeux Chromium complémentaires

| ID | Exigence et objectif | Préconditions et données | Action | Attendu | Obtenu | Type et verdict |
| --- | --- | --- | --- | --- | --- | --- |
| G04-063 | COR-01 · Combiner les deux modes dans le devis Magasin | Quatre pièces à 25 000 FCFA, stock nul, compte fictif TOTP | Saisir 10 % sur la ligne et 5 000 FCFA sur le devis, émettre et ouvrir le PDF | Remise de 15 000 FCFA et net HT de 85 000 FCFA | Totaux relus en MySQL, PDF HTTP 200 | Chromium/HTTPS/MySQL/PDF · Réussi · [Journal](preuves/chromium-g04-chr04-rejeu/execution.log) |
| G04-064 | COR-01 · Émettre un devis SAV remisé en pourcentage | Quatre pièces à 25 000 FCFA, TVA 18 %, compte fictif TOTP | Saisir 10 % puis émettre avec TVA | Remise 10 000 FCFA, net HT 90 000 FCFA et TTC 106 200 FCFA | Émission HTTP 200, montants vérifiés en base | Chromium/HTTPS/MySQL · Réussi · [Journal](preuves/chromium-g04-chr01/execution.log) |
| G04-065 | COR-01 · Émettre un devis SAV remisé en montant | Même quantité et prix unitaire dans un nouveau devis, TVA 18 % | Saisir 12 345 FCFA puis émettre avec TVA | Net HT 87 655 FCFA et TTC 103 432,90 FCFA | Émission HTTP 200, montants vérifiés en base | Chromium/HTTPS/MySQL · Réussi · [Journal](preuves/chromium-g04-chr02/execution.log) |
| G04-066 | COR-01 · Appliquer les remises à une vente directe Magasin | Quatre unités disponibles, vente de deux pièces à 25 000 FCFA | Saisir 2 000 FCFA sur la ligne et 5 % sur le net, réserver et facturer | 4 400 FCFA de remise et deux unités réservées | TTC 54 218,40 FCFA, facture émise, stock physique 4 et réservé 2 | Chromium/HTTPS/MySQL · Réussi · [Journal](preuves/chromium-g04-chr05/execution.log) |
| G04-067 | COR-02 à 03 · Retrouver les codes GED francisés | Base au niveau 143, paramètres documentaires | Rechercher une catégorie et son type par code | `CLIENTS_IDENTITE` et `PIECE_D_IDENTITE` visibles | Deux codes affichés dans le référentiel | Chromium/HTTPS · Réussi · [Journal](preuves/chromium-g04-referentiels-final/execution.log) |
| G04-068 | COR-04 à 05 · Retrouver les codes Checklist francisés | Base au niveau 143, paramètres de checklist | Rechercher une catégorie et son type par code | `PREPARATION_DU_VEHICULE` et `NETTOYAGE_INTERIEUR` visibles | Deux codes affichés dans le référentiel | Chromium/HTTPS · Réussi · [Journal](preuves/chromium-g04-referentiels-final/execution.log) |
| G04-069 | COR-06 · Créer et modifier un fournisseur | Acteur habilité, nom distinct et numéro de test | Créer le fournisseur puis modifier son téléphone depuis sa fiche | Fiche réutilisée, code généré, numéro modifié | Identifiant, code et nouveau numéro relus en base | Chromium/HTTPS/MySQL · Réussi · [Journal](preuves/chromium-g04-referentiels-final/execution.log) |
| G04-070 | COR-15 · Ouvrir une fiche photographiée depuis le Stock | Véhicule disponible de 2024 avec une image WebP synthétique | Cliquer sur Fiche A4 et relire le rendu | Identité correcte, photo principale et titre de section sur la même page | Identité vérifiée, photo et titre ensemble en page 3 | Chromium/HTTPS/PDF · Réussi · [Fiche](preuves/chromium-g04-pdf-mise-en-page/G04-CHR-14-fiche.pdf) |
| G04-071 | COR-16 · Exporter deux statuts photographiés dans un même inventaire | Deux véhicules d’une même marque de recette, disponible et réceptionné, une image chacun | Rechercher la marque et ouvrir l’inventaire PDF | Deux résultats, statuts français, deux photos | Une page avec les deux résultats et deux images intégrées | Chromium/HTTPS/PDF · Réussi · [Inventaire](preuves/chromium-g04-pdf-mise-en-page/G04-CHR-15-inventaire.pdf) |
| G04-072 | COR-19 à 23 · Imprimer la fiche prospect depuis sa ligne CRM | Prospect fictif avec demande électrique, budget 25 millions FCFA, probabilité 75 % et notes | Ouvrir le prospect puis cliquer sur Imprimer la fiche | PDF présentant les quatre données métier | Les quatre données relues sur le PDF rendu | Chromium/HTTPS/PDF · Réussi · [Fiche](preuves/chromium-g04-pdf-prospect-final/G04-CHR-17-prospect.pdf) |
| G04-073 | COR-24 · Créer une vente directe depuis le CRM | Commercial fictif, habilitation OWN, opportunité avec client et véhicule disponible | Ouvrir le prospect, suivre l’assistant, enregistrer et consulter Ventes | Vente visible, liée à l’opportunité, avec véhicule réservé et référence de devis nulle | Vente retrouvée dans Ventes, opportunité gagnée et véhicule réservé confirmés en base | Chromium/HTTPS/MySQL · Réussi · [Journal](preuves/chromium-g04-vente-commercial/execution.log) |
| G04-074 | COR-01 · Facturer l’OR après remise sur le réel consommé | OR préparé et quatre pièces reçues par l’atelier, total 100 000 FCFA | Consommer, enregistrer la remise autorisée de 5 000 FCFA, rapprocher puis valider le contrôle qualité | Facture émise après remise, TVA de 17 100 FCFA | Facture émise à 112 100 FCFA, TVA et remise vérifiées en base | Chromium/HTTPS/MySQL · Réussi · [Journal](preuves/chromium-g04-or-facture/execution.log) |
| G04-075 | COR-24 · Affecter une vente directe à un commercial habilité | Administrateur habilité, commercial métier actif dans l’agence, opportunité sans devis | Sélectionner le commercial dans l’assistant et confirmer la vente | Commercial éligible proposé, vente enregistrée sans devis | Sélection possible, vente et réservation confirmées, référence devis nulle | Chromium/HTTPS/MySQL · Réussi · [Journal](preuves/chromium-g04-vente-affectation/execution.log) |
| G04-076 | COR-01 · Refuser une remise de ligne supérieure à 100 % | Brouillon Magasin, quatre unités à 25 000 FCFA | Saisir 101 % et tenter d’ajouter la ligne | Message de validation, aucune ligne ajoutée | Message visible et zéro ligne après le clic | Chromium/HTTPS · Réussi · [Journal](preuves/chromium-g04-remise-borne/execution.log) |
| G04-077 | COR-17 à 18 · Synchroniser le départ et le retour entre deux sessions | Conseiller habilité, véhicule à 100 km, un prospect et deux visites pour le même client | Ouvrir le modal CRM, lancer un essai depuis Showroom puis le terminer à 102 km | Détection inter-session, véhicule exclu du doublon, retour visible sans rechargement | Indicateurs synchronisés par WSS, retour anticipé après 2 secondes et véhicule disponible en base | Chromium/WSS/MySQL · Réussi · [Journal](preuves/chromium-g04-essai-wss-final/execution.log) |
| G04-078 | COR-24 · Exclure le commercial inactif de l’assistant | Deux commerciaux de même agence dont un désactivé, gestionnaire habilité | Lire la liste des candidats | Seul le commercial actif apparaît | HTTP 200 et un seul identifiant local actif | HTTP/MySQL · Réussi · [Journal](preuves/http-commerciaux-affectables.log#L1) |
| G04-079 | COR-24 · Cloisonner les candidats par agence active | Deux agences avec un commercial actif chacune, gestionnaire de l’agence A | Lire la liste avec le paramètre de l’agence B | Liste de l’agence A, aucune donnée candidat de B | HTTP 200, même résultat que la lecture locale | HTTP/MySQL · Réussi · [Journal](preuves/http-commerciaux-affectables.log#L2) |
| G04-080 | COR-24 · Refuser la liste d’affectation au scope OWN | Acteur avec `sales.assign` en OWN | Lire la liste des candidats | Refus d’affectation à autrui | HTTP 403 | HTTP/RBAC · Réussi · [Journal](preuves/http-commerciaux-affectables.log#L3) |
| G04-081 | COR-24 · Refuser la liste si l’affectation est absente | Commercial habilité à créer ses ventes | Lire la liste des candidats | La création de vente ne donne pas l’accès à la liste d’affectation | HTTP 403 | HTTP/RBAC · Réussi · [Journal](preuves/http-commerciaux-affectables.log#L4) |

## Pagination et recherche des types de contrat

Les requêtes sont exécutées sur MySQL 8.4 avec une concession et un compte fictifs. Le journal donne la requête et la réponse de chaque cas. [Journal HTTP](preuves/http-contrats-pagination-etendue.log)

| ID | Objectif COR-10 | Préconditions et données | Action | Attendu | Obtenu | Type et verdict |
| --- | --- | --- | --- | --- | --- | --- |
| G04-082 | Rechercher par code technique | CDD six mois, code `CDD_SIX_MOIS` | Chercher le code complet | Un type correspondant | HTTP 200, seul le code exact | HTTP/MySQL · Réussi |
| G04-083 | Rechercher uniquement les types inactifs | Treize types nommés Paginer, dernier désactivé | Rechercher avec le filtre inactif | Seul le dernier type est retourné | HTTP 200, un type et statut inactif | HTTP/MySQL · Réussi |
| G04-084 | Combiner recherche et nature de durée | Les treize résultats Paginer sont déterminés | Demander les types indéterminés | Aucun résultat | HTTP 200, total 0 | HTTP/MySQL · Réussi |
| G04-085 | Ramener une page hors plage | Douze types actifs, blocs de dix | Demander la page 99 | Dernière page, deux éléments | HTTP 200, page 2 sur 2, deux éléments | HTTP/MySQL · Réussi |
| G04-086 | Appliquer un décalage de vingt | Catalogue distinct de 62 types | Demander la page 2 de taille 20 | Vingt lignes à partir de `VOLUME_20`, quatre pages | HTTP 200 et décalage vérifié | HTTP/MySQL · Réussi |
| G04-087 | Restituer le reste sur des pages de cinquante | Le même catalogue de 62 types | Demander la page 2 de taille 50 | Douze lignes à partir de `VOLUME_50`, deux pages | HTTP 200 et décalage vérifié | HTTP/MySQL · Réussi |
| G04-088 | Retrouver la totalité en taille 100 | Le même catalogue de 62 types | Demander la page 1 de taille 100 | 62 lignes dont la dernière `VOLUME_61` | HTTP 200, toutes les lignes en une page | HTTP/MySQL · Réussi |
| G04-089 | Refuser la page zéro | Acteur autorisé à lire le catalogue | Demander la page 0 | Pagination invalide | HTTP 400 | HTTP/MySQL · Réussi |
| G04-090 | Refuser une page non entière | Acteur autorisé à lire le catalogue | Demander la page 1,5 | Pagination invalide | HTTP 400 | HTTP/MySQL · Réussi |

## Bornes et validation des types de contrat

Un acteur habilité a exécuté ces requêtes via HTTP sur MySQL 8.4. Le nombre d’entrées de la concession de recette est resté identique après les huit créations refusées. Les deux durées valides ont été relues en base. [Journal HTTP](preuves/http-contrats-bornes.log)

| ID | Exigence | Données et action | Attendu | Obtenu | Type et verdict |
| --- | --- | --- | --- | --- | --- |
| G04-091 | COR-09 | Créer avec un intitulé contenant seulement des espaces | Nom exigé | HTTP 400, nom obligatoire | HTTP/MySQL · Réussi |
| G04-092 | COR-09 | Créer avec un intitulé de 121 caractères | Rejeter la longueur excessive | HTTP 400, nom trop long | HTTP/MySQL · Réussi |
| G04-093 | COR-09 | Créer avec une nature de durée inconnue | Rejeter la nature | HTTP 400, nature invalide | HTTP/MySQL · Réussi |
| G04-094 | COR-09 | Créer un type déterminé avec durée omise | Durée requise | HTTP 400, durée invalide | HTTP/MySQL · Réussi |
| G04-095 | COR-09 | Créer un type déterminé de zéro mois | Rejeter la durée nulle | HTTP 400, durée invalide | HTTP/MySQL · Réussi |
| G04-096 | COR-09 | Créer un type déterminé de 1,5 mois | Exiger un nombre entier | HTTP 400, durée invalide | HTTP/MySQL · Réussi |
| G04-097 | COR-09 | Créer un type déterminé de 601 mois | Rejeter la durée au-delà de la borne | HTTP 400, durée invalide | HTTP/MySQL · Réussi |
| G04-098 | COR-09 | Créer avec une description de 501 caractères | Rejeter la description | HTTP 400, description trop longue | HTTP/MySQL · Réussi |
| G04-099 | COR-09 | Créer un type déterminé d’un mois | Accepter la borne basse | HTTP 201, durée stockée de 1 | HTTP/MySQL · Réussi |
| G04-100 | COR-09 | Créer un type déterminé de 600 mois | Accepter la borne haute | HTTP 201, durée stockée de 600 | HTTP/MySQL · Réussi |
| G04-101 | COR-10 | Rechercher avec un filtre de nature inconnu | Rejeter le filtre | HTTP 400, nature invalide | HTTP/MySQL · Réussi |

## Fournisseurs sur MySQL 8.4

Chaque scénario utilise un administrateur habilité et des données fictives de recette.

| ID | Exigence | Données et action | Attendu | Obtenu | Type et verdict |
| --- | --- | --- | --- | --- | --- |
| G04-102 | COR-06 · Créer sans contact | Créer un fournisseur avec un téléphone et sans propriété contact puis relire la ligne par son identifiant | Contact nul, téléphone et code conservés | HTTP 201 et trois valeurs confirmées en base | HTTP/MySQL · Réussi · [Trace](preuves/http-fournisseurs.log#L2) |
| G04-103 | COR-06 · Rechercher un contact historique | Rechercher par l’ancien nom du contact après mise à jour du téléphone | Retrouver le fournisseur historique | HTTP 200, un résultat portant le même identifiant et le même contact | HTTP/MySQL · Réussi · [Trace](preuves/http-fournisseurs.log#L3) |
| G04-104 | COR-06 · Conserver le lien de la commande | Insérer une commande de recette rattachée au fournisseur puis modifier son téléphone depuis l’API et relire la jointure | Identifiant fournisseur, code et statut de commande identiques | Commande toujours liée au fournisseur d’origine et au statut brouillon | HTTP/MySQL · Réussi · [Trace](preuves/http-fournisseurs.log#L4) |


## Emplacements et statut véhicule

Un utilisateur fictif habilité se connecte avec le second facteur. Chromium exécute les actions et MySQL 8.4 confirme les écritures sur l’instance isolée.

| ID | Exigence | Données et action | Attendu | Obtenu | Type et verdict |
| --- | --- | --- | --- | --- | --- |
| G04-105 | COR-07 | Sélectionner PARC dans le formulaire | Ex. : Parc principal | Exemple exact affiché | Chromium/MySQL · Réussi · [Trace](preuves/chromium-emplacements/final.log#L9) |
| G04-106 | COR-07 | Sélectionner SHOWROOM dans le formulaire | Ex. : Showroom principal | Exemple exact affiché | Chromium/MySQL · Réussi · [Trace](preuves/chromium-emplacements/final.log#L11) |
| G04-107 | COR-07 | Sélectionner GARAGE dans le formulaire | Ex. : Garage mécanique | Exemple exact affiché | Chromium/MySQL · Réussi · [Trace](preuves/chromium-emplacements/final.log#L13) |
| G04-108 | COR-07/08 | Créer un emplacement PARC avec un nom inédit | Type sélectionné et agence active en base | PARC dans l’agence 4 | Chromium/MySQL · Réussi · [Trace](preuves/chromium-emplacements/final.log#L10) |
| G04-109 | COR-07/08 | Créer un emplacement SHOWROOM avec un nom inédit | Type sélectionné et agence active en base | SHOWROOM dans l’agence 4 | Chromium/MySQL · Réussi · [Trace](preuves/chromium-emplacements/final.log#L12) |
| G04-110 | COR-07/08 | Créer un emplacement GARAGE avec un nom inédit | Type sélectionné et agence active en base | GARAGE dans l’agence 4 | Chromium/MySQL · Réussi · [Trace](preuves/chromium-emplacements/final.log#L14) |
| G04-111 | COR-08 | Filtrer sur PARC avec trois témoins et le formulaire sur Garage | Seul le témoin correspondant apparaît parmi les trois et le formulaire reste sur Garage | Témoin correspondant visible, autres absents, formulaire sur Garage | Chromium/MySQL · Réussi · [Trace](preuves/chromium-emplacements/final.log#L15) |
| G04-112 | COR-08 | Filtrer sur SHOWROOM avec trois témoins et le formulaire sur Garage | Seul le témoin correspondant apparaît parmi les trois et le formulaire reste sur Garage | Témoin correspondant visible, autres absents, formulaire sur Garage | Chromium/MySQL · Réussi · [Trace](preuves/chromium-emplacements/final.log#L16) |
| G04-113 | COR-08 | Filtrer sur GARAGE avec trois témoins et le formulaire sur Garage | Seul le témoin correspondant apparaît parmi les trois et le formulaire reste sur Garage | Témoin correspondant visible, autres absents, formulaire sur Garage | Chromium/MySQL · Réussi · [Trace](preuves/chromium-emplacements/final.log#L17) |
| G04-114 | COR-11 | Confirmer sans motif sur un véhicule réceptionné | Bloquer le changement | Champ requis, statut réceptionné, aucun historique | Chromium/MySQL · Réussi · [Trace](preuves/chromium-emplacements/final.log#L20) |
| G04-115 | COR-11 | Saisir un motif puis annuler | Fermer sans appliquer la transition | Statut réceptionné et aucun historique | Chromium/MySQL · Réussi · [Trace](preuves/chromium-emplacements/final.log#L21) |
| G04-116 | COR-11 | Confirmer la préparation avec un motif | Appliquer la transition | Statut préparation et une entrée en base | Chromium/MySQL · Réussi · [Trace](preuves/chromium-emplacements/final.log#L22) |
| G04-117 | COR-11 | Ouvrir la traçabilité après confirmation | Afficher et conserver le motif et son auteur | Motif visible, transition et auteur relus en base | Chromium/MySQL · Réussi · [Trace](preuves/chromium-emplacements/final.log#L23) |

## Création des prospects

Un acteur fictif disposant des droits de création CRM se connecte avec le second facteur. Chromium vérifie le formulaire et MySQL 8.4 confirme les écritures sur l’instance isolée.

| ID | Exigence et objectif | Données et action | Attendu | Obtenu | Type et verdict |
| --- | --- | --- | --- | --- | --- |
| G04-118 | COR-12 · Exiger le nom | Saisir le prénom et une adresse valide, laisser le nom vide | Bouton désactivé | Bouton désactivé | Chromium · Réussi · [Trace](preuves/chromium-prospects/validation.log#L7) |
| G04-119 | COR-12 · Valider l’adresse | Saisir les deux noms puis remplacer l’adresse par une valeur sans arobase | Bouton désactivé | Bouton désactivé | Chromium · Réussi · [Trace](preuves/chromium-prospects/validation.log#L8) |
| G04-120 | COR-12 · Empêcher un envoi double | Rétablir l’adresse valide puis double-cliquer. Retenir le premier POST pendant l’observation | Bouton désactivé pendant l’envoi, une seule tentative | Une requête interceptée, aucune ligne créée à ce stade | Chromium/MySQL · Réussi · [Trace](preuves/chromium-prospects/validation.log#L10) |
| G04-121 | COR-12 · Reprendre après une coupure | Couper la première requête retenue depuis Chromium | Message d’échec, bouton réactivé et saisie conservée | Alerte visible, trois valeurs préservées, aucune écriture en base | Chromium/MySQL · Réussi · [Trace](preuves/chromium-prospects/validation.log#L11) |
| G04-122 | COR-12 · Enregistrer une fois après reprise | Soumettre le formulaire préservé puis recharger le CRM | Une fiche dans la bonne agence, visible après rechargement | HTTP 201, un seul prospect avec les données attendues | Chromium/HTTP/MySQL · Réussi · [Trace](preuves/chromium-prospects/validation.log#L18) |

La matrice individualise 122 scénarios. Les groupes Remises, Fournisseurs, Emplacements, Contrats, Statut des véhicules et Création des prospects atteignent leur minimum respectif.

## Validations de création pro forma

Un acteur habilité utilise un client et des véhicules fictifs sur MySQL 8.4 isolé. Les cas de refus relisent la clé de la requête dans MySQL. Les quatre créations relisent les totaux et les lignes.

| ID | Exigence | Données et action | Attendu | Obtenu | Type et verdict |
| --- | --- | --- | --- | --- | --- |
| G04-123 | COR-13/14 | Omettre le client, le prospect et le devis source | Refus et aucune pro forma persistée | HTTP 400, Un client, un prospect ou un devis source est requis, zéro brouillon | HTTP/MySQL · Réussi · [Trace](preuves/http-proforma-recette.log#L1) |
| G04-124 | COR-13/14 | Créer sans ligne | Refus et aucune pro forma persistée | HTTP 400, La pro forma doit contenir entre 1 et 20 lignes, zéro brouillon | HTTP/MySQL · Réussi · [Trace](preuves/http-proforma-recette.log#L2) |
| G04-125 | COR-13/14 | Dépasser la limite avec 21 lignes | Refus et aucune pro forma persistée | HTTP 400, La pro forma doit contenir entre 1 et 20 lignes, zéro brouillon | HTTP/MySQL · Réussi · [Trace](preuves/http-proforma-recette.log#L3) |
| G04-126 | COR-13/14 | Omettre véhicule et modèle sur une ligne | Refus et aucune pro forma persistée | HTTP 400, Chaque ligne doit référencer un véhicule ou un modèle commercial, zéro brouillon | HTTP/MySQL · Réussi · [Trace](preuves/http-proforma-recette.log#L4) |
| G04-127 | COR-13/14 | Renseigner véhicule et modèle sur la même ligne | Refus et aucune pro forma persistée | HTTP 400, Chaque ligne doit référencer un véhicule ou un modèle commercial, zéro brouillon | HTTP/MySQL · Réussi · [Trace](preuves/http-proforma-recette.log#L5) |
| G04-128 | COR-13/14 | Référencer un client inexistant | Refus et aucune pro forma persistée | HTTP 404, Client introuvable, zéro brouillon | HTTP/MySQL · Réussi · [Trace](preuves/http-proforma-recette.log#L6) |
| G04-129 | COR-13/14 | Référencer un véhicule inexistant | Refus et aucune pro forma persistée | HTTP 404, Véhicule introuvable, zéro brouillon | HTTP/MySQL · Réussi · [Trace](preuves/http-proforma-recette.log#L7) |
| G04-130 | COR-13/14 | Utiliser un véhicule fictif d’une autre agence | Refus et aucune pro forma persistée | HTTP 403, Véhicule hors périmètre, zéro brouillon | HTTP/MySQL · Réussi · [Trace](preuves/http-proforma-recette.log#L8) |
| G04-131 | COR-13/14 | Utiliser un véhicule Atelier de l’agence active | Refus et aucune pro forma persistée | HTTP 409, Ce véhicule Atelier ne peut pas figurer sur une pro forma, zéro brouillon | HTTP/MySQL · Réussi · [Trace](preuves/http-proforma-recette.log#L9) |
| G04-132 | COR-13/14 | Saisir une quantité nulle | Refus et aucune pro forma persistée | HTTP 400, Quantité invalide, zéro brouillon | HTTP/MySQL · Réussi · [Trace](preuves/http-proforma-recette.log#L10) |
| G04-133 | COR-13/14 | Saisir un prix unitaire négatif | Refus et aucune pro forma persistée | HTTP 400, Prix unitaire invalide, zéro brouillon | HTTP/MySQL · Réussi · [Trace](preuves/http-proforma-recette.log#L11) |
| G04-134 | COR-13/14 | Appliquer une remise supérieure au prix | Refus et aucune pro forma persistée | HTTP 400, La remise dépasse le montant de la ligne, zéro brouillon | HTTP/MySQL · Réussi · [Trace](preuves/http-proforma-recette.log#L12) |
| G04-135 | COR-13/14 | Ajouter une seconde ligne invalide après une première valide | Refus et aucune pro forma persistée | HTTP 400, Quantité invalide, zéro brouillon | HTTP/MySQL · Réussi · [Trace](preuves/http-proforma-recette.log#L13) |
| G04-136 | COR-13/14 | Omettre la quantité et le prix pour un véhicule tarifé | Brouillon et montants conformes au taux enregistré | HTTP 201, 1 ligne(s), TVA 2362500, total 14862500 | HTTP/MySQL · Réussi · [Trace](preuves/http-proforma-recette.log#L14) |
| G04-137 | COR-13/14 | Appliquer 250 000 de remise sur 12 500 000 HT | Brouillon et montants conformes au taux enregistré | HTTP 201, 1 ligne(s), TVA 2315250, total 14565250 | HTTP/MySQL · Réussi · [Trace](preuves/http-proforma-recette.log#L15) |
| G04-138 | COR-13/14 | Créer un brouillon de 20 lignes | Brouillon et montants conformes au taux enregistré | HTTP 201, 20 ligne(s), TVA 47250000, total 297250000 | HTTP/MySQL · Réussi · [Trace](preuves/http-proforma-recette.log#L16) |
| G04-139 | COR-13/14 | Appliquer une remise égale au prix | Brouillon et montants conformes au taux enregistré | HTTP 201, 1 ligne(s), TVA 0, total 0 | HTTP/MySQL · Réussi · [Trace](preuves/http-proforma-recette.log#L17) |

La matrice individualise 139 scénarios. Le groupe Factures proforma atteint son minimum de 20 avec les trois scénarios déjà qualifiés.

## Relecture documentaire des PDF véhicules

Les fichiers proviennent du rejeu HTTP sur les données fictives de MySQL 8.4. Après génération, les pages ont été rendues et les assertions rejouées avec Poppler.

| ID | Exigence | Données et action | Attendu et obtenu | Type et verdict |
| --- | --- | --- | --- | --- |
| G04-140 | COR-15 | Lire les dimensions de la fiche | La fiche individuelle est au format A4 | HTTP/MySQL/PDF · Réussi · [Trace](preuves/pdf-vehicules-final/lecture.log#L1) |
| G04-141 | COR-15 | Relire la fiche du véhicule identifié | VIN et référence de stock du véhicule relus | HTTP/MySQL/PDF · Réussi · [Trace](preuves/pdf-vehicules-final/lecture.log#L2) |
| G04-142 | COR-15 | Relire les caractéristiques du véhicule de 2024 | Année et motorisation enregistrées reproduites | HTTP/MySQL/PDF · Réussi · [Trace](preuves/pdf-vehicules-final/lecture.log#L3) |
| G04-143 | COR-15 | Ouvrir la fiche du véhicule en commande | Statut commande restitué en français | HTTP/MySQL/PDF · Réussi · [Trace](preuves/pdf-vehicules-final/lecture.log#L4) |
| G04-144 | COR-15 | Ouvrir la fiche du véhicule sans média | Fiche sans média avec indication explicite et zéro image | HTTP/MySQL/PDF · Réussi · [Trace](preuves/pdf-vehicules-final/lecture.log#L5) |
| G04-145 | COR-15 | Mesurer les trois images intégrées à la fiche | Dimensions paysage, portrait et paysage conservées | HTTP/MySQL/PDF · Réussi · [Trace](preuves/pdf-vehicules-final/lecture.log#L6) |
| G04-146 | COR-15 | Relire les pieds de page de la fiche à trois photos | Pieds et numéros de page continus sur la fiche | HTTP/MySQL/PDF · Réussi · [Trace](preuves/pdf-vehicules-final/lecture.log#L7) |
| G04-147 | COR-16 | Lire les dimensions de l’inventaire | Inventaire au format A4 | HTTP/MySQL/PDF · Réussi · [Trace](preuves/pdf-vehicules-final/lecture.log#L8) |
| G04-148 | COR-16 | Exporter avec une recherche sans résultat | Export vide sur une page avec un message explicite | HTTP/MySQL/PDF · Réussi · [Trace](preuves/pdf-vehicules-final/lecture.log#L9) |
| G04-149 | COR-16 | Relire toutes les références du jeu de douze véhicules | Douze références distinctes, sans perte ni doublon | HTTP/MySQL/PDF · Réussi · [Trace](preuves/pdf-vehicules-final/lecture.log#L10) |
| G04-150 | COR-16 | Mesurer la répartition des cartes | Trois pages contenant quatre cartes chacune | HTTP/MySQL/PDF · Réussi · [Trace](preuves/pdf-vehicules-final/lecture.log#L11) |
| G04-151 | COR-16 | Comparer le compteur et les pieds des trois pages | Numéros de page et compteur global cohérents | HTTP/MySQL/PDF · Réussi · [Trace](preuves/pdf-vehicules-final/lecture.log#L12) |
| G04-152 | COR-16 | Examiner les cartes hors illustration et photo | Dix cartes sans photographie et dix indications visibles | HTTP/MySQL/PDF · Réussi · [Trace](preuves/pdf-vehicules-final/lecture.log#L13) |
| G04-153 | COR-16 | Comparer les deux supports visuels de l’inventaire | Légendes et images différentes pour catalogue et véhicule individuel | HTTP/MySQL/PDF · Réussi · [Trace](preuves/pdf-vehicules-final/lecture.log#L14) |
| G04-154 | COR-16 | Relire les statuts du jeu mixte | Trois états du stock présentés en français dans le même inventaire | HTTP/MySQL/PDF · Réussi · [Trace](preuves/pdf-vehicules-final/lecture.log#L15) |
| G04-155 | COR-16 | Relire la carte du véhicule électrique photographié | Identifiant et données techniques du véhicule disponibles dans sa carte | HTTP/MySQL/PDF · Réussi · [Trace](preuves/pdf-vehicules-final/lecture.log#L16) |

| G04-156 | COR-16 | Exporter les véhicules en présence physique parmi douze témoins | Un seul véhicule entré en stock, confirmé par sa référence | HTTP/MySQL/PDF · Réussi · [Trace](preuves/pdf-vehicules-filtres/lecture.log#L17) |
| G04-157 | COR-16 | Filtrer les véhicules non réceptionnés par numéro de commande | Une carte « En commande » et son illustration de modèle | HTTP/MySQL/PDF · Réussi · [Trace](preuves/pdf-vehicules-filtres/lecture.log#L18) |
| G04-158 | COR-16 | Combiner type Showroom, affectation et statut disponible | Une carte affectée au Showroom avec sa photographie | HTTP/MySQL/PDF · Réussi · [Trace](preuves/pdf-vehicules-filtres/lecture.log#L19) |

La matrice individualise 158 scénarios. La fiche individuelle A4 atteint 10 sur 10 et l’inventaire 15 sur 15.

## Cycle des essais routiers

Un conseiller habilité et un véhicule fictif dans une agence isolée exécutent chaque opération via HTTP. Les états et horodatages sont relus sous MySQL 8.4.

| ID | Exigence | Données et action | Attendu et obtenu | Type et verdict |
| --- | --- | --- | --- | --- |
| G04-159 | COR-17 | Créer avec une date illisible | Refus de la date, aucune écriture | HTTP/MySQL · Réussi · [Trace](preuves/http-essais-cycle.log#L1) |
| G04-160 | COR-17 | Créer un essai une heure dans le passé | Refus de la date passée, aucune écriture | HTTP/MySQL · Réussi · [Trace](preuves/http-essais-cycle.log#L2) |
| G04-161 | COR-17 | Planifier avec une durée nulle | Refus de la durée, aucune écriture | HTTP/MySQL · Réussi · [Trace](preuves/http-essais-cycle.log#L3) |
| G04-162 | COR-17 | Planifier avec une durée de 1 441 minutes | Refus au-delà de la limite, aucune écriture | HTTP/MySQL · Réussi · [Trace](preuves/http-essais-cycle.log#L4) |
| G04-163 | COR-17 | Déclarer un kilométrage de départ de −1 | Refus du kilométrage, aucune écriture | HTTP/MySQL · Réussi · [Trace](preuves/http-essais-cycle.log#L5) |
| G04-164 | COR-17 | Relire une visite après départ sur véhicule sans version | Détail HTTP 200 avec le même identifiant d’essai | HTTP/MySQL · Réussi · [Trace](preuves/http-essais-cycle.log#L6) |
| G04-165 | COR-18 | Déclarer 99 km au retour après un départ à 100 km | Refus et maintien de l’essai en cours | HTTP/MySQL · Réussi · [Trace](preuves/http-essais-cycle.log#L7) |
| G04-166 | COR-18 | Confirmer une seconde fois le retour | Conflit HTTP 409 et kilométrage conservé à 102 km | HTTP/MySQL · Réussi · [Trace](preuves/http-essais-cycle.log#L15) |
| G04-167 | COR-18 | Planifier pour le lendemain avec le kilométrage actualisé | Essai planifié pour 30 minutes, sans départ | HTTP/MySQL · Réussi · [Trace](preuves/http-essais-cycle.log#L17) |
| G04-168 | COR-18 | Décaler le rendez-vous d’une heure et passer à 45 minutes | Nouvel horaire et durée enregistrés | HTTP/MySQL · Réussi · [Trace](preuves/http-essais-cycle.log#L18) |
| G04-169 | COR-18 | Annuler l’essai planifié avec un motif | Essai annulé sans départ, motif conservé | HTTP/MySQL · Réussi · [Trace](preuves/http-essais-cycle.log#L19) |
| G04-170 | COR-18 | Tenter de démarrer l’essai annulé | Conflit HTTP 409 et état annulé conservé | HTTP/MySQL · Réussi · [Trace](preuves/http-essais-cycle.log#L20) |

La matrice individualise 170 scénarios. Les essais routiers atteignent leur minimum de 15.

## Chaîne commerciale et encaissements

Opportunité, client, véhicule sans version catalogue et caisse fictifs dans une même agence. Exécution HTTP avec relecture MySQL 8.4.

| ID | Exigence | Données et action | Attendu et obtenu | Type et verdict |
| --- | --- | --- | --- | --- |
| G04-171 | COR-24 | Créer une pro forma depuis l’opportunité sans devis | Brouillon lié à l’opportunité et au client, devis source absent | HTTP/MySQL · Réussi · [Trace](preuves/http-vente-chaine.log#L1) |
| G04-172 | COR-24 | Émettre la pro forma et lire son document archivé | État émis et PDF HTTP 200 | HTTP/MySQL · Réussi · [Trace](preuves/http-vente-chaine.log#L8) |
| G04-173 | COR-24 | Confirmer la vente sans devis | Vente confirmée, véhicule vendu, devis absent | HTTP/MySQL · Réussi · [Trace](preuves/http-vente-chaine.log#L16) |
| G04-174 | COR-24 | Créer la facture véhicule à partir de la vente | Brouillon et solde initial de 11 890 000, égal au total de la vente | HTTP/MySQL · Réussi · [Trace](preuves/http-vente-chaine.log#L17) |
| G04-175 | COR-24 | Émettre la facture | Facture numérotée et créance ouverte au même montant | HTTP/MySQL · Réussi · [Trace](preuves/http-vente-chaine.log#L24) |
| G04-176 | COR-24 | Encaisser 1 000 000 | Facture partiellement réglée et soldes de vente et de facture à 10 890 000 | HTTP/MySQL · Réussi · [Trace](preuves/http-vente-chaine.log#L31) |
| G04-177 | COR-24 | Encaisser le reliquat puis rejouer le règlement | Facture soldée et même identifiant de paiement au rejeu | HTTP/MySQL · Réussi · [Trace](preuves/http-vente-chaine.log#L38) |
| G04-178 | COR-24 | Préparer la vente soldée puis planifier la livraison du véhicule sans version catalogue | Livraison planifiée et liée à la bonne vente et au bon véhicule | HTTP/MySQL · Réussi · [Trace](preuves/http-vente-chaine.log#L39) |

| G04-179 | COR-04/05 et COR-24 | Passer le contrôle qualité avec un point obligatoire ouvert | HTTP 409, libellé français et point toujours ouvert | HTTP/MySQL · Réussi · [Trace](preuves/http-vente-remise.log#L40) |
| G04-180 | COR-24 | Terminer la checklist, confirmer le client et le kilométrage puis télécharger le PV final | Vente, véhicule et livraison au statut livré, 12 km, PDF archivé avec identité et checklist | HTTP/MySQL/PDF · Réussi · [Trace](preuves/http-vente-remise.log#L41) · [PV](preuves/pv-remise-vente-directe.pdf) |

La matrice individualise 180 scénarios. Le total est atteint. Les minima par domaine et les autres réserves restent à vérifier.

## Relecture de la fiche prospect

Les PDF ont été téléchargés via l’ERP sur MySQL avec des prospects fictifs. Le document complet et le document partiel ont été rendus pour examen visuel, puis relus avec Poppler.

| ID | Exigence | Données et action | Attendu et obtenu | Type et verdict |
| --- | --- | --- | --- | --- |
| G04-181 | COR-19 à COR-23 | Relire la fiche avec budget, probabilité et notes absents | Champs non renseignés et message français pour les notes | PDF · Réussi · [Trace](preuves/pdf-prospect-lecture.log#L1) |
| G04-182 | COR-23 | Relire les cent lignes accentuées de la fiche complète | Toutes les lignes sont présentes, dans l’ordre et sans doublon | PDF · Réussi · [Trace](preuves/pdf-prospect-lecture.log#L2) |
| G04-183 | COR-19 à COR-23 | Vérifier la référence et la numérotation sur les quatre pages | Même titre et même prospect, numérotation de 1 à 4 | PDF · Réussi · [Trace](preuves/pdf-prospect-lecture.log#L3) |
| G04-184 | COR-23 | Mesurer la position des lignes et du pied de page | Aucun chevauchement des notes et du pied | PDF · Réussi · [Trace](preuves/pdf-prospect-lecture.log#L4) |

La matrice individualise 184 scénarios. La fiche PDF prospect atteint le minimum de 10. La francisation GED et Checklist reste à compléter pour atteindre son minimum de 20.

## Référentiels GED et Checklist

Deux acteurs fictifs utilisent la configuration de l’agence de recette. Les créations sont relues dans MySQL 8.4 et les refus sont suivis d’une vérification d’absence d’écriture.

| ID | Exigence | Données et action | Attendu et obtenu | Type et verdict |
| --- | --- | --- | --- | --- |
| G04-185 | COR-02/03 | Lire les référentiels GED de la migration 143 | Facture client liée à la catégorie Ventes | HTTP/MySQL · Réussi · [Trace](preuves/http-referentiels.log#L1) |
| G04-186 | COR-04/05 | Lire la checklist initiale et son rattachement | Nettoyage intérieur lié à Préparation du véhicule | HTTP/MySQL · Réussi · [Trace](preuves/http-referentiels.log#L2) |
| G04-187 | COR-02 | Créer une catégorie GED avec un libellé accentué | HTTP 201 et code français normalisé | HTTP/MySQL · Réussi · [Trace](preuves/http-referentiels.log#L3) |
| G04-188 | COR-02 | Créer une autre catégorie dont le libellé produit le même code | HTTP 201 et suffixe unique _2 | HTTP/MySQL · Réussi · [Trace](preuves/http-referentiels.log#L4) |
| G04-189 | COR-03 | Créer un type GED accentué dans la catégorie créée | HTTP 201, code français et catégorie exacte | HTTP/MySQL · Réussi · [Trace](preuves/http-referentiels.log#L5) |
| G04-190 | COR-03 | Créer un type GED au code de base identique | HTTP 201, suffixe _2 et même catégorie | HTTP/MySQL · Réussi · [Trace](preuves/http-referentiels.log#L6) |
| G04-191 | COR-04 | Créer une catégorie de checklist accentuée | HTTP 201, libellé et code français relus | HTTP/MySQL · Réussi · [Trace](preuves/http-referentiels.log#L7) |
| G04-192 | COR-04 | Créer une autre catégorie au code normalisé identique | HTTP 201 et suffixe unique _2 | HTTP/MySQL · Réussi · [Trace](preuves/http-referentiels.log#L8) |
| G04-193 | COR-05 | Créer un point de checklist accentué | HTTP 201, code français et rattachement à la catégorie | HTTP/MySQL · Réussi · [Trace](preuves/http-referentiels.log#L9) |
| G04-194 | COR-05 | Créer un point au code normalisé identique | HTTP 201, suffixe _2 et rattachement conservé | HTTP/MySQL · Réussi · [Trace](preuves/http-referentiels.log#L10) |
| G04-195 | COR-02 | Tenter une création GED avec la seule permission de lecture | HTTP 403 et aucune catégorie créée | HTTP/MySQL · Réussi · [Trace](preuves/http-referentiels.log#L11) |
| G04-196 | COR-04 | Tenter une création Checklist avec la seule permission de lecture | HTTP 403 et aucune catégorie créée | HTTP/MySQL · Réussi · [Trace](preuves/http-referentiels.log#L12) |

| G04-197 | COR-13/14 | Réessayer la création après indisponibilité temporaire | Formulaire conservé et une seule pro forma persistée au rejeu | HTTP 503 puis 201, données et clé identiques, brouillon retrouvé après rechargement | Chromium/HTTPS/MySQL · Réussi · [Trace](preuves/chromium-proforma-reprise-confirme.log#L7) |

La matrice individualise 197 scénarios. La francisation GED et Checklist atteint son minimum de 20.

## Décompte des minima par domaine

Chaque identifiant est compté une fois. G04-082 à G04-090 relèvent de COR-10. G04-179 est compté dans GED et Checklist pour le contrôle obligatoire.

| Domaine | Qualifiés | Minimum |
| --- | ---: | ---: |
| Remises SAV et Magasin | 40 | 40 |
| GED et Checklist | 20 | 20 |
| Fournisseurs | 5 | 5 |
| Parc, Showroom et Garage | 10 | 10 |
| Contrats | 24 | 15 |
| Statut des véhicules | 5 | 5 |
| Création des prospects | 6 | 5 |
| Factures pro forma | 21 | 20 |
| Fiche véhicule A4 | 10 | 10 |
| Inventaire PDF | 15 | 15 |
| Essais routiers | 15 | 15 |
| Fiche PDF prospect | 10 | 10 |
| CRM vers Ventes | 16 | 10 |
| **Total** | **197** | **180** |
