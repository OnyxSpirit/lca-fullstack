# Rapport final consolidé — CORRECTIF-URGENT-PRESENTATION-ERP-LCA-01

Date de clôture technique : 11 décembre 2026. Périmètre : **12 exigences LCA-01 à LCA-12 et 44 scénarios T-LCA-01 à T-LCA-44**. Les 88 exigences comptables et les 33 exigences de vente multivéhicule antérieures sont préservées ; leurs rapports et preuves ne sont pas réécrits.

## A. Synthèse exécutive

Les défauts applicatifs démontrés ont été corrigés : sélection des comptes centraux de règlement alignée sur les contraintes réelles de trésorerie ; aperçu TTC des trois VIN ; rejeu sûr et erreur explicite des réceptions fournisseur ; devis automobile obsolète neutralisé côté API et interface ; date de préparation du brouillon pro forma ; destinataires de notifications titulaires d'un rôle système ; compteur non lu cohérent avec la liste. Les mécanismes existants de marques documentaires, archives et transitions commerciales ont été conservés après inspection ciblée.

La qualification a utilisé le conteneur isolé Node **22.23.5**, MySQL **8.4.11** et la base fictive `lca_multi_api_20261210` au niveau de migration **185**. Les tests ajoutés ont réellement exercé API/MySQL, vrais PDF relus avec `pdftotext`, flux de trésorerie, Socket.IO et **WSS derrière Nginx/TLS**. Frontend et backend ont passé le typage et le build de production. Aucune migration nouvelle n'a été nécessaire.

**Réserve majeure :** le VPS n'a pas été accessible ni modifié. Les causes exactes des cachets refusés, des deux archives de factures absentes et de la visibilité des notifications historiques sur `erp.berox.tech` requièrent les contrôles en lecture seule et la vérification après déploiement décrits dans le [guide VPS](guide-deploiement-verification-vps.md). La correction des destinataires ne reconstitue pas rétroactivement les notifications anciennes. Les résultats locaux n'établissent donc pas que le VPS est prêt pour la présentation.

## B. Matrice des 12 exigences

| Réf. | Cause racine / constat | Correction et preuve technique | État local | État VPS et réserve |
|---|---|---|---|---|
| LCA-01 | Le message exact est produit quand le cachet par défaut ne figure pas parmi les candidats : politique, activation, agence, type documentaire, rôle, permission `stamp.use` ou version. Il apparaît avant lecture du fichier. Cause précise VPS inconnue. | Résolveur commun préservé ; cachet actif et signature de l'émetteur réellement utilisés dans PDF SAV, Magasin et reçu ; cachet désactivé refusé 409 sans mouvement de stock. | **Partiellement corrigée** : chaîne locale conforme, aucun défaut applicatif commun prouvé. | **À diagnostiquer sur VPS** : métadonnées, rôles effectifs, volume, hash et droits, sans recréation automatique. |
| LCA-02 | Le sélecteur des factures centrales ne reprenait pas tous les critères du mouvement automatique : compatibilité moyen/type, exclusion caisses SAV/Magasin et transit. Configuration VPS non connue. | Reprise des prédicats `centralAccountSql`/`compatibleAccountSql`, motif explicite si vide ; API/MySQL espèces et virement, paiements réels 1 000 FCFA chacun, reçus PDF et rejeu idempotent. | **Corrigée et qualifiée techniquement.** | Correspondances et comptes actifs à vérifier sur VPS ; aucune donnée de trésorerie réelle modifiée. |
| LCA-03 | L'aperçu par VIN affichait le montant HT comme TTC lorsque la saisie était HT et que la TVA était due. | Calcul TVA selon régime et mode ; test React de trois VIN et test API/MySQL : 41 500 000 HT + 7 843 500 TVA = **49 343 500 FCFA TTC**, avec 17 835 000, 17 835 000 et 13 673 500 par VIN. | **Corrigée et qualifiée techniquement.** | Build frontend effectif et chiffres à contrôler sur VPS. |
| LCA-04 | Cause précise VPS inconnue ; les marques obligatoires peuvent bloquer avant transaction de stock. L'interface changeait la clé d'idempotence à chaque tentative et ne gardait pas l'erreur dans le formulaire. | Clé stable par charge identique, contrôle du reliquat et message inline ; API/MySQL : huit pièces intégrales puis 3+5, stock +16, trois archives PDF, trois mouvements, rejeux sans doublon ; cachet invalide refuse avant stock. | **Corrigée et qualifiée techniquement** pour ces mécanismes. | Commande réelle de huit filtres et politique documentaire à vérifier sur VPS. |
| LCA-05 | Le circuit de devis SAV global existe ; blocage VPS possiblement lié aux marques, sans preuve d'une erreur du moteur de groupement. | Test de **trois** véhicules externes : une réception, un devis signé archivé, PDF contenant les trois véhicules, acceptation et trois OR distincts. Suite SAV groupée de deux véhicules jusqu'à facture/règlements également réussie. | **Déjà conforme avec preuve** dans l'isolat. | Émission sur le dossier Work dépend des marques/configuration du VPS. |
| LCA-06 | Ancien devis automobile encore référencé dans des routes et le CRM, malgré la décision métier. | POST/PATCH/validation/annulation devis automobile et conversions devis→vente/pro forma répondent 410 ; navigation et actions actives masquées ; vente directe et pro forma conservées ; données, GET/PDF historiques préservés. Six refus API/MySQL testés. | **Corrigée et qualifiée techniquement.** | Vérifier le nouveau build frontend et les routes après déploiement ; devis SAV/Magasin préservés. |
| LCA-07 | Libellés commerciaux obsolètes et valeurs techniques visibles sur les écrans ciblés. | « Ventes & Pro formas », « Offre / Pro forma », badges vente français, pagination notifications 10/20/50/100. Typage/build réussis. | **Partiellement corrigée** : points ciblés corrigés, pas de recette visuelle manuelle ni qualification de chaque écran. | Vérification Work des libellés après déploiement. |
| LCA-08 | Le PDF d'un brouillon utilisait le libellé « Émission » avec `created_at`. | PDF brouillon : « Préparation » ; liste : colonne « Création » ; vrai PDF généré et relu avec `pdftotext`, sans « Émission » ; pro forma émise 2+1 convertie via API/MySQL. | **Corrigée et qualifiée techniquement.** | Contrôle Work des brouillons historiques et émis sur VPS. |
| LCA-09 | Une facture est autorisée par le workflow existant alors que la vente est `reserved` ; cette transition n'a pas été redéfinie arbitrairement. Le refus de confirmation Work peut venir des marques ou du statut véhicule. | Inspection des gardes : confirmation vérifie chaque réservation/VIN, puis archive la commande ; facture/livraison conservent leurs règles. Badges clarifiés. | **Partiellement corrigée** : cause exacte de la vente VPS non démontrée. | Lire statut vente, VIN, réservations, facture et archive ; vérifier transition et action réellement effectuée. |
| LCA-10 | État métier et archive PDF sont distincts ; une émission peut laisser `MISSING_RECORD` si l'archivage échoue. Cause des deux factures VPS inconnue. | Route existante de reprise d'archive canonique conservée ; test réel d'une reprise de reçu manquant : vrai PDF, second appel `created:false`, solde/règlements/mouvements inchangés. Test de reprise facture existant avec injection d'échec prouve absence d'écriture financière. | **Partiellement corrigée** : reprise facture testée en simulation, pas sur les deux factures VPS. | Diagnostiquer `FAC-LCABZV-2026-000001/000002` ; reprendre uniquement si `MISSING_RECORD` et marques valides. |
| LCA-11 | `notifyPermissions` et `persistUserNotification` excluaient les utilisateurs dont le droit effectif venait d'un rôle système ; le compteur distinct de la liste pouvait diverger. WSS VPS non vérifié. | Résolution dynamique par agence sans codage du nom Super Admin ; test MySQL/API du destinataire système, cloisonnement, compteur et non-duplication ; notification réellement transmise via WSS TLS/Nginx, puis récupérée par API après reconnexion. | **Corrigée et qualifiée techniquement** en isolat. | Déploiement, configuration proxy et nouveaux événements à vérifier sur VPS ; pas de rétrocréation historique. |
| LCA-12 | Écart de version/configuration/volumes VPS possible, sans accès pour déterminer lequel. | Dockerfiles, Compose, Nginx et proxy hôte examinés ; build prod Node 22, MySQL 8.4, TLS/WSS local ; guide de diagnostic non destructif. | **Partiellement corrigée** : environnement représentatif, sans parité complète des volumes/données VPS. | Validation effective du commit/image, migrations, TLS, WSS, GED et parcours Work requise. |

## C. Matrice des 44 scénarios techniques

**Environnement abrégé :** `I` = conteneur isolé Node 22/MySQL 8.4, données fictives ; `F` = frontend React automatisé ; `P` = vrais PDF relus ; `W` = Nginx/TLS/WSS isolé ; `H` = preuve historique du rapport vente multivéhicule, toujours applicable aux composants non retouchés. « Partiel » signifie que le scénario intégral n'a pas été prouvé ; il n'est pas compté réussi.

| Réf. | Résultat exact, suite / précondition / limite |
|---|---|
| T-LCA-01 | **Réussi I/P** — `urgent-supplier-receipts-mysql` et `urgent-sav-three-vehicle-quote-mysql` : signature et cachet actifs autorisés, snapshots/PDF archivés. |
| T-LCA-02 | **Réussi I** — `urgent-supplier-receipts-mysql` : cachet désactivé → 409 explicite, quantité reçue inchangée. |
| T-LCA-03 | **Réussi I/P** — `multi-vehicle-proforma-conversion-mysql` : pro forma émise 2+1, archive GED produite ; marques fictives préconfigurées dans l'isolat. |
| T-LCA-04 | **Réussi I/P** — `sav-magasin-03-grouped-quote` : facture définitive SAV unique, PDF archivé puis relu. Factures VPS non testées. |
| T-LCA-05 | **Réussi I/P** — devis SAV signé et réception fournisseur Magasin signée/archivée ; `urgent-sav-three-vehicle-quote-mysql`, `urgent-supplier-receipts-mysql`. |
| T-LCA-06 | **Réussi I** — `urgent-payment-destinations-mysql` : compte central `CASH` proposé, paiement API enregistré. |
| T-LCA-07 | **Réussi I** — même suite : compte `BANK` mappé proposé, virement API avec référence enregistré. |
| T-LCA-08 | **Réussi I** — même suite : exclusion banque pour espèces et carte sans flux ; prédicats service/transit identiques à l'exécution du mouvement. |
| T-LCA-09 | **Réussi I/P** — deux règlements réels de 1 000 FCFA, deux reçus GED, solde −2 000, rejeux 200 sans seconde ligne. |
| T-LCA-10 | **Réussi F/I** — `urgent-sale-multi-preview.behavior` et `urgent-sale-exact-total-mysql` : 49 343 500 FCFA TTC à 18,9 %. |
| T-LCA-11 | **Partiel F/I** — mêmes prix et totaux prouvés séparément en UI et API/MySQL ; aucune recette visuelle ni test navigateur de la même transaction. |
| T-LCA-12 | **Réussi H** — suite fiscale multivéhicule antérieure : remise de 0,03, TVA/arrondis au centime, avoir et remboursement ; moteur fiscal inchangé. |
| T-LCA-13 | **Réussi I** — `urgent-supplier-receipts-mysql` : huit pièces reçues, stock/mouvement et PDF. |
| T-LCA-14 | **Réussi I** — même suite : première réception de trois pièces puis reliquat de cinq, contrôlé par l'opération complémentaire. |
| T-LCA-15 | **Réussi I** — même suite : réception des cinq restantes, statut `received`, stock final +8 pour cette commande. |
| T-LCA-16 | **Réussi I** — même suite : mêmes clés rejouées → 200 et même réception ; dépassement du reliquat → 409. |
| T-LCA-17 | **Réussi I/P** — `urgent-sav-three-vehicle-quote-mysql` : un PDF global contenant trois immatriculations et une archive. |
| T-LCA-18 | **Réussi I** — même suite : acceptation 201 et trois OR distincts. |
| T-LCA-19 | **Réussi I** — `urgent-no-automotive-quotation-mysql` : six mutations/conversions automobiles → 410 ; routes front actives retirées. |
| T-LCA-20 | **Réussi I** — `urgent-sale-exact-total-mysql` : vente directe de trois VIN sans devis ; vente individuelle déjà qualifiée H. |
| T-LCA-21 | **Réussi H** — pro forma depuis vente de trois VIN et PDF relu dans le rapport multivéhicule ; code de ce flux non modifié. |
| T-LCA-22 | **Réussi I/P** — `multi-vehicle-proforma-conversion-mysql` : pro forma émise 2+1 reprise dans trois VIN, totaux identiques, double conversion refusée. |
| T-LCA-23 | **Réussi I/P, limite** — devis SAV global complet et devis Magasin émis/PDF dans `evolution-lca-sav-magasin-03-mysql`. Cette dernière suite échoue plus loin sur une collision de fixture `SERVICE_DIAGNOSTIC-16` dans une facturation SAV distincte ; son verdict global reste **échec**, voir réserves. |
| T-LCA-24 | **Partiel** — libellés ciblés et pagination modifiés, frontend typé/buildé ; pas de contrôle automatisé exhaustif des valeurs visibles. |
| T-LCA-25 | **Réussi I/P** — `urgent-proforma-dates-mysql` : PDF brouillon réel affiche « Préparation », pas « Émission » ; liste utilise « Création ». |
| T-LCA-26 | **Partiel** — gardes de réservation/confirmation/facturation inspectées ; état de la vente Work non disponible, pas de nouveau workflow imposé. |
| T-LCA-27 | **Réussi I** — cachet invalide → réception 409 avant stock ; état documentaire de facture manquante testé dans `ged-billing-recovery-lot3b` par injection d'échec. |
| T-LCA-28 | **Partiel I/P** — reprise réelle d'un reçu manquant réussie et idempotente ; route facture testée par injection/mocks, pas de facture VPS reprise. |
| T-LCA-29 | **Réussi I** — reprise du reçu : factures, solde, paiements et mouvements identiques avant/après ; test simulé facture sans écriture financière. |
| T-LCA-30 | **Réussi I/W** — `notifications-agency-rbac-mysql`, `urgent-notification-wss-mysql` : événement persisté en MySQL. |
| T-LCA-31 | **Réussi I** — `notifications-agency-rbac-mysql` : rôle système et rôle agence résolus par permissions effectives. |
| T-LCA-32 | **Réussi I** — destinataire habilité par rôle système reçoit sa notification et la lit via API. |
| T-LCA-33 | **Réussi I/W** — agence étrangère absente de la boîte et du flux Socket.IO ; permissions OWN/AGENCY. |
| T-LCA-34 | **Réussi I** — notification persistée consultée par `GET /api/notifications` sans socket ouvert. |
| T-LCA-35 | **Réussi W** — `urgent-notification-wss-mysql` via Nginx 39444/TLS CA dédiée : événement `notifications:created` reçu. |
| T-LCA-36 | **Réussi W/I** — reconnexion WSS puis récupération API de l'événement créé pendant la déconnexion. |
| T-LCA-37 | **Réussi I** — compteur `GET /api/notifications/unread-count` égal au compteur de liste avec événement groupé. |
| T-LCA-38 | **Réussi I** — même test : regroupement d'événement dans liste/compteur et clé idempotente MySQL sans doublon. |
| T-LCA-39 | **Partiel I/P** — vrais PDF/archives et fichiers dans GED isolée avec utilisateur Node ; montage/droits exacts du VPS non vérifiables. |
| T-LCA-40 | **Partiel I/H** — vente trois VIN, pro forma, facture, espèces/virement et livraisons qualifiés dans suites séparées ; pas de nouveau parcours unique complet sur la même vente. |
| T-LCA-41 | **Partiel I/H** — devis SAV → facture → règlements réussi dans `sav-magasin-03-grouped-quote`, réception Magasin réussie séparément ; suite SAV/Magasin plus large échoue sur collision de fixture. |
| T-LCA-42 | **Partiel I/H** — paiements, soldes et rejeux actuels réussis ; écritures équilibrées antérieurement prouvées sur schémas fictifs, pas de nouveau parcours comptable global. |
| T-LCA-43 | **Réussi H + contrôle actuel** — migration 185, 0 avertissement au bootstrap des tests ; bases fraîche/historique/rejeu/reprise qualifiées antérieurement, aucune nouvelle migration. |
| T-LCA-44 | **Partiel W** — configuration Nginx/TLS/WSS isolée testée ; `docker-compose.yml`, Dockerfiles et proxy hôte inspectés ; configuration réelle `erp.berox.tech` non accessible. |

Les suites urgentes citées comme réussies ont terminé **1/1, 0 échec, 0 SKIP** dans leur mode conditionnel, sauf la suite `evolution-lca-sav-magasin-03-mysql` explicitement signalée en échec. Les résultats historiques H ne sont pas comptés comme nouveaux tests de cette mission.

## D. Divergences local / VPS et causes démontrées

**Notifications.** Cause applicative démontrée : le filtre de destinataires ignorait les rôles système, bien que le lecteur API/RBAC accepte leurs permissions. La correction utilise `resolveAgencyActorAuthority` et vérifie la permission de l'événement et `notifications.view` dans l'agence ; aucune diffusion générale ni rôle codé en dur. Le WSS local avec TLS est bon. La présence, le contenu et la version du reverse proxy VPS, ainsi que les notifications déjà manquantes, restent inconnus.

**Signatures/cachets.** Le refus textuel observé par Work correspond au filtre de politique/candidat, non à l'absence démontrée du fichier. Une mauvaise politique, autorisation de rôle, agence, type ou version est plausible ; les valeurs VPS ne sont pas disponibles. Les fichiers et hashes doivent ensuite être contrôlés si le filtre réussit. Le résolveur automatique existant a été conservé pour tous les types documentaires ; aucun signataire manuel ni contournement de sécurité ajouté.

**Archives.** Les deux factures VPS totalisent 67 178 500 FCFA et sont déclarées émises sans PDF consultable. Aucune relation causale définitive avec les marques n'est démontrable hors VPS. L'état canonique `MISSING_RECORD` permet la reprise documentaire existante, tandis qu'un fichier manquant/hash incohérent impose un diagnostic. Le test isolé de reprise de reçu a démontré le caractère idempotent et l'absence d'effet financier ; les deux factures réelles n'ont pas été touchées.

**Encaissements.** Les critères du sélecteur central différaient de ceux du mouvement automatique. Après alignement, espèces et virement fonctionnent en MySQL isolé avec archive de reçu. Sur VPS, un flux actif peut néanmoins pointer vers un compte inactif, de mauvaise agence/devise/type ou vers une caisse de service ; le guide fournit les contrôles.

**Autres écarts.** Build frontend ancien, migration/code différents, `FRONTEND_URL`, montages `ged_data`/`uploads_data`, permissions du backend `node` et terminaison TLS/proxy sont à vérifier effectivement sur le VPS. Aucun de ces écarts n'est affirmé comme cause sans preuve VPS.

## E. Modifications et qualification

**Backend :** `billing.routes.ts`, `treasury-flow.service.ts` (sélecteur central), `notification.service.ts` et `notification.routes.ts` (destinataires/compteur), `commercial-document.ts` (date brouillon), `quotation.routes.ts`, `proforma.routes.ts`, `sale.routes.ts` (neutralisation devis automobile). **Frontend :** `SaleWizardModal.tsx`, `EditSaleVehiclesModal.tsx` (aperçu TTC), `SparePartsPage.tsx` (réception), `InvoicePaymentComponents.tsx`/`erpHooks.ts` (motif destination), `CrmPage.tsx`, `Sidebar.tsx`, `StatusBadge.tsx`, `ProformasPage.tsx`, `NotificationsPage.tsx`. Guide Work multivéhicule annoté pour la décision sans effacer son historique. Tests ciblés et script proxy isolé ajoutés sous `backend-node/test/` et `frontend/test/` ; l'assertion de lecture de code obsolète de `ged-billing-recovery-lot3b.test.ts` a été alignée sur l'autorisation d'encaissement actuelle, puis la suite a réussi **2/2, sans SKIP**. Aucune migration, modification du runner, des Dockerfiles ou des volumes.

**Contrôles effectués :** `git diff --check` sans erreur ; backend et frontend `tsc --noEmit` réussis ; build backend `tsc -p tsconfig.json` et build Vite production `VITE_API_URL=/api` réussis sous Node 22. Tests ciblés réels réussis : aperçu React, total vente API/MySQL, destinations et deux paiements, réceptions 8 et 3+5, devis SAV trois véhicules, SAV groupé jusqu'au règlement, pro forma 2+1 convertie, PDF brouillon, devis auto neutralisé, notifications MySQL/API/Socket.IO et WSS TLS, reprise du reçu. Les journaux TAP WSS sont conservés dans l'isolat sous `/tmp/lca-urgent-notification-wss-20261210/wss-notifications.tap` ; le proxy Nginx dédié a été arrêté par son script après test, sans toucher aux conteneurs.

**Échec conservé :** `evolution-lca-sav-magasin-03-mysql.integration.test.ts` a exécuté et validé ses étapes devis Magasin/PDF, réception, stock et reliquat, puis a échoué lors de la facturation concurrente d'un diagnostic distinct : deux réponses 500, clé unique `invoice_items.uq_invoice_item_source`, valeur `SERVICE_DIAGNOSTIC-16`. La copie fictive contenait déjà une ligne de facture `source_type='SERVICE_DIAGNOSTIC', source_id=16` attachée à une autre facture et sans `service_diagnostic_id` ; la suite utilise des IDs globaux incrémentaux. Ce conflit de fixture empêche de présenter la suite entière comme réussie et limite T-LCA-23/41. Aucun changement arbitraire de la contrainte ni suppression de cette ligne n'a été fait. Les suites SAV groupée et Magasin ciblées ci-dessus ont été exécutées séparément avec succès.

## F. Non-régressions et réserves

La vente individuelle et les 33 exigences multivéhicules conservent les preuves du rapport antérieur ; le nouveau test de vente directe trois VIN et la conversion pro forma 2+1 ont réussi. La livraison individuelle/groupée et la fiscalité au centime reposent sur leurs qualifications antérieures, les modules concernés n'ayant pas été modifiés. Les devis SAV (trois véhicules, trois OR) et Magasin (émission/PDF avant l'échec ultérieur) restent actifs. Les paiements centraux ont produit une seule ligne par clé, des reçus signés et un solde conforme. Les caisses de service/transit sont exclues du sélecteur central ; les circuits financiers SAV sont couverts par le test groupé réussi. RBAC agence/rôle système et cloisonnement inter-agences ont été exercés. Aucune donnée historique, facture VPS, écriture réelle ou migration exécutée n'a été modifiée.

| Réserve | Impact et suite nécessaire |
|---|---|
| R1 — cachets/signatures VPS | Bloque pro forma, facture, SAV/Magasin ou réception ; appliquer le diagnostic en lecture seule du guide, corriger uniquement le paramétrage/volume réellement fautif, puis refaire les émissions Work. |
| R2 — deux factures VPS sans PDF | Documents officiels indisponibles ; vérifier `archive_status`, puis utiliser l'action de reprise seulement pour `MISSING_RECORD` après R1 ; contrôler soldes et écritures inchangés. |
| R3 — notifications VPS | Correctif local qualifié mais version/proxy et nouveaux événements non vérifiés ; déployer, contrôler API et WSS avec deux comptes habilités ; ancien historique non recréé. |
| R4 — parcours intégrés T-LCA-40/41/42 et collision de fixture | Suites séparées réussies, preuve globale incomplète ; refaire les contrôles prioritaires Work sur VPS. La suite large SAV/Magasin garde un échec sur la base fictive contaminée. |
| R5 — confirmation commerciale de la vente Work | Cause précise inconnue ; lire statut/événements et refus documentaire avant toute modification de règle de transition. |
| R6 — parité environnement VPS | Commit/images, migrations, Nginx, TLS, GED, comptes de trésorerie et schémas comptables actifs à comparer après déploiement. |

## G. Verdict technique

**CORRECTIF URGENT ERP LCA — QUALIFICATION TECHNIQUE PARTIELLE — RÉSERVES RESTANTES À LEVER.**

Les corrections applicatives directement démontrées et réalisables localement sont en place ; leur qualification ciblée est réussie. Le statut partiel reflète l'absence de preuve VPS pour les blocages documentaires et les notifications, ainsi que les scénarios intégrés non clos et la suite large SAV/Magasin en échec. La validation pour la présentation exige le déploiement contrôlé et les vérifications prioritaires du guide ; elle n'est pas déclarée sur la base de ces tests locaux. Aucun commit, push, déploiement, recette fonctionnelle ou visuelle manuelle, ni intervention sur les données réelles n'a été effectué.
