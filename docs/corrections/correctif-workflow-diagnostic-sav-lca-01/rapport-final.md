# CORRECTIF-WORKFLOW-DIAGNOSTIC-SAV-LCA-01 — Rapport final

## A. Synthèse exécutive

Le dossier de diagnostic SAV dispose d'une route dédiée, d'un compte rendu technique modifiable puis finalisable, de préconisations structurées, d'un chiffrage de réparation basé sur les barèmes existants, et des actions de devis et de décision déjà en place. Les frais de diagnostic restent distincts du devis de réparation. L'acceptation conserve la création transactionnelle et unique de l'OR. Aucune recette fonctionnelle ou visuelle au navigateur n'a été réalisée.

## B. Analyse de l'existant

L'audit de référence est `docs/audits/audit-workflow-diagnostic-sav-lca-01/rapport-audit.md`. Le backend possédait déjà D02–D05, les décisions, la facturation autonome, l'archive GED et la conversion vers l'OR. Le frontend ouvrait une modale et masquait les données des étapes passées. D03 n'exposait que la conclusion via un dialogue générique ; D04 utilisait des invites successives sans barème. Le montant nul visible pendant D02 correspondait au devis de réparation non encore chiffré, distinct des frais du diagnostic.

## C. Architecture avant et après correction

Avant : `ServiceDashboardPage` → `DiagnosticsPanel` → modale de gestion ; D03 et main-d'œuvre par `promptAction`. Après : la liste du tableau de bord mène à `/service/diagnostics/:id` (`DiagnosticDetailPage` et `DiagnosticsPanel`) ; la modale `NewRepairOrderModal` reste utilisée pour la création. Les cartes `Card`, la pagination standard, le catalogue Pièces, les barèmes atelier, le runner MySQL, le moteur financier, la GED et les routes de décision historiques sont réutilisés. Le serveur ajoute aux routes de diagnostic les préconisations, les barèmes, l'édition et la suppression des lignes et la réouverture du chiffrage. L'OR réutilise son écran séquentiel et reçoit une lecture du diagnostic préalable. Aucun second moteur de devis ou d'OR n'est créé.

## D. Organisation des sections

| Étape | Affichage et saisie | Action, autorisation et progression |
|---|---|---|
| D01 | Client, véhicule, immatriculation, VIN, kilométrage, date, motif déclaré par le client et observations à la réception. | Création par `service.diagnostic.create` dans la modale existante ; la route de dossier conserve le récapitulatif. |
| D02 | Équipe RH éligible, conditions de gratuité ou tarif HT/TVA/TTC, déductibilité. | `service.diagnostic.prepare` ; ouverture bloquée sans équipe enregistrée et prix accepté. Les conditions demeurent lisibles ensuite. |
| D03 | Contrôles, anomalies, résultats, état et détail de cause, conclusion, préconisations textuelles et structurées, observations. | Brouillon `PATCH` avec version, puis finalisation distincte ; contrôles, résultats et conclusion exigés ; `service.diagnostic.prepare`. |
| D04 | Bilan précédent, recommandations, prestations au barème, pièces du catalogue, quantités, prix, remises, totaux du seul devis. | Ajout, édition, suppression, reprise unique d'une recommandation ; validation seulement si une ligne existe ; possibilité de clôturer sans réparation. |
| D05 | Montants de réparation, remise globale, fiscalité et décision client. | Réouverture du chiffrage avant émission ; émission et archive GED par les routes existantes ; acceptation/refus sous `service.diagnostic.decide`. |

## E. Modèle du diagnostic technique

Les champs existants `complaint`, `reception_observations`, `controls_performed`, `anomalies_found`, `diagnostic_results`, `diagnosis_summary` et `recommendations` sont réutilisés. La migration 151 ajoute `cause_status` (`CONFIRMED`, `SUSPECTED`, `UNDETERMINED`), `cause_details` et `technical_observations`. Les valeurs historiques restent nulles et s'affichent comme non renseignées ou indéterminées, sans inventer de cause. La migration 152 ajoute des préconisations `LABOR`, `PART` et `NOTE`, avec référence au barème ou à la pièce lorsque connue. Le brouillon D03 accepte un contrôle de `workflow_version` ; une version périmée renvoie 409. La finalisation exige conclusion, contrôles et résultats, puis verrouille le compte rendu.

## F. Préparation et chiffrage

La main-d'œuvre choisit un barème effectif de l'agence ; son code, son libellé et son prix sont figés sur la ligne. Un prix horaire différent exige `service.labor.override`, le scope de l'agence et un motif audité. Les pièces utilisent le catalogue actif ; leur disponibilité est informative et leur préconisation ou leur chiffrage ne réserve pas le stock. Les lignes peuvent être corrigées ou supprimées en D04 seulement. Les remises de ligne utilisent `calculateCommercialDiscount`, puis le sous-total et la TVA sont recalculés à chaque changement. D05 peut revenir en D04 avant émission : la validation précédente ne reste pas acquise. Le devis émis est verrouillé. Les frais de diagnostic conservent leur tarif et leur facture autonome ; ils ne sont pas ajoutés au sous-total du devis. La déduction éventuelle suit le calcul historique à l'émission.

## G. Devis et continuité vers l'OR

L'émission garde le générateur de référence, la résolution des marques, la capture des signatures/cachets et l'archive GED avec clé documentaire stable. Le nouveau PDF archivé porte le problème déclaré, la conclusion et les réparations préconisées. Les archives antérieures restent intactes. La page dédiée offre ouverture, téléchargement et impression du PDF. L'onglet Devis SAV permet de filtrer les devis en préparation, en attente, acceptés et refusés, avec pagination 10/20/50/100. Seule l'acceptation d'un devis émis crée un OR ; la transition verrouillée et idempotente retourne le même OR lors d'une concurrence. Les lignes et les barèmes figés sont transférés ; l'OR expose en lecture le bilan technique complet et les préconisations de son diagnostic d'origine.

## H. Matrice des trente exigences

| Réf. | Exigence | Correction réalisée | Fichiers concernés | Tests techniques | Résultat |
|---|---|---|---|---|---|
| DIAG-COR-01 | Création préservée | Modale et route de création conservées ; observations de réception exposées. | `NewRepairOrderModal.tsx`, `workshop.routes.ts` | Suite frontend, SAV02 MySQL | Traité |
| DIAG-COR-02 | Page dédiée | Route directe et navigation depuis la liste. | `App.tsx`, `DiagnosticDetailPage.tsx`, `DiagnosticsPanel.tsx` | TypeScript, build, suite frontend | Traité |
| DIAG-COR-03 | Sections progressives | Cartes D01–D05 selon étape active, anciens résumés conservés. | `DiagnosticsPanel.tsx` | TypeScript, suite frontend, SAV02 MySQL | Traité |
| DIAG-COR-04 | Champs techniques | Contrôles, anomalies, résultats, conclusion, recommandations affichés. | `DiagnosticsPanel.tsx`, `workshop.routes.ts` | SAV02 MySQL | Traité |
| DIAG-COR-05 | Enregistrement progressif | Brouillon D03 avec version et finalisation séparée. | `DiagnosticsPanel.tsx`, `workshop.routes.ts` | SAV02 MySQL concurrence | Traité |
| DIAG-COR-06 | Séparation financière | Frais D02 et devis D04/D05 présentés distinctement ; statut de facture visible selon RBAC. | `DiagnosticsPanel.tsx`, `workshop.routes.ts` | SAV02/SAV-MAG MySQL | Traité |
| DIAG-COR-07 | Préparation historique | Cartes et moteur SAV/Atelier existants réutilisés. | `DiagnosticsPanel.tsx`, `workshop.routes.ts` | Suite frontend/backend | Traité |
| DIAG-COR-08 | Modifier/supprimer | Routes D04 transactionnelles et formulaire d'édition. | `DiagnosticsPanel.tsx`, `workshop.routes.ts` | SAV02 MySQL | Traité |
| DIAG-COR-09 | Barèmes/dérogations | Barème agence, snapshot et permission/motif d'override. | migrations 151, `workshop.routes.ts` | Barèmes/SAV02 MySQL | Traité |
| DIAG-COR-10 | PDF voir/imprimer/télécharger | Trois actions sur l'archive existante. | `DiagnosticsPanel.tsx` | Build, PDF réel relu côté backend | Traité techniquement |
| DIAG-COR-11 | Tous les devis | Filtre des statuts de préparation, attente, acceptation, refus ; pagination standard. | `DiagnosticsPanel.tsx`, `workshop.routes.ts` | Suite frontend, TypeScript | Traité |
| DIAG-COR-12 | Bilan dans l'OR | Diagnostic préalable et barèmes transférés, résumé accessible dans OR. | `workshop.routes.ts`, `erpHooks.ts`, `RepairOrderDetailPage.tsx` | SAV02 MySQL | Traité |
| DIAG-COR-13 | RBAC | Permissions existantes, scope OWN/AGENCY, dérogations et facturation conditionnelle. | `workshop.routes.ts`, `DiagnosticsPanel.tsx` | SAV02/SAV-MAG/RH MySQL | Traité |
| DIAG-COR-14 | Préconditions | Ouverture D02 et validation D04 guidées et désactivées quand incomplètes. | `DiagnosticsPanel.tsx` | TypeScript, SAV02 MySQL | Traité |
| DIAG-COR-15 | Sans réparation | Clôture explicite et libellé dédié ; facturation autonome préservée. | `DiagnosticsPanel.tsx` | SAV-MAG MySQL | Traité |
| DIAG-COR-16 | Attente/erreur/cache | Erreurs de lecture, actions bloquées en cours, invalidations query/realtime. | `DiagnosticsPanel.tsx`, `AppBootstrap.tsx` | Suite frontend, TypeScript | Traité techniquement |
| DIAG-COR-17 | Moteurs existants | Routes financières, déduction, archive GED et décision conservées. | `workshop.routes.ts`, `business-document.service.ts` | SAV-MAG, SAV–stock MySQL | Traité |
| DIAG-COR-18 | Dialogues génériques | Formulaires D03, prestations, justification fiscale et clôture remplacent les invites génériques. | `DiagnosticsPanel.tsx` | TypeScript, build | Traité |
| DIAG-COR-19 | Résumés passés | Réception, équipe, tarification et bilan visibles aux étapes suivantes. | `DiagnosticsPanel.tsx` | TypeScript, build | Traité |
| DIAG-COR-20 | Formulaire prestation | Barème, libellé, heures, prix, remise, motif de dérogation. | `DiagnosticsPanel.tsx` | Barèmes/SAV02 MySQL | Traité |
| DIAG-COR-21 | Validation conditionnelle | Ligne requise côté UI et serveur ; D05 réouvrable avant émission. | `DiagnosticsPanel.tsx`, `workshop.routes.ts` | SAV02 MySQL | Traité |
| DIAG-COR-22 | Deux parcours | Réparation → devis ; aucune réparation → clôture/facture possible. | `DiagnosticsPanel.tsx`, `workshop.routes.ts` | SAV02/SAV-MAG MySQL | Traité |
| DIAG-COR-23 | Motif vs constat | Motif de réception figé distinct des champs techniques D03. | `DiagnosticsPanel.tsx`, `workshop.routes.ts` | SAV02 MySQL | Traité |
| DIAG-COR-24 | Causes | État confirmé/suspecté/indéterminé et texte propre. | migration 151, `DiagnosticsPanel.tsx` | SAV02 MySQL | Traité |
| DIAG-COR-25 | Bilan structuré | Champs séparés, sauvegarde et validation de finalisation. | migration 151, `DiagnosticsPanel.tsx`, `workshop.routes.ts` | SAV02 MySQL | Traité |
| DIAG-COR-26 | Préconisations | Table structurée pièce/barème/note, sans opération de stock. | migration 152, `workshop.routes.ts`, `DiagnosticsPanel.tsx` | SAV02 et SAV–stock MySQL | Traité |
| DIAG-COR-27 | Reprise au chiffrage | Copie unique, prix courant validé manuellement avant émission. | migration 152, `workshop.routes.ts`, `DiagnosticsPanel.tsx` | SAV02 MySQL | Traité |
| DIAG-COR-28 | PDF et OR | Résumé client PDF, bilan complet en OR ; archive ancienne inchangée. | `business-document.service.ts`, `workshop.routes.ts`, `RepairOrderDetailPage.tsx` | PDF réel/SAV02 MySQL | Traité |
| DIAG-COR-29 | Brouillon/finalisation | Contrôle de version, brouillon sans transition, finalisation explicite. | `workshop.routes.ts`, `DiagnosticsPanel.tsx` | SAV02 MySQL | Traité |
| DIAG-COR-30 | Continuité globale | Workflow séquentiel existant conservé jusqu'à l'OR unique. | SAV frontend/backend | SAV02/SAV-MAG/SAV–stock MySQL | Traité techniquement |

## I. Matrice RBAC

| Opération | Permission réutilisée | Portée |
|---|---|---|
| Voir le dossier et ses références | `service.diagnostic.view` | OWN : conseiller auteur, AGENCY : agence active |
| Créer D01 | `service.diagnostic.create` | Agence du client et conseiller autorisé |
| D02–D05, brouillon, lignes, préconisations | `service.diagnostic.prepare` | Scope diagnostic OWN/AGENCY appliqué sous verrou transactionnel |
| Accepter/refuser | `service.diagnostic.decide` | Même scope ; seul un devis émis est décidable |
| Déroger au prix horaire | `service.labor.override` | Scope agence et motif audité |
| Exonérer le devis | `service.tax.override` | Scope agence et justification |
| Facturer le diagnostic | `billing.diagnostic.invoice` | Scope agence, conditions tarifaires et finalisation exigées |
| Voir facture/solde | `billing.invoice.view` ou `billing.diagnostic.invoice` / `billing.payment.view` | Solde masqué sans habilitation de paiement |

Aucune permission ou scope nouveau n'a été créé ; seuls `OWN` et `AGENCY` sont utilisés.

## J. Migrations

- `151_sav_diagnostic_technical_report.sql` : cause, observations et snapshots du barème de chiffrage, sans reprise de données.
- `152_sav_diagnostic_recommendations.sql` : préconisations structurées, lien facultatif et unique vers une ligne de devis, sans mouvement de stock.

Les deux migrations ont été appliquées par le runner officiel sur la seule instance MySQL 8.4 de qualification. Une installation neuve et un rejeu sans modification sont passés jusqu'au niveau 152. Une coupure simulée juste après le premier DDL de 152 a laissé l'étape `RUNNING` ; le runner a vérifié sa postcondition, marqué l'étape `RECOVERED`, exécuté la seconde et créé une seule entrée de migration. Les journaux individuels et les neuf colonnes clés ont été vérifiés dans `information_schema`. L'état final de la base de qualification est `READY` : 82 migrations appliquées, aucune en attente, aucun avertissement et aucun blocage. Aucun environnement persistant du projet n'a été migré. Les fichiers 151 et 152 sont désormais immuables sur l'instance isolée.

## K. Résultats des tests

Node.js 22.23.2 a été utilisé pour tous les contrôles. Résultats déjà vérifiés :

| Contrôle | Réussis | Échoués | Ignorés | Portée |
|---|---:|---:|---:|---|
| Frontend `npm test` | 1 117 | 0 | 0 | Suite standard complète avec nouveau test de composant |
| Frontend runner direct `node --import tsx --test ...` | 237 | 0 | 0 | Passe de référence avant ajout du test de composant ; fichiers agrégés chacun en un sous-test |
| Backend standard `node --experimental-test-module-mocks --import tsx --test ...` | 2 313 | 0 | 120 | Suite standard complète ; dernier ajustement serveur requalifié ensuite par SAV02 HTTP/MySQL |
| SAV02 HTTP/MySQL | 1 | 0 | 0 | D02–D05, brouillon, préconisations, calculs, PDF, OR, concurrence |
| SAV-MAGASIN, barèmes et agences RH HTTP/MySQL | 3 | 0 | 0 | Conditions tarifaires, facture, barèmes, rattachements |
| SAV–stock HTTP/MySQL | 2 | 0 | 0 | Pièces, devis, stock, documents |
| WSS/TLS dédié | 1 | 0 | 0 | Proxy TLS temporaire, certificat vérifié, session et révocation |

La différence du total frontend provient des commandes : le runner Node direct traite chacun des fichiers comme un sous-test global, alors que le script standard `npm test` lance `tsx --test` et rapporte les cas internes. Avant le nouveau test de composant, les totaux étaient 237 fichiers et 1 116 cas internes. Les 120 tests backend conditionnels ignorés par la suite standard ne sont pas comptés comme réussis ; seules les intégrations activées dans le tableau le sont. L'inventaire AST comporte 119 intégrations conditionnelles, alors que l'ancien script global attend 110. Une tentative de le lancer a échoué sur ce garde-fou ; le script a été restauré sans changement. Les cas de recette utilisateur automatisée restent exclus par la mission. Le test WSS/TLS s'est déroulé avec un proxy TLS temporaire sur loopback, sans toucher au Nginx existant.

Les builds backend et frontend ont réussi ; le build frontend a été dirigé vers `/tmp/lca-diag-frontend-dist-final` car le dossier historique `.artifacts/qualification-dist` contient des fichiers non inscriptibles. Les vérifications TypeScript ont réussi, ainsi que `git diff --check`. Les migrations 151–152 ont réussi en installation fraîche et montée de la base isolée, puis au rejeu sans changement. Les PDF SAV ont été générés, relus avec `pdftotext` et l'archive stable a été comparée après conversion en OR. Les commandes précises et journaux d'exécution sont conservés sous `/tmp/lca-diag-*.log` dans cette session ; ils ne sont pas destinés à être déployés.

## L. Non-régression

La création du diagnostic, la facturation autonome, la déduction conditionnelle, l'archive GED, le devis refusé sans OR, l'OR unique après acceptation et le workflow OR01–COMPLETED sont conservés. Les tests SAV02, SAV-MAG, barèmes, rattachements RH, SAV–stock et WSS/TLS sont exécutés séparément de la suite standard. Les migrations historiques, les documents déjà archivés et les ressources Docker existantes n'ont pas été modifiés. Les modifications locales préexistantes du chantier SAV–RH ont été conservées.

## M. Mise en service

Le responsable du projet doit sauvegarder son environnement, qualifier la montée depuis sa version réelle sur une copie isolée, puis appliquer les migrations 151 et 152 par le runner officiel avant de lancer le backend et de livrer le frontend compilé. Il doit vérifier les permissions métier existantes, le stockage GED, les barèmes agence et les techniciens RH avant la mise en service. Codex n'a exécuté aucun déploiement, commit, push ou changement de base persistante.

## N. Contre-vérification utilisateur

Procédure à effectuer personnellement par le responsable du projet : créer un diagnostic et vérifier sa page dédiée ; affecter un technicien et accepter les conditions tarifaires ; ouvrir D03, saisir un constat avec cause et préconisations, enregistrer un brouillon puis rouvrir le dossier ; finaliser, construire et modifier un chiffrage, l'émettre, consulter/imprimer/télécharger le PDF ; refuser un devis sans OR puis accepter un autre et contrôler l'OR et son bilan technique ; enfin clôturer un diagnostic distinct sans réparation et vérifier sa facture si le diagnostic est payant. Cette procédure n'a pas été exécutée par Codex.

## O. Réserves et limitations

Aucune vérification visuelle ni recette fonctionnelle au navigateur n'a été effectuée, conformément à la mission. Le test WSS/TLS utilise un proxy temporaire distinct de Nginx ; la configuration Nginx réelle demeure à vérifier lors de la recette du responsable. Les documents historiques ne sont pas régénérés. L'exécution du script global de toutes les intégrations conditionnelles est hors périmètre : son compteur 110 est périmé (inventaire réel 119) et il inclut des cas de recette interdits par cette mission. Les suites techniques directement touchées sont distinguées dans la section K.
