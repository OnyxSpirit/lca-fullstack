# EVO-PR-01 — Rapport technique ciblé

**État : qualification technique ciblée achevée le 28 décembre 2026.** La directive de recentrage remplace l'obligation des scénarios T01–T57 et la qualification globale de l'ERP. La recette fonctionnelle et visuelle reste réservée au responsable du projet.

## Les trois évolutions

- **Client ou tiers.** La modale « Nouveau devis Magasin » sélectionne Client par défaut. Le choix Tiers affiche Nom obligatoire et Prénom facultatif et masque le sélecteur client. Le devis porte son identité propre sans création de fiche CRM. Le destinataire est conservé dans la liste, le détail, la commande issue de l'acceptation et le PDF du devis. Le changement de destinataire conserve les lignes et les autres paramètres du brouillon.
- **Plusieurs pièces.** La recherche par référence ou désignation peut sélectionner plusieurs pièces entre plusieurs recherches. « Ajouter sans réserver » ajoute les lignes en groupe et rejette les doublons. Le tableau permet quantité, prix, remise et retrait par ligne. L'aperçu serveur recalcule montant brut HT, remises, net HT, TVA et TTC. La création ou l'émission du devis ne réserve pas le stock ; l'acceptation utilise le circuit de commande existant.
- **Prix convenu.** Le prix de vente catalogue préremplit chaque ligne et reste inchangé lors d'une dérogation. Le contrôle serveur exige `parts.quotation.price_override`, selon le scope dynamique `OWN` ou `AGENCY` et l'agence active. Un historique du devis, de la pièce, du prix catalogue applicable, de l'ancien et du nouveau prix, de l'auteur, de l'agence et de la date est conservé. La commande issue du devis référence les lignes du devis et leurs prix convenus. Le coût d'achat et la valeur du stock ne sont pas modifiés.

## Fichiers modifiés

- `frontend/src/modules/parts/PartQuotationsPanel.tsx`
- `frontend/test/evo-pr-01-quotation-form.behavior.test.tsx`
- `backend-node/src/modules/parts/part-sales.routes.ts`
- `backend-node/src/modules/documents/business-document.service.ts`
- `backend-node/database/migrations/210_part_quotation_recipients_and_prices.sql`
- `backend-node/database/migrations/README.md`
- `backend-node/test/evo-pr-01-quotation-mysql.integration.test.ts`
- `backend-node/test/evolution-lca-sav-magasin-03.behavior.test.ts`
- `docs/evolutions/evo-pr-01/rapport-technique.md`

La migration 210 est limitée au destinataire des devis et commandes Magasin, au prix catalogue figé par ligne, à l'historique tarifaire et à la permission nécessaire. Les relations clients historiques restent renseignées. Le runner, sa numérotation et ses journaux sont inchangés.

## Travaux hors périmètre retirés

La revue ciblée a retiré les ajouts de cette mission concernant l'émission de facture à partir d'une commande Magasin, l'encaissement, les avoirs, les remboursements, la caisse, l'intégration comptable, le rendu des factures et les sorties de stock liées à cette nouvelle facturation. Les fichiers de comptabilité, de facturation et de documents officiels concernés ont été rétablis dans leur état antérieur ; aucune modification préexistante de l'utilisateur n'a été supprimée. La migration 210 a été recentrée avant qualification finale. Une ancienne version de 210 avait été appliquée uniquement aux bases fictives du laboratoire ; ces bases ne doivent pas servir à qualifier le nouveau fichier, dont le checksum diffère. Aucune base de recette utilisateur n'a été touchée ou réinitialisée.

## Vérifications techniques

- Laboratoire Rootless identifié par le label `lca.lab=qualification`, le réseau `lca-lab-qualification-net` et des ressources nouvelles `lca-lab-evo-pr-01-recentre-*`. Docker 29.10.0, Node.js **22.24.0**, MySQL **8.4.13**. Les ressources antérieures sont restées intactes. Le code courant a été copié dans un nouveau conteneur, car l'ancien staging est en lecture seule. Vite a utilisé une copie temporaire de configuration et un répertoire de sortie temporaire pour éviter toute écriture dans `node_modules` monté en lecture seule. Aucun fichier du dépôt n'a été changé à cette fin.
- Installation fraîche sur `lca_evo_pr_01_recentre` : baseline puis migrations jusqu'à **210 appliquées**, zéro avertissement ; bootstrap rejoué sans réexécuter les étapes.
- Montée sur `lca_evo_pr_01_upgrade` : bootstrap officiel au niveau **209**, insertion d'un client, d'un devis, d'une ligne et d'une commande fictifs liés, puis application de **210** avec zéro avertissement. Après migration, le client et les liens sont conservés, le prix unitaire reste **12 500**, le total **25 000**, le destinataire historique est `CLIENT` et son instantané catalogue demeure `NULL`. Second bootstrap rejoué avec zéro avertissement.
- Reprise sur `lca_evo_pr_01_reprise` : après bootstrap au niveau **209**, la première instruction DDL de 210 a été appliquée seule pour simuler une interruption avant journalisation. Le runner officiel l'a reconnue `ALREADY SATISFIED` après contrôle du schéma et a terminé les étapes 2 à 5 avec zéro avertissement, sans modification manuelle des journaux ni des checksums.
- La contrainte MySQL `chk_part_quotation_recipient` a rejeté directement un devis `CLIENT` sans référence client sur la base historique fictive montée.
- Test comportemental frontend ciblé sous Node.js 22 : **1/1 réussi**, zéro ignoré, couvrant Client par défaut, Tiers, sélection entre recherches, ajout groupé, quantité, prix catalogue prérempli et verrouillé sans habilitation, modification du prix après habilitation, remise, retrait et recalcul des totaux.
- Test comportemental SAV–Magasin associé sous Node.js 22 : **9/9 réussis**, zéro ignoré.
- Test HTTP/MySQL ciblé sous Node.js 22 et MySQL 8.4 : **1/1 réussi**, zéro ignoré. Il vérifie client existant et lien conservé, tiers sans fiche CRM avec ou sans prénom, nom obligatoire, trois pièces respectivement disponibles, indisponibles et partiellement disponibles, remises, aperçu, dérogation tarifaire `AGENCY` et `OWN`, refus sans permission ou pour le devis d'autrui, agence étrangère, PDF réel relu avec `pdftotext` et montants contrôlés, acceptation, lignes et prix de commande, absence de réservation précoce, stock et catalogue inchangés et historique de prix.
- TypeScript/lint frontend et backend : **réussis sous Node.js 22**. Builds frontend et backend : **réussis sous Node.js 22**. Le backend compilé a démarré et `GET /api/health` a répondu **200**.
- `npm run db:migrations:verify` : **réussi**, 177 fichiers contrôlés, aucun numéro de migration dupliqué et aucune violation des références immuables vérifiées.
- `git diff --check` : **réussi** sur l'état final.

La suite globale précédemment lancée avait six échecs frontend et douze échecs backend dans des domaines hors du nouveau périmètre ; le lanceur global conditionnel s'arrêtait sur un inventaire de 220 cas pour 215 attendus. Ces anomalies n'ont pas été corrigées dans EVO-PR-01, conformément à la directive. Aucun navigateur n'a été utilisé pour une recette utilisateur.

## Réserve et verdict

Les vérifications sont proportionnées au nouveau périmètre et ne constituent pas une requalification globale des modules comptables ou financiers. La recette utilisateur reste à réaliser par le responsable du projet. Aucune base utilisateur ou de production n'a été modifiée ; aucun commit, push ou déploiement n'a été effectué.

**ÉVOLUTION TECHNIQUEMENT CONFORME — EN ATTENTE DE RECETTE UTILISATEUR.**
