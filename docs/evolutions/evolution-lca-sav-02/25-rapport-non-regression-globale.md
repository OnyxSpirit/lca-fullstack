# Rapport non-régression globale

Lot : EVOLUTION-LCA-SAV-02  
Date : 29 novembre 2026

## Résultat

- Frontend Node 22 : 1 111/1 111, zéro test ignoré.
- Backend standard Node 22 avec outils PDF : 2 298 réussites, zéro échec ; 109 activations conditionnelles exclues de ce décompte puis qualifiées séparément 109/109.
- Lint TypeScript frontend/backend et builds de production frontend r6/backend officiel réussis.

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
