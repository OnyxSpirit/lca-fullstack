# Preuves de reprise du 30 novembre 2026

- Le point de départ Git et le runtime sont dans `etat-initial.txt` et `runtime.txt`.
- Les suites standard après corrections se trouvent dans `frontend-final-ordre-dialogues.tap` et `backend-post-corrections.tap`. Les fichiers `codes-correction.txt` et `codes-sortie-post-corrections.txt` conservent les statuts de commande.
- L’inventaire AST et le rapprochement des cas conditionnels figurent dans `inventaire-conditionnel.json` et `rapprochement-conditionnel.tsv`. Les archives final3 et provisionnement restent à leur emplacement initial.
- Les journaux `mysql-*.log` couvrent le niveau 142, le démarrage officiel du bootstrap, la montée avec interruption simulée et les postconditions sur deux bases fictives. Le préfixe contrôlé par les reproductions interdit leur utilisation sur les bases métier.
- Les journaux `diagnostics-http.log`, `magasin-http.log`, `finance-avant.log`, `finance-apres.log` et `comptabilite-etats-http.log` contiennent les actions reproductibles et les observations métier.
- Les éléments PDF/GED incluent les extraits et empreintes de trois pièces historiques, ainsi qu’une nouvelle facture de diagnostic fictif générée par le rejeu HTTP/MySQL.
- La section `chromium/` contient les captures et états JSON générés. CHR-01, CHR-03 et CHR-04 ont été exécutés en HTTP local. Le test à trois sessions a utilisé WebSocket local. Les captures excluent les secrets 2FA et les codes de récupération.
- Les scripts `qualification-*.cjs` sont les reproducteurs de recette. Ils sont lancés depuis `backend-node` sous Node.js 22 avec `node --import tsx`, dans une base fictive préparée comme indiqué par les journaux. L’environnement de test et ses secrets sont fournis lors de l’exécution. Les procédures utilisent les identifiants et prérequis fictifs établis par les scripts précédents. Le script financier attend un jeu de données avec une facture autonome, un transit de départ vide et des clés initiales libres ou issues de la reproduction du défaut.

Les échecs de la première tentative financière et du clic Chromium sont conservés avec leurs rejeux. Les archives et journaux d’origine demeurent dans le dossier de mission.
