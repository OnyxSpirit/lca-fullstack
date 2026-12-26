# Guide de recette fonctionnelle et visuelle ultérieure

**Complément GOAL-01 :** prévoir deux profils comptables fictifs, sans statut système : l'un avec `AGENCY` pour chaque agence active, l'autre privé du droit sur une agence. Vérifier que les clôtures communes, le résultat, le report et les états préparatoires sont accessibles au premier et refusés au second. Générer un comparatif N/N-1, une note chiffrée sourcée et un flux composite ; vérifier les trois exports. Une écriture de trésorerie ambiguë doit apparaître comme telle, puis être régularisée sur des rubriques, montants et justificatifs dont la somme concorde avec le mouvement réel. Une note obligatoire manquante doit empêcher sa validation ; le droit `accounting.statement.manage` permet de valider un jeu de notes complet sans rendre le document légal. La migration 194 étant qualifiée sur fixtures, constater un écart d'inventaire sur une immobilisation et vérifier son historique sans modification automatique du registre comptable.

Aucune étape ci-dessous n'a été réalisée manuellement par Codex. Work et le responsable du projet pourront l'exécuter après validation des paramètres professionnels, sur une base de recette isolée et sauvegardée.

| Parcours | Profil et préconditions | Actions | Résultat attendu |
|---|---|---|---|
| Grand livre et balance | Comptable d'agence ; deux agences et écritures sur le même compte | Ouvrir Comptabilité → Grand livre, filtrer agence, journal, devise et dates ; exporter CSV/XLSX/PDF ; rapprocher la balance | Soldes cohérents, solde d'ouverture explicite, aucun montant d'autre agence |
| Contrôles de période | Comptable habilité sur toutes les agences ; deux périodes | Préparer la période, créer une anomalie fictive tardive, tenter la fermeture, corriger et relancer | Première fermeture refusée, nouvelle préparation traçable, fermeture seulement sans blocage |
| Résultat et année | Responsable comptable habilité sur toutes les agences ; comptes et journal validés | Poster la détermination du résultat, préparer et fermer périodes puis exercice | Écriture équilibrée, comptes de gestion soldés, doublon refusé, année fermée |
| Report N/N+1 | Comptable habilité sur toutes les agences ; exercice suivant et journal d'ouverture actifs | Préparer et poster le report ; consulter auxiliaires, grand livre et balance N+1 | Débits = crédits, tiers conservés, résultat patrimonial conservé, charges/produits non reportés |
| États préparatoires | Comptable habilité sur toutes les agences ; modèle et mappings validés | Générer bilan et résultat préparatoires, ouvrir CSV/XLSX/PDF | Tous comptes couverts une fois, chiffres reconciliés ; caractère préparatoire visible |
| Paramétrage des modèles | Responsable habilité avec `accounting.statement.manage` ; référentiel et correspondances LCA approuvés | Créer un brouillon, saisir les rubriques, côtés et renvois aux notes, valider la configuration | Aucun préfixe recouvrant ; modèle utilisé conservé ; les exports gardent leurs renvois aux notes |
| Flux et notes préparatoires | Comptable habilité ; droits de validation des notes distincts | Régulariser un flux ambigu avec justificatif, consulter le comparatif, compléter puis valider les notes | Sommes de flux réconciliées, pièce visible, rubrique obligatoire manquante refusée, état toujours préparatoire |
| Patrimoine RH | Agent RH habilité ; deux biens et deux employés | Créer deux fiches, affecter chaque unité, consulter détenteur/code, effectuer retour et réaffectation | Capacité jamais dépassée ; historique intact ; agence respectée |
| Budgets et paie | Gestionnaire RH et comptable selon habilitations | Créer budget, réserver, constater charge/dette, payer, libérer reliquat | Budget, dette, charge et trésorerie distincts, aucun doublon |
| Intégrations métier | Profils VN/VO, SAV, Magasin, Trésorerie et comptable | Produire ventes, avoirs, pièces, prestations, encaissements, décaissements et rapprochement | Une écriture par événement éligible, équilibre et pièces justificatives conservés |

Contrôler les libellés français, l'encodage, les nombres et formules Excel, les PDF réels, les signatures/cachets et la GED. Les états réglementaires définitifs, les sorties patrimoniales et la campagne exhaustive doivent être terminés avant de déclarer cette recette globale réussie.

### Point à contrôler après paramétrage professionnel

Sur le compte de résultat préparatoire configuré avec les codes SYSCOHADA validés, contrôler les renvois aux notes et les valeurs N/N-1 dans les exports CSV, Excel et PDF avant d'envisager leur usage réglementaire. La preuve technique automatisée du 24 décembre 2026 couvre ces trois formats sur données fictives ; aucune recette manuelle n'a été effectuée par Codex.

### Tableau des flux après paramétrage approuvé

Contrôler les catégories exploitation, investissement et financement de chaque rubrique, leurs totaux dans le panneau de consultation et les sorties préparatoires, la variation et le solde de clôture avec les comptes de trésorerie, et les références des ventilations composites. La qualification technique automatisée du 24 décembre 2026 a couvert ces mécanismes sur données fictives ; aucune recette manuelle n'a été faite par Codex.

### Prévisualisation et impression après validation du modèle

Vérifier, lors de la recette métier ultérieure, que « Prévisualiser et imprimer » affiche le PDF de l'état attendu et que l'impression conserve la pagination, les montants FCFA, les notes et les comparatifs. Codex a qualifié le branchement par compilation et build, sans recette manuelle visuelle ou physique.

### Règles du tableau de flux, après paramétrage LCA

Vérifier sur les données propres à LCA les sources et signes de FA à FQ, les sous-totaux ZA à ZH, la correction des ventes à crédit par la variation des créances, la neutralisation des transferts internes, N/N-1 et la concordance ZG/ZH avec la trésorerie. Le test automatique fictif du 24 décembre 2026 démontre ces mécanismes et la modification des correspondances sans changement de code ; aucune recette manuelle n'a été réalisée par Codex.

### Notes annexes après paramétrage LCA

Lors de la recette ultérieure, vérifier les informations documentées de la note 2, la pertinence des notes sans objet, les cinq grilles des notes 16B et 16B bis, la note 16C et les trois exports. Le PDF technique porte « Notes annexes préparatoires » ; sa génération et la relecture automatique de CSV, Excel et PDF ont déjà été qualifiées sur données fictives. Vérifier avec le professionnel la discordance 3F/8A du modèle publié avant d'attribuer une grille réglementaire à la note 3F. Aucune recette manuelle n'a été effectuée par Codex.
