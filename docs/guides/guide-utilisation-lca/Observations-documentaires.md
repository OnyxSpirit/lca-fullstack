# Observations documentaires

Version 1.0 - 30 novembre 2026

Ce registre consigne les limites observées pendant l'analyse documentaire. Il
ne contient aucune correction fonctionnelle et n'autorise aucune modification
de données métier.

## OBS DOC 001 Route historique Atelier

La route `/workshop` redirige vers `/service`. Le composant historique de
planning atelier reste présent dans les sources pour compatibilité, mais il ne
doit pas être présenté comme un menu autonome. Le guide documentera le
planning à l'intérieur du module SAV.

## OBS DOC 002 Visibilité dépendante des habilitations

Le menu affiché varie selon les permissions dynamiques de l'utilisateur. Une
absence de menu ne prouve donc pas une panne. Le guide indiquera les familles
de permissions utiles et rappellera que seuls les périmètres OWN et AGENCY
sont autorisés.

## OBS DOC 003 Couverture de qualification SAV Magasin 03

Les intégrations automatisées finales MySQL HTTP et PDF ont réussi. La matrice
de 240 scénarios et les 20 parcours Chromium exigés par la mission précédente
restent toutefois inachevés. Les fonctions concernées seront décrites d'après
les sources et les tests réellement réussis, sans affirmer que cette recette
manuelle exhaustive est clôturée.

## OBS DOC 004 Captures d'écran

Les captures ne seront intégrées que lorsqu'elles proviennent de l'interface
locale avec des données fictives. Toute procédure dépourvue de capture restera
documentée à partir des libellés et validations vérifiés dans les sources, avec
une mention explicite dans la matrice d'illustrations.

## OBS DOC 005 Compétence professionnelle

Le logiciel permet de saisir et de consulter des opérations comptables, mais
le guide ne remplace ni la politique financière de LCA ni la validation d'un
comptable compétent. Cette distinction sera rappelée pour les écritures
manuelles, rapprochements, ajustements, clôtures et états financiers.

## OBS DOC 006 Ressources préservées

Aucun fichier applicatif, workflow, permission, migration ou schéma de données
n'est modifié par cette mission. Les travaux sont limités au dossier
`docs/guides/guide-utilisation-lca/`.
