# Preuves du cycle comptable fictif

**Clôture GOAL-04B, 27 décembre 2026.** Le cycle intégré N/N+1 (`goal04b-integrated-r5.log`) et les deux tests autonomes (`goal04b-archive-r1.log`, `goal04b-destinations-r1.log`) ont chacun été revérifiés à 1/1 sans échec ni ignore. Le catalogue des notes (`goal04b-note-catalog-r1.log`) est également 1/1. Ces preuves, les 25 et 216 rapprochements nominatifs et les qualifications ciblées ci-dessous établissent les acquis sur données fictives ; elles ne prouvent pas la conformité intégrale des 42 grilles SYSCOHADA ni les deux documents bancaires originaux absents.

## Reprise GOAL-04B — cycle intégré qualifié sur fixture

Preuve actuelle 27B : `lca-lab-goal04b-note27b-invoice-r1` passe 1/1 sur Node 22/MySQL 8.4. Une facturation fictive de 2 500 FCFA est stockée séparément des salaires et retrouvée dans les vrais exports CSV, XLSX (cellule numérique) et PDF après relecture automatique ; une valeur négative est rejetée. TypeScript et build backend, TypeScript frontend et build de qualification passent. Aucun état historique n'est réécrit ; la présentation reste préparatoire.

Le test frontend `accounting-note27b-invoice.behavior.test.tsx` passe 1/1 : envoi du montant numérique depuis le formulaire et reprise de la valeur 2 500 à l'ouverture suivante. Le contrôle TypeScript frontend passe après ce test.

Le contrôle ciblé des notes 29 et 30 rapproche désormais les lignes « SOUS TOTAL » des détails précédents pour N et N−1, lorsqu'elles sont renseignées, et rejette les montants divergents ou l'ordre incorrect. Le test intégré `goal04b-notes-2930-totals-r1` passe 1/1 sans ignore sur Node 22/MySQL 8.4 ; TypeScript et build backend passent. Cette preuve porte sur les sous-totaux, sans valider toute la liasse.

La suite HTTP/MySQL `goal04b-notes-2930-final-r1` passe 1/1 : pour chaque note, une préparation sans sous-total reste possible mais la validation finale renvoie 409 ; avec les sous-totaux prescrits, elle renvoie 200. TypeScript et build backend réussissent. Aucun document historique n'a été réécrit.

La suite `goal04b-notes-required-totals-r1` étend cette preuve à 27B, 28, 32 et 33 : refus HTTP 409 sans lignes de total, succès 200 avec les lignes et montants concordants, 1/1 sans ignore sur Node 22/MySQL 8.4. TypeScript et build backend réussissent ; seules les grilles correspondant exactement aux préréglages SYSCOHADA sont concernées.

La suite `goal04b-note34-caf-cash-r2` (1/1, Node 22/MySQL 8.4) ajoute deux rapprochements ciblés de la note 34 : CAFG avec les cinq composantes signées renseignées et contrôle de trésorerie nette avec le solde N/N−1. Deux fixtures divergentes sont refusées. Le premier essai a échoué sur un écart de test égal à 1, inférieur à la tolérance de 1,005 pour les montants en milliers ; la fixture a été ajustée à 2, sans changer le seuil applicatif. TypeScript et build backend avaient réussi au premier essai.

Le test `lca-lab-goal04b-note34-control-components-r1` réussit 1/1 : lorsque les deux composantes de trésorerie sont fournies, le contrôle impose actif moins passif pour N et N−1 ; un passif erroné est rejeté. TypeScript et build backend réussissent sur Node 22/MySQL 8.4.

Le test HTTP/MySQL `lca-lab-goal04b-note34-profitability-r1` passe 1/1 sur Node 22/MySQL 8.4 : taux de rentabilité financière N/N−1 calculé à partir du résultat net et des capitaux propres, validation 200 du cas concordant et refus 409 du taux divergent. Les sources manquantes sont rejetées par le validateur ciblé ; TypeScript et build réussissent. Aucun taux d'impôt théorique professionnel n'a été inventé pour la rentabilité économique.

La réserve de facturation externe de 27B a été confrontée aux sources déjà citées : encadré isolé dans le guide OHADA p. 386, structure différente dans la DSF Gabon p. 51. Aucune relation numérique avec les colonnes de masse salariale n'est prouvée ; aucune donnée chiffrée fictive n'a été ajoutée à la grille historique.

Contrôles complémentaires QUAL-FIN-05 : `goal04b-notes-27b-r1.log`, `goal04b-notes-3233-r1.log` et `goal04b-notes-34-r6.log` attestent chacun 1/1 sans ignore sur Node 22/MySQL 8.4. Le premier rapproche `YE` des quatre catégories de personnel ; le second rapproche les colonnes des lignes `TOTAL` des notes 32 et 33 et accepte l'unité vide prescrite pour ces lignes ; le troisième vérifie six relations de structure financière, deux relations de trésorerie/endettement, la concordance variation de N / soldes N/N-1, deux égalités d'activité/autofinancement et les pourcentages renseignés de la note 34. Les cas divergents sont rejetés. Les deux derniers journaux comprennent aussi `npm run lint` et `npm run build` réussis. Ces résultats ne couvrent pas les autres réserves de présentation ou de formules des notes.

Le journal `goal04b-notes-3233-layout-r2.log` (1/1, Node 22/MySQL 8.4) qualifie en outre deux PDF fictifs des notes 32/33 après génération et relecture automatique : intitulés groupés, unité en milliers de FCFA et valeur 123 456. TypeScript et build backend y réussissent. Aucun contrôle visuel manuel n'est déduit de cette extraction.

Le journal `goal04b-notes-27b-layout-r1.log` (1/1, Node 22/MySQL 8.4) qualifie le PDF A3 fictif de la note 27B après génération et relecture automatique : groupes d'effectifs et de masse salariale, origines OHADA, unité FCFA et valeur 3 700 FCFA. `goal04b-notes-27b-external-r1.log` (1/1) qualifie le total des catégories d'effectifs extérieurs et leur réunion avec les effectifs internes, avec deux divergences rejetées. TypeScript et build backend réussissent. La facturation séparée du personnel extérieur à l'entité n'est pas chiffrée dans cette grille.

Le journal `goal04b-notes-28-totals-r1.log` (1/1, Node 22/MySQL 8.4) qualifie deux sous-totaux et le total général de la note 28, vérifiés colonne par colonne, avec divergence de sous-total et de total général rejetées. TypeScript et build backend réussissent.

Le scénario automatisé `goal04b-integrated-cycle-mysql.integration.test.ts` a réussi 1/1 sur la base fictive neuve `lca_goal04b_integrated_final208`, Node 22 et MySQL 8.4 (`goal04b-integrated-r5.log`). Dans une agence et deux exercices contigus, huit événements comptables relient facture mixte VN/VO, factures SAV et Magasin, règlement client, deux acquisitions fournisseurs, rémunération RH et mouvement bancaire ; les mouvements de stock, l'immobilisation et le rapprochement bancaire sont reliés par leurs clés persistées. Chaque source produit une seule écriture équilibrée et idempotente. Le résultat de N est calculé et comptabilisé une fois ; la clôture de période et d'exercice réussit, puis N+1 reprend chaque solde patrimonial à l'identique, avec les tiers client et fournisseur. Aucun compte de charge ou produit n'est reporté. Les parcours opérationnels complets SAV/Magasin et bancaire n'ont pas été recréés dans ce test : leurs suites individuelles antérieures restent applicables.

Les cinq anciens cas conditionnels multivéhicules encore ouverts ont réussi chacun 1/1 sur Node 22 et MySQL 8.4 : facture mixte VN/VO et ventilation comptable, avoir et remboursement avec écriture idempotente, TVA 18 % avec centimes et PDF relus, facture complémentaire de livraison avec blocage puis déblocage du solde global, et migration 184/185 sur base vierge et base fictive contenant ventes, facture, règlement et livraison. Journaux : `goal04b-mixed-nature-r1.log`, `goal04b-credit-refund-r1.log`, `goal04b-tax-credit-refund-r1.log`, `goal04b-delivery-service-r1.log`, `goal04b-migration-184185-r1.log` dans le laboratoire Rootless. Ces cinq preuves complètent les 21 cas autonomes antérieurs, sans constituer à elles seules le scénario transversal N/N+1 demandé.

Les preuves antérieures de résultat N, clôture N et report N+1 restent valides, de même que les parcours individuels VN/VO, SAV, Magasin, stock, acquisition, trésorerie, banque, RH et immobilisations. Le test de reprise de migration 170 sur base fictive niveau 169 a réussi 1/1 (`goal04b-mig170-r1.log`) ; REC02 a réussi 3/3 sur le schéma courant 208 avec TLS (`goal04b-rec02-current-r2.log`).

## Complément GOAL-04 — cycle N/N+1 au niveau 208

Le lot comptable récent a exécuté 19 scénarios MySQL/HTTP réussis sans échec ; trois cas SAV/vente sélectionnés par le même motif ont été ignorés dans ce lot, puis exécutés et réussis séparément 3/3. Les contrôles portent notamment sur le report à nouveau, les tiers, l'équilibre, la clôture, le résultat, les exports CSV/XLSX/PDF relus, les immobilisations RH et les acquisitions fournisseurs. La preuve antérieure GOAL-03B du cycle VN/VO multivéhicules, facturation, règlement et livraisons reste applicable et n'a pas été rejouée. Une démonstration unique de cohérence intermodules sur deux exercices complets n'est pas acquise ; RES-FIN-33 demeure partielle.

## Qualification ciblée GOAL-01

Sur MySQL 8.4 et Node.js 22 dans le laboratoire Rootless identifié, `goal01-balance-components-mysql.integration.test.ts`, `goal01-income-subtotals-mysql.integration.test.ts`, `goal01-cash-flow-mysql.integration.test.ts`, `goal01-notes-sections-mysql.integration.test.ts` et `finalisation-accounting-result-cycle-mysql.integration.test.ts` ont chacun réussi 1/1 sans ignore. Les fixtures vérifient notamment bilan actif net 750 = passif 750, résultat rapproché, comparatif N/N-1, ouverture de trésorerie 100 + variation −80 = clôture 20 après régularisation sourcée, transfert interne nul, notes obligatoires détectées, refus HTTP 403/409 et validation 200 avec droit. Les exports concernés ont été générés puis relus en CSV, XLSX et PDF ; le comparatif CSV des flux porte variation N 0 et N-1 −50.

La migration 196 a été appliquée après sauvegarde fictive niveau 195 (`backup-level195.sql.gz`, SHA-256 `d4bd73440aee7beb182c9953c9b71a71ba259cd725e5e21dfe13f16be14c9ae0`), rejouée sans réapplication, puis installée sur base neuve `lca_goal01_fresh196_20261223` : niveau 196, 126 migrations, zéro avertissement, table de sections et contraintes présentes, démarrage ERP et HTTP 200. La qualification sur sauvegarde historique représentative demeure indisponible. Les fixtures ne valent pas approbation du paramétrage LCA ni homologation réglementaire.

La migration 197 a été appliquée après sauvegarde fictive niveau 196 (`goal01-migration197/backup-level196.sql.gz`, SHA-256 `7b5d9e708cf4269099b1d834b0bec7cb9e5ab132f4c35b6c50f7f35645ec0aba`) : montée 196→197 puis rejeu, zéro avertissement. Le test `goal01-balance-components-mysql.integration.test.ts` passe 1/1 avec renvois aux notes fictifs 3 et 13 et relecture des exports. Après rétablissement de l'accès Rootless et redémarrage autorisé du seul conteneur fictif MySQL, `goal01-template-config-mysql.integration.test.ts` passe 1/1 sans ignore : refus 403 sans droit, rejet 422 des préfixes recouvrants, renvois relus, validation du modèle et refus 409 de sa modification. Installation fraîche `lca_goal01_fresh197_20261224` : niveau 197, 127 migrations, zéro avertissement, colonne `note_reference` présente, ERP démarré et HTTP `/api/health` 200.

Le test du bilan a ensuite été étendu au PDF préparatoire à deux pages : actif puis passif, totaux visibles, renvois aux notes, comparatif N/N-1 net 750/650. Le fichier PDF généré par HTTP est relu avec `pdftotext` et compte deux pages ; le scénario MySQL 8.4 repasse 1/1 sans ignore. Le modèle du bilan reste fictif et les correspondances LCA n'ont pas été approuvées.

## Complément de reprise

Le même scénario N/N+1 a été relancé après correction RBAC avec un utilisateur sans statut système, habilité `AGENCY` sur toutes les agences actives ; les tests de report, résultat, bilan comparatif et état de résultat ont réussi. Une preuve HTTP distincte confirme le refus 403 si une agence manque et l'accès 200 après attribution du droit. Le scénario produit également un flux préparatoire de −50 XAF sur une écriture à contrepartie unique et trois notes chiffrées avec commentaire et référence de pièce. Les exports des notes ont été demandés via HTTP puis relus en CSV, Excel et PDF ; le test ciblé est 1/1 réussi. Les calculs réglementaires complets et le scénario métier transversal restent ouverts.

Le constat d'inventaire physique lié à l'immobilisation a passé la migration 194 sur base fictive niveau 193 sauvegardée, le rejeu et l'installation fraîche MySQL 8.4. Son test HTTP/MySQL 1/1 vérifie écart, historique et refus de doublon. La preuve reste limitée aux fixtures.

## Périmètre exécuté

Le test automatisé `backend-node/test/finalisation-accounting-result-cycle-mysql.integration.test.ts` crée ses propres agence, utilisateur, exercice N (2008), exercice N+1 (2009), journaux divers et d'ouverture, comptes fictifs et écritures. Il a réussi sur MySQL 8.4 dans le laboratoire Rootless le 23 décembre 2026, sans test ignoré.

| Étape | Débit | Crédit | Montant |
|---|---|---|---:|
| Charge de N | Charge | Trésorerie | 50 XAF |
| Vente de N | Créance client | Produit | 100 XAF |
| Détermination du résultat | Comptes de gestion soldés | Compte patrimonial de résultat | Solde net 50 XAF |
| Ouverture N+1 | Créance client | Trésorerie et résultat selon soldes N | Débits = crédits |

Avant détermination du résultat, la préparation de clôture annuelle est bloquée. Après cette écriture, la préparation et fermeture de période, puis la préparation et fermeture annuelle réussissent. La seconde détermination du résultat est refusée. Le report est préparé, posté une fois et ses soldes de N+1 sont vérifiés : trésorerie −50, créance +100, compte de résultat −50 ; charges et produits ne sont pas reportés. La somme des soldes d'ouverture est zéro. L'état de résultat préparatoire de N conserve charge +50 et produit −100 même après l'écriture de détermination.

Le test `finalisation-accounting-carryforward-mysql.integration.test.ts` couvre séparément deux agences, les tiers auxiliaires, les soldes et quatre reports concurrents : une création, trois réponses idempotentes, deux écritures d'ouverture uniques. Le test de clôture annuelle vérifie quatre demandes concurrentes : un succès et trois refus cohérents. `finalisation-accounting-opening-exports-mysql.integration.test.ts` relit les exports HTTP CSV, XLSX et PDF du grand livre et de la balance après report. `finalisation-accounting-statement-mysql.integration.test.ts` relit les trois formats d'état préparatoire et refuse une correspondance manquante ou double.

Les migrations 192, 193 et 194 ont été appliquées puis rejouées sans réapplication sur copies fictives ; une installation fraîche a atteint 194 sans avertissement et le démarrage HTTP a répondu 200. La sauvegarde fictive de niveau 191 est identifiée par SHA-256 `ce38d3f61986f53e4148224dbc08c8fab162dbc36cde0de34414c5077c754065` et celle de niveau 192 par `d020a13812c14b2a5483a01dca9d46c017229144d72db728271e0f898aaef36c`.

## Limite de la preuve

Ce scénario ne contient pas de cycle complet de dettes fournisseur, budget RH, paie, cotisations, immobilisations amorties, trésorerie opérationnelle, rapprochement bancaire et états financiers réglementaires définitifs. Aucune sauvegarde historique représentative n'était disponible. La preuve est celle d'un noyau comptable N/N+1 fictif, pas d'une recette intégrale de l'ERP.

### Compte de résultat préparatoire, présentation des renvois

Le 24 décembre 2026, le test ciblé `goal01-income-subtotals-mysql.integration.test.ts` a réussi 1/1, sans ignore, sur Node.js 22 et MySQL 8.4 dans le laboratoire Rootless. Pour un modèle configuré exclusivement avec des codes sources SYSCOHADA, le résultat stocke le mode de présentation, et les exports CSV, XLSX et PDF présentent la colonne « Note » avec la référence configurée (`N-21` dans la fixture), les montants N/N-1 et le titre « Compte de résultat préparatoire ». Les fichiers sont générés par HTTP puis relus (`ExcelJS`, `pdftotext`, texte CSV). `tsc --noEmit` backend et `git diff --check` réussissent. Les modèles génériques conservent leur présentation antérieure. Cette preuve ne valide pas les correspondances réelles de LCA.

### Exports du tableau des flux composites

Le 24 décembre 2026, `goal01-cash-flow-mysql.integration.test.ts` a été étendu puis réussi 1/1 sans ignore sur MySQL 8.4/Node.js 22 dans le laboratoire Rootless. Le scénario d'une sortie composite régularisée vérifie, après génération HTTP, le CSV, un classeur Excel relu avec `ExcelJS` (flux opérationnel −60, trésorerie de clôture 20, référence `PIÈCE-1`) et un PDF relu avec `pdftotext` (rubrique, référence et clôture). Aucune modification du moteur de calcul ni migration supplémentaire.

### Concordance des flux et des soldes comptables

Le 24 décembre 2026, le moteur `accounting-statement.service.ts` a reçu deux gardes ciblés : en l'absence de flux non résolu, somme des postes classés égale variation de trésorerie ; si une ouverture est présente, ouverture plus variation égale somme SQL des soldes de comptes de trésorerie de l'exercice. Un écart provoque HTTP 409. Le test de flux composite vérifie aussi directement le solde SQL de clôture 20 ; il réussit 1/1 sur MySQL 8.4. La régression N/N+1 du même moteur réussit 1/1, sans ignore. Compilation TypeScript backend et `git diff --check` réussissent.

### Catégories configurables des flux, migration 198

Le 24 décembre 2026, migration additive `198_accounting_statement_cash_flow_category.sql` : sauvegarde de la base fictive niveau 197 dans `/tmp/lca-goal01-before-198.sql` (SHA-256 `d5de3f0fc5f5007231210631ca72614b30445f1087e9ddc74b2ab6787c84d12b`), montée 197→198 puis rejeu, zéro avertissement. Installation fraîche dans `lca_goal01_fresh198_20261224` : 128 migrations, niveau 198, colonne `cash_flow_category` nullable et énumération `OPERATING/INVESTING/FINANCING`, zéro avertissement ; ERP HTTP `/api/health` 200. Les modèles historiques conservent `NULL`. Les deux tests ciblés flux et paramétrage ont réussi 2/2 sans ignore sur MySQL 8.4 : refus 422 si catégorie absente sur un nouveau brouillon, lecture des catégories, totaux d'exploitation, investissement et financement dans les exports. Le panneau de consultation affiche ces trois totaux en français et N-1 lorsqu’il existe ; TypeScript et build frontend réussissent après ce complément. La régression historique N/N+1 a réussi 1/1. `tsc` backend/frontend, builds backend/frontend et `git diff --check` réussissent. La preuve de montée depuis une copie historique réelle reste indisponible.

### Interface de prévisualisation et d'impression

Le panneau `AccountingStatementsPanel` réutilise la route PDF existante : chargement authentifié via `apiDownload`, affichage dans un `iframe` de prévisualisation, impression par la fenêtre du document, libération de l'URL objet à la fermeture. Vérifications du 24 décembre 2026 : `tsc --noEmit` frontend, build Vite vers `/tmp` et `git diff --check` réussis. Les lectures automatisées de PDF réels des tests bilan, résultat, flux et notes restent les preuves du contenu ; aucun essai manuel du navigateur ou de l'imprimante n'a été effectué.

### GOAL-01 repris : tableau des flux SYSCOHADA normal, 24 décembre 2026

Référence de structure : [Guide d'application SYSCOHADA, tableau des flux FA–FQ et ZA–ZH](https://www.ohada.com/uploads/actualite/3504/Support-de-formation-des-formateurs-sur-le-SYSCOHADA.pdf#page=45). La migration additive `199_accounting_statement_formula_lines.sql` a été appliquée après sauvegarde de la base fictive niveau 198 (`/tmp/lca-goal01-before-199.sql`, SHA-256 `75aeef3b4996d526eaa98f5f69cd469ea21b239dec389cfddad9bbacb329c62d`), puis rejouée sans avertissement. Installation fraîche `lca_goal01_fresh199_20261224` : 129 migrations, niveau 199, table de règles présente, zéro avertissement et HTTP `/api/health` 200. Une copie historique réelle reste indisponible.

Le test étendu `goal01-cash-flow-mysql.integration.test.ts` réussit 1/1 sans ignore sur MySQL 8.4/Node.js 22. Deux modèles fictifs aux préfixes de comptes différents, créés et configurés par HTTP, produisent les mêmes 25 postes et totaux sans changement du code. Pour N : ouverture ZA 120 ; vente à crédit 20 partiellement encaissée 10 ; CAFG FA 50, variation de créances FD −10, flux opérationnel ZB 40 ; investissement FG/ZC −10 ; variation ZG 30 et clôture ZH 150, toutes deux réconciliées avec les comptes de trésorerie. Le comparatif N-1 donne ZA 100, FA/ZB 40, FG/ZC −20, ZG 20 et ZH 120. Un modèle incomplet (16 postes) reçoit HTTP 422. CSV, XLSX et PDF ont été générés puis relus ; le PDF tient sur une page et affiche les renvois aux notes, N/N-1 et les montants FCFA. Le contrat API des règles JSON est vérifié.

Cinq régressions directement concernées réussissent 5/5 sans ignore : modèle, bilan, résultat, notes et cycle N/N+1. TypeScript et builds backend/frontend, ainsi que `git diff --check`, réussissent. Ce moteur de règles reste configurable : les choix de préfixes, sources et signes du test sont fictifs ; les rubriques et sous-totaux fixés par le référentiel sont distingués de ces paramètres. Les autres notes réglementaires et la complétude de la liasse font encore l'objet de réserves techniques.

### G01-T11 — habilitations de l'état commun

Dans `goal01-template-config-mysql.integration.test.ts`, l'ajout d'une seconde agence active sans droit `accounting.statement.view` pour l'utilisateur comptable provoque HTTP 403 sur la lecture d'un modèle financier commun. Après désactivation de cette seule agence fictive dans la fixture, la même lecture réussit avec HTTP 200. La suite ciblée passe 1/1, aucun test ignoré, sur Node.js 22 et MySQL 8.4 Rootless. Le contrôle est fondé sur les droits dynamiques `AGENCY` de toutes les agences actives ; aucun rôle administrateur système n'est requis.

### G01-T08/T12 — notes actuarielles et éventualités

Une fixture fictive enregistre les sections 16B, 16B bis et 16C dans MySQL 8.4, puis prépare un état comparatif N/N-1. Les cinq sous-grilles actuarielles et la grille des éventualités sont conservées dans l'exécution ; `noteStatus` vaut `READY_FOR_REVIEW`. Les routes d'export génèrent un CSV, un classeur Excel et un PDF réels : les six grilles sont retrouvées dans les fichiers relus, avec les montants et les valeurs numériques attendus. `goal01-notes-sections-mysql.integration.test.ts` passe 1/1 sans ignore sur Node.js 22. Les chiffres sont exclusivement fictifs et ne constituent pas une évaluation actuarielle.

Le PDF de notes porte maintenant le titre explicite « NOTES ANNEXES PRÉPARATOIRES ». L'assertion lit ce titre dans le PDF réellement exporté ; la même suite ciblée réussit 1/1 sans ignore. Le statut préparatoire reste visible.

### Couverture des critères G01

| Critère | Preuve technique ciblée sur fixtures fictives |
|---|---|
| G01-T01 | `goal01-balance-components-mysql.integration.test.ts` : actif net 750 = passif 750, composantes et comparatif rapprochés. |
| G01-T02 | `goal01-income-subtotals-mysql.integration.test.ts` et `finalisation-accounting-result-cycle-mysql.integration.test.ts` : résultat net, soldes XA–XI et comptes historiques concordants. |
| G01-T03 | Suites bilan, résultat et cycle N/N+1 : comparatif d'exercice contigu ; donnée historique indisponible signalée. |
| G01-T04–T07 | `goal01-cash-flow-mysql.integration.test.ts` : flux simple et composite, transfert interne neutralisé, ventilation sourcée, ouverture/variation/clôture rapprochées du grand livre. |
| G01-T08–T09 | `goal01-notes-sections-mysql.integration.test.ts` : note chiffrée, information complémentaire, « sans objet » justifié, rubrique obligatoire et déclaration PCGO manquantes détectées. |
| G01-T10 | `finalisation-accounting-result-cycle-mysql.integration.test.ts` : résultat N après clôture/report, soldes N+1 et comparatifs préservés. |
| G01-T11 | `goal01-template-config-mysql.integration.test.ts` et suite notes : droits `AGENCY` de toutes les agences actives ; HTTP 403 sans habilitation, HTTP 200 avec habilitation, validation des notes permissionnée. |
| G01-T12 | Suites bilan, résultat, flux, notes et cycle : CSV, XLSX et PDF réels générés puis relus, avec montants N/N-1 et libellés français contrôlés. |

Cette couverture démontre les mécanismes sur données fictives. Elle ne prouve pas la conformité de chaque grille et regroupement visuel des notes réglementaires ni le paramétrage professionnel de LCA ; les exports restent préparatoires.

Complément G01-T09 : une note 3A marquée fournie, avec une ligne descriptive mais toutes les cellules numériques vides, est désormais rejetée par une erreur 422 lors de la préparation. La suite des notes MySQL 8.4/Node.js 22 passe 1/1 sans ignore après ce contrôle ; les grilles chiffrées réellement renseignées restent acceptées. Les cellules isolées peuvent toujours être vides lorsque le tableau comporte au moins une valeur.

Complément G01-T05/T07 : lorsque les montants calculés d'un tableau SYSCOHADA coïncident avec l'ouverture, la variation et la clôture, mais qu'une écriture composite reste non ventilée, `cashReconciled` vaut désormais `false`. Une fixture MySQL réelle conserve le total de clôture à 20 et vérifie ce refus de rapprochement ; la suite des flux passe 1/1 sans ignore sur Node.js 22/MySQL 8.4. L'état reste consultable comme préparatoire jusqu'à régularisation sourcée.

Présentation de la note 35 : le panneau nomme désormais `isRequired` « statut requis » et précise que la note est applicable au-delà de 250 salariés ; en deçà, l'utilisateur doit choisir « Sans objet » avec justification. Cette formulation suit le [modèle publié](https://www.ohada.com/uploads/actualite/5025/DSF-Gabon.pdf#page=59) sans supposer l'effectif de LCA. TypeScript frontend et build Vite réussissent ; aucune recette visuelle manuelle n'a été effectuée.
