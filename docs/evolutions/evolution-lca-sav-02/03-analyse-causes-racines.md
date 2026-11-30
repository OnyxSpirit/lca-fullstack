# Analyse des causes racines

Lot : EVOLUTION-LCA-SAV-02  
Date : 29 novembre 2026

## Résultat

- Précédence logique incorrecte dans deux gardes RBAC JSX.
- Invalidations de cache manquantes après préparation et événements Socket.IO diagnostics.
- Fixture conditionnelle non unique lors d’un rejeu MySQL.

## Preuves principales

- `preuves/matrice-integrations-conditionnelles.md`
- `preuves/inventaire-conditionnel-final.json`
- `preuves/qualification-finale-r5/frontend-tests-node22-r12.log`
- `preuves/qualification-finale-r5/frontend-lint-node22-r14.log`
- `preuves/qualification-finale-r5/backend-tests-node22-r13.log`
- `preuves/chromium-parcours-finaux/`
- `preuves/chromium-temps-reel/trois-sessions-r6-continuation-v2/`

## Protection de l’environnement

Qualification exécutée sur des ressources isolées. Aucun commit, push, déploiement, nettoyage Docker ou réinitialisation d’une base persistante.
