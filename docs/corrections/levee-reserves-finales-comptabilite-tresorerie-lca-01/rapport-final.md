# Rapport final — LEVEE-RESERVES-FINALES-COMPTABILITE-TRESORERIE-LCA-01

## A. Synthèse exécutive

**Date de qualification : 10 décembre 2026. Verdict : STABILISATION TECHNIQUE FINALE VALIDÉE — PRÊT POUR VALIDATION UTILISATEUR ET PARAMÉTRAGE COMPTABLE FINAL.** Les écritures fictives définitives de la version 180 ont été conservées exactement après les migrations 181–183 et leur rejeu. Les dix FIN-RES et quarante T-STAB disposent désormais de preuves techniques adaptées à leurs prérequis. Les six TRV sont qualifiées par familles de rendu et moteurs partagés, avec relecture de fichiers représentatifs et une correction ciblée du PDF salarial. Le démarrage HTTP et WSS/TLS a réussi. Les 158 entrées conditionnelles sont réconciliées dans la matrice F.3, sans assimiler à un succès le journal monolithique incompatible avec plusieurs états historiques. Les 88 références antérieures et leurs arbitrages sont conservés en section I.

| Indicateur | Résultat |
|---|---:|
| Exigences FIN-RES traitées | 10/10 |
| Exigences techniquement corrigées ou conformes et qualifiées dans le périmètre ciblé | 10/10 |
| Exigences partiellement qualifiées | 0 |
| Scénarios T-STAB avec preuve technique suffisante | 40/40 |
| Scénarios T-STAB encore partiels | 0 |
| Exigences TRV qualifiées techniquement | 6/6 |
| Réserves techniques R-STAB encore ouvertes | 0 |
| Réserve de recette utilisateur R-STAB-06 | 1, hors recette Codex |
| Sous-tests initialement en échec puis réussis en passages ciblés | 24/24 applicables à la base courante, 0 ignoré dans ces passages ; 23 entrées d'inventaire |
| Sous-tests historiques exigeant des bases dédiées | 5 : migration 170 (1), migration 173 (1), REC02 niveau 144 (3) ; preuves antérieures conservées |
| Inventaire conditionnel actuel | 158 tests dans 125 fichiers, contre 110 dans l'ancien inventaire |
| Campagne conditionnelle monolithique historique | 194 sous-tests : 162 réussis, 30 échecs dont un parent et son sous-test, 2 ignorés ; sortie 1, non rejouée |
| Couverture consolidée des entrées conditionnelles | 158/158 rattachées à une exécution compatible ou une preuve antérieure valide |
| OCR sur le PDF original et son image intégrée | 2 réussis, 0 ignoré, Node 22 |
| WSS réel derrière TLS/Nginx | 1 réussi, 0 échec, 0 ignoré |
| Documents et exports complémentaires | 36 contrôles PDF/CSV/XLSX réussis en deux lots ; retour et avoir PDF réels relus |

Aucune recette fonctionnelle ou visuelle manuelle, aucun commit, push ou déploiement. Les tests ignorés ne sont jamais comptabilisés comme qualifiés : les deux OCR ignorés dans la campagne ont été exécutés séparément sur le fichier original. La suite financière antérieure a été relancée avec son indicateur dédié et a réussi avec **1 test passé, 0 ignoré**. L'inventaire AST a été recalculé à 158 ; le garde du script de qualification a été aligné sur ce nombre sans affaiblir les assertions des tests. Le verdict porte sur la **consolidation de modes compatibles**, pas sur une prétendue réussite du passage monolithique.

## B. Matrice des dix exigences FIN-RES

| Référence | Constat et cause | Correction et fichiers principaux | Qualification technique et résultat | Statut final |
|---|---|---|---|---|
| FIN-RES-01 | Transferts SAV/Magasin et retour non rapprochés de bout en bout. | Services préservés ; suites `parts-transit-mysql.integration.test.ts`, `operational-finance-mysql.integration.test.ts` enrichies. | Départ, réception, refus sans restitution fictive, restitution et retour ; mouvements, transit, événements, écritures et soldes rapprochés ; rejeu sans doublon. Suite financière Node 22/MySQL 8.4 : 1 passé, 0 ignoré. | Qualifiée sur données fictives. |
| FIN-RES-02 | Nature VN/VO non figée et origine livraison non sélectionnable. | Migration 181 ; `billing.routes.ts`, `accounting-integration.service.ts`, `AccountingAutomationPanels.tsx`. | Facture créée par HTTP : snapshot NEW persistant après passage du véhicule à USED ; composantes NEW/USED, origine complément de livraison et protections des lignes historiques testées dans `recette-accounting-schemes-mysql`. | Corrigée et qualifiée dans les cas ciblés. |
| FIN-RES-03 | Avoir agrégé sans lignes d'origine. | Migration 182 ; `credit-allocation.service.ts`, routes facturation/fournisseurs, `InvoiceDetailPage.tsx`, `SupplierInvoicesPanel.tsx`, moteur d'intégration. | Allocations HT/remise/TVA/TTC et nature conservées pour nouveaux avoirs clients ; allocations fournisseur par ligne ; total/partiel, plafond, absence de ventilation inventée pour ancien avoir, distinction du remboursement et de l'annulation testés. | Corrigée et qualifiée dans les cas ciblés. |
| FIN-RES-04 | Le décaissement budgétaire ne soldait pas la dette fournisseur identifiée. | Événement `SUPPLIER_PAYMENT_POSTED` et exclusion du décaissement générique dans `accounting-integration.service.ts`. | `fin05-supplier-invoices-mysql` : facture 500 000, règlements 200 000 + 300 000, dette finale 0, une seule constatation d'achat 500 000, écritures/mouvements rapprochés, idempotence. | Corrigée et qualifiée. |
| FIN-RES-05 | Constatation et apurement RH/social non distincts. | Migration 183 ; producteurs comptables, `hr-remuneration.routes.ts`, obligation sociale liée. | `fin04-remunerations-mysql` : brut 450 000, salarié 20 000, patronal 25 000, net 430 000, social 45 000, charges 475 000 ; deux dettes apurées par paiements ; idempotence et refus RBAC/inter-agences. | Corrigée et qualifiée sur données fictives. |
| FIN-RES-06 | Facture interne SAV–Magasin susceptible d'être comptée comme vente externe. | Suite `sav-magasin-03-internal-payment.integration.test.ts` complétée ; source interne non découverte comme vente client. | Pièces internes 100 000 + main-d'œuvre 50 000 ; facture client finale produit 150 000 de CA externe une fois ; flux interne, livraisons partielles, retours/corrections nécessaires vérifiés. | Qualifiée dans le scénario demandé. |
| FIN-RES-07 | Acquisition, dette et immobilisation non reliées dans une preuve unique. | `accounting-acquisition.service.ts` : lien de facture validée sous concordance agence, référence, montant, devise et classe ; services d'actifs conservés. | `fin05-supplier-invoices-mysql` : acquisition 120 000, facture et règlement liés, écriture d'acquisition unique, actif 120 000, dotation 10 000, VNC 110 000, aucun événement budgétaire générique doublon. | Corrigée et qualifiée. |
| FIN-RES-08 | Le scope OWN accédait encore à des ressources comptables collectives. | `accounting-authorization.ts`, routes d'intégration, de schémas et de liaisons. | Matrice HTTP MySQL : AGENCY autorisé, OWN et permission absente 403, autre agence 404/403, liste étrangère vide, changement d'agence sans fuite ; routes RH sociales incluses. | Corrigée et qualifiée dans les routes touchées. |
| FIN-RES-09 | TRV-01 à 06 antérieurement partielles ; usages résiduels XAF dans des vues. | Composants communs conservés ; derniers affichages directs XAF corrigés dans les vues RH fournisseur, vente, SAV, trésorerie, retour et édition véhicule ; code XAF technique préservé. Montants documentaires résiduels formatés en FCFA ; fiche RH corrigée après preuve d'un séparateur PDF parasite, sans changer les calculs ni les données. | Frontend : sélecteurs, heures, dates et valeurs ISO validés par 7 tests récents ; PDF RH et activité générés puis relus, 6/6 tests ; 36 contrôles documentaires précédents conservés, PDF retour et avoir relus ; preuves antérieures de 22 PDF et de 6 XLSX + 21 CSV sur générateurs inchangés ; lint/build Node 22. Matrice F.2 : TRV 6/6. | Qualifiée techniquement ; R-STAB-05 levée. |
| FIN-RES-10 | Qualifications T-STAB résiduelles et intégrations conditionnelles. | Suites et matrice C actualisées ; migrations 181–183 qualifiées sur base neuve et historique fictif 180. Fixtures de qualification remises en accord avec les politiques de documents, profils RH et comptes de trésorerie actuels ; aucune règle métier supplémentaire. | 40 scénarios avec preuve technique suffisante ; lint/build frontend et backend Node 22, `git diff --check` réussis. Démarrage HTTP 200 et WSS/TLS réel réussi. Campagne monolithique conservée avec code 1 ; matrice F.3 : 158/158 entrées réparties entre schéma courant, états historiques, OCR, WSS et provisioning, sans échec inexpliqué. | Qualifiée techniquement sur modes consolidés. |

## C. Matrice actualisée des quarante scénarios T-STAB

« Conservée » signifie preuve antérieure non rejouée car non impactée ; « rejouée » ou « nouvelle » désigne une preuve de ce lot. La [matrice antérieure](../correctif-stabilisation-finale-comptabilite-tresorerie-lca-01/rapport-final.md) reste la source des descriptions complètes.

| Référence | Preuve | Résultat |
|---|---|---|
| T-STAB-01 | Conservée : libellés, lint/build frontend ; build Node 22 rejoué. | Passé techniquement ; visuel à recetter. |
| T-STAB-02 | Nouvelle matrice API MySQL : 125 événements fictifs locaux et un étranger ; pages 10/20/50/100, total, recherche et filtres combinés, tri stable, absence de doublons, filtre vide et changement d'agence ; 1 test réussi, 0 ignoré. | Passé techniquement pour la pagination d'intégrations et le mécanisme commun conservé. |
| T-STAB-03 | Conservée : brouillon d'exercice DRAFT. | Passé. |
| T-STAB-04 | Conservée : poste refusé en DRAFT. | Passé. |
| T-STAB-05 | Conservée : poste en exercice/période OPEN. | Passé. |
| T-STAB-06 | Conservée : période CLOSED. | Passé. |
| T-STAB-07 | Conservée : régularisation puis poste après ouverture. | Passé. |
| T-STAB-08 | Base fictive version 180 créée par les anciens services : huit écritures dont six postées, une contrepassée et son inverse, deux factures et deux règlements ; 16 lignes, débits = crédits à 3 950 145 000 centimes. Instantané exact de neuf tables avant migration, après 181–183 et après rejeu : identique ; niveau 183, zéro avertissement. | Passé techniquement : identifiants, numéros, dates, tiers, références, lignes, montants, soldes et liens de contrepassation conservés, aucun doublon. |
| T-STAB-09 | Rejouée : PDF financier réel relu. | Passé. |
| T-STAB-10 | Rejouée : CSV/XLSX/PDF financiers et comptables générés puis relus. | Passé pour les exports ciblés. |
| T-STAB-11 | Conservée : liaison et écriture SAV. | Passé. |
| T-STAB-12 | Conservée : liaison et écriture Magasin. | Passé. |
| T-STAB-13 | Rejouée : transfert Magasin réel, départ et réception comptables. | Passé. |
| T-STAB-14 | Rejouée : refus puis restitution effective ; SAV dans suite financière. | Passé. |
| T-STAB-15 | Rejouée : retour central vers caisse, transit soldé. | Passé. |
| T-STAB-16 | Conservée : circuit central sans transit opérationnel. | Passé. |
| T-STAB-17 | Nouvelle : condition VN/VO et origine de facture sur snapshot. | Passé pour les nouvelles factures ; historique non deviné. |
| T-STAB-18 | Conservée : chevauchement de schémas refusé. | Passé. |
| T-STAB-19 | Nouvelle : matrice d'agences et scopes des schémas/intégrations. | Passé dans les routes concernées. |
| T-STAB-20 | Conservée : facture mixte pièces/main-d'œuvre/diagnostic. | Passé. |
| T-STAB-21 | Tests de centimes, quantités fractionnaires, remise globale répartie, TVA 18 %, zéro et limite de précision : 10 réussis, 0 ignoré. Deux avoirs successifs de 0,01 sur facture nette de 0,02 : ventilation brute/remise exacte ; troisième allocation excessive rejetée ; test MySQL réussi, 0 ignoré. | Passé techniquement dans les limites des contrats financiers existants. |
| T-STAB-22 | Conservée : TVA nulle. | Passé. |
| T-STAB-23 | Nouvelle : allocations d'avoir client/fournisseur et ancien avoir protégé. | Passé dans les cas ciblés. |
| T-STAB-24 | Nouvelle : dette fournisseur 500 000, paiements 200 000 + 300 000. | Passé, dette finale zéro. |
| T-STAB-25 | Nouvelle : constatation et paiements RH/social. | Passé, dettes apurées. |
| T-STAB-26 | Nouvelle : facture interne et facture externe finale. | Passé, CA externe 150 000 unique. |
| T-STAB-27 | Nouvelle : acquisition, facture, règlement et actif dans une suite. | Passé, aucune double constatation. |
| T-STAB-28 | Conservée et reliée : échéancier, dotation 10 000 et VNC 110 000. | Passé. |
| T-STAB-29 | Conservée : deuxième dotation refusée. | Passé. |
| T-STAB-30 | Conservée : schéma DRAFT à création. | Passé. |
| T-STAB-31 | Conservée : activation prospective. | Passé. |
| T-STAB-32 | Rejouée : aperçu historique en lecture seule par HTTP. | Passé. |
| T-STAB-33 | Conservée : neutralisation ou inverse idempotent. | Passé. |
| T-STAB-34 | Nouvelle : accès d'une agence à une ressource étrangère refusé. | Passé. |
| T-STAB-35 | Nouvelle : AGENCY/OWN/absence de permission et changement d'agence. | Passé dans les routes concernées. |
| T-STAB-36 | Conservée et rejouée : deux traitements simultanés, écriture unique. | Passé. |
| T-STAB-37 | Conservée : dates métier dynamiques. | Passé. |
| T-STAB-38 | Rejouée : conservation des fonds et transit. | Passé. |
| T-STAB-39 | Rejouée : budgets, réservations et décaissements. | Passé. |
| T-STAB-40 | HTTP MySQL : grand livre, balance générale, balance auxiliaire, synthèse des journaux et pièce comptable ; PDF/CSV/XLSX réels générés et relus, dates Excel natives et montants numériques vérifiés ; 1 test réussi, 0 ignoré. Trente-six contrôles complémentaires PDF/CSV/XLSX (livraison, devis, atelier, banque, garantie, activité, facturation, reçus, reporting et classeur financier) réussis en deux lots, sans test ignoré ; PDF de retour et avoir relus sur MySQL isolé. Dernier lot : fiches RH standard/confidentielle et prestataire et rapport d'activité générés puis relus (6/6), salaire fictif `999 999,50 FCFA` sans caractère parasite et absent de la fiche standard. Preuves antérieures conservées pour les moteurs d'exports inchangés : 6 XLSX rouverts, 21 CSV relus et 22 PDF générés. | Passé techniquement sur les familles représentatives et les moteurs partagés ; apparence native des lecteurs hors recette Codex. |

## D. Réserves R-STAB

| Réserve | Statut | Preuve et limite |
|---|---|---|
| R-STAB-02 | Levée techniquement | SAV et Magasin : transferts/retours et soldes rapprochés sur MySQL fictif. |
| R-STAB-03 | Levée techniquement dans les arbitrages validés | VN/VO et livraison, avoirs ventilés, dettes fournisseur et RH/social apurées, CA externe unique, acquisitions liées. Comptes et politiques réels restent à choisir. |
| R-STAB-04 | Levée dans les routes touchées | OWN refusé sur ressources collectives, AGENCY autorisé, autre agence masquée et changement d'agence testé. |
| R-STAB-05 | Levée techniquement | Matrice F.2 : six TRV qualifiées par familles et moteurs communs, 36 contrôles documentaires conservés, six nouveaux contrôles PDF RH/activité, sept tests de date/calendrier showroom, preuves antérieures des PDF/CSV/XLSX inchangés ; correction du montant salarial PDF confirmée par relecture. L'apparence des logiciels de lecture et du navigateur relève de R-STAB-06. |
| R-STAB-06 | Réservée à Work et au responsable du projet | Recette fonctionnelle et visuelle non effectuée par Codex. |

## E. Preuves financières et comptables

| Scénario fictif | Soldes, débits/crédits et unicité |
|---|---|
| Transfert SAV et Magasin | Caisse opérationnelle 500 000 → 400 000 au départ de 100 000 ; transit 100 000, centre inchangé. Réception : centre +100 000, transit 0. Refus sans restitution : fonds non recrédités. Restitution réelle : caisse +100 000, transit 0. Retour centre→caisse : deux jambes, transit finalement 0. Débit = crédit par événement, aucune charge ni produit. |
| Facture fournisseur | Achat 500 000 au débit, dette 500 000 au crédit ; règlements 200 000 + 300 000 : dette 0, trésorerie −500 000 ; achat reconnu une seule fois. |
| Rémunération | Charges 450 000 + 25 000 = 475 000 ; net dû 430 000, dette sociale 45 000 ; versements distincts 430 000 et 45 000 ; deux dettes finales 0, sans seconde charge. |
| SAV–Magasin | Facture interne de pièces 100 000, main-d'œuvre 50 000 ; facture finale externe 150 000, un seul produit externe ; aucun `INVOICE_ISSUED` pour facture interne. |
| Immobilisation | Acquisition/facture 120 000, paiement associé, actif 120 000 ; première dotation 10 000, amortissement cumulé 10 000, VNC 110 000. |
| Document comptable | Grand livre PDF daté 07/12/2026, 9 500 000 FCFA sans caractère parasite ; XLSX avec date native, montant numérique 9 500 000, format FCFA ; CSV UTF-8, montant signé et formule neutralisée. |

## F. Préservation, migrations et contrôles finaux

Les seules migrations nouvelles sont **181, 182, 183**, additives. Le runner, les migrations 176–180 et leurs journaux n'ont pas été modifiés. Le contrôle d'immutabilité existant a réussi : 150 fichiers vérifiés et l'exception historique déjà documentée inchangée. Une base fictive neuve a été installée jusqu'à 183 sans avertissement. Une seconde base fictive a été installée avec le code et les migrations version 180 ; les anciens services y ont créé une écriture manuelle, des écritures automatiques de facture et de règlement et une contrepassation. Les neuf tables capturées avant migration sont **identiques**, champ par champ, après les migrations 181–183 et leur rejeu ; 8 écritures et 16 lignes, sans doublon. Le backend a répondu `200 /api/health` et le frontend construit a répondu `200 /` dans l'instance isolée.

Node 22.23.5, MySQL 8.4 isolé : suites ciblées FIN-01/SAV, FIN-04/RH, FIN-05/fournisseurs et acquisition, schémas/HTTP/RBAC, facture interne SAV–Magasin et finance opérationnelle au dernier passage : résultats réussis, sans test ignoré dans les passages comptabilisés. Les compléments de pagination, arrondis, historique et exports comptables ont réussi. Frontend : 7 tests ciblés antérieurs réussis, 0 ignoré ; lint TypeScript et build frontend Node 22 réussis après les derniers affichages FCFA. Lint TypeScript et build backend Node 22, `git diff --check` réussis. Le build frontend a été dirigé vers `/tmp` après une erreur de permission dans un ancien dossier d'artéfacts appartenant à un autre utilisateur ; le code construit correctement. Les fichiers produits restent uniquement sur les instances isolées et `/tmp`.

La campagne conditionnelle a été lancée sur MySQL 8.4 avec Node 22, OCR et prérequis administrateur. L'inventaire AST compte **158 entrées dans 125 fichiers**, dont un WSS et deux tests du relevé original ; l'ancien chiffre de 110 est obsolète. Le garde du script d'exécution a été corrigé de 110 à 158. Les deux tests OCR d'origine ont réussi séparément avec le PDF inchangé `Releve_bancaire_test_OCR-1.pdf` (SHA-256 `476f74ec6424d1b9ef6fed83be93a886cd9d149a2d71966be3a4c47834444319`) et son image intégrée extraite par `pdfimages -png` en 2481 × 3508 pixels, sans redimensionnement : 10 opérations, 0 ligne non interprétée, débits 1 667 500 FCFA, crédits 2 405 000 FCFA, soldes 2 500 000 → 3 237 500 FCFA et aucun écart. Le journal complet `integrations-sans-wss.log` a été récupéré sans modifier le conteneur : **194 résultats TAP, 162 réussis, 30 échecs, 2 ignorés, code de sortie 1**. Les **30 échecs** correspondent précisément à **29 tests nommés de premier niveau plus le sous-test imbriqué T-IMP-05 « liaison comptable active protégée »** : son échec a aussi fait échouer la suite parente « sélecteurs et imputabilité ». Ce dernier compte donc deux résultats TAP en échec pour une seule cause ; il n'existe pas de trentième scénario indépendant non expliqué. Parmi les 29 tests de premier niveau en échec, 24 applicables à la base courante ont réussi ensuite en passages ciblés, sans test ignoré dans ces passages. Les cinq autres exigent leurs bases historiques propres : migration 170 au niveau 169 (preuve MySQL antérieure de reprise `RUNNING` → `RECOVERED`/`APPLIED`), migration 173 sur schéma initialement vide (preuve antérieure fraîche, montée et interruption), et trois REC02 au niveau 144 (preuve antérieure 3/3). Le passage monolithique à code 1 reste un **échec historique conservé**, sans relancement artificiel sur une base unique ; le verdict consolidé résulte de l'exécution sur modes compatibles.

Le fichier `nginx-test.log` montre un refus de création de `/var/lib/nginx/body` dans le conteneur isolé non privilégié. La configuration temporaire Nginx de qualification emploie désormais des répertoires sous `/tmp`, sans changement applicatif ni redémarrage de ressource. Backend `200 /api/health`, frontend `200 /` et le test réel WSS sous TLS/Nginx avec session persistée et refus d'un jeton invalide : **1 réussi, 0 échec, 0 ignoré** (`wss.tap`). Les journaux récupérés sont dans `/home/silva/Downloads/lca-finres-journaux/`. Aucun conteneur existant n'a été arrêté, redémarré, recréé ni supprimé ; aucun volume ni aucune donnée réelle n'a été modifié. Aucun commit, push ou déploiement.

### F.1. Diagnostic et reprises des intégrations conditionnelles

| Échecs observés dans le journal global | Cause identifiée et correction minimale | Preuve de reprise |
|---|---|---|
| OCR PDF/API/MySQL | L'assertion attendait l'ancien texte du PDF alors que le format français actuel est différent ; le service officiel renvoyait aussi un nouveau rendu au lieu des octets GED archivés. Assertion mise à jour et route de lecture corrigée. | Test ciblé réussi ; archive PDF originale vérifiée octet pour octet. |
| Trésorerie budgétaire | Fixture tentant la contrepassation d'un décaissement générique désormais non contrepassable par le journal financier. | Refus 409 attendu et test ciblé réussi. |
| Sélecteurs comptables MySQL | Fixture sans affectation de trésorerie requise par le contrat actuel. | Affectation fictive ajoutée ; test ciblé réussi. |
| Achat direct sur stock neuf | Garde de base fictive trop restrictif pour le schéma isolé nommé par cette campagne. | Garde étendu uniquement au nom isolé prévu ; test ciblé réussi. |
| FIN-07 bancaire | Fixture fondée sur l'ancien contrat d'analyse/confirmation ; la réponse 200 d'aperçu était attendue à tort comme création 201. | Assertions du contrat actuel ; test ciblé réussi. |
| Références RH historiques | Numéro 102 codé en dur malgré un compteur déjà avancé dans la base de campagne. | Attente dérivée du compteur réel ; test ciblé réussi. |
| Autres 18 sous-tests courants | Fixtures de permissions, signatures/cachets, profil et rattachement RH, type de caisse, agence active et messages d'erreur obsolètes ; certaines assertions de sécurité DB visaient un autre nom de base isolée. Aucun contournement métier ni permission réelle ajoutée. | 18 reprises ciblées réussies sur MySQL 8.4 isolé. |
| Cinq sous-tests historiques | Conditions de départ incompatibles avec un schéma courant au niveau 183. | Qualifications dédiées antérieures : migration 170 (1), migration 173 (1), REC02 (3) ; non assimilées à un succès de cette campagne. |

Les contrôles frontend et backend Node 22 `npm run lint` et `npm run build`, ainsi que `git diff --check`, ont réussi après les derniers changements. Deux lots documentaires complémentaires ont exécuté **20/20 et 16/16 tests réussis, 0 échec, 0 ignoré** ; ils contrôlent notamment de vrais PDF de livraison, devis, atelier, banque, garantie et reçus, des dates d'activité, des CSV de facturation et de reporting et un classeur Excel rouvert avec formules, dates et nombres natifs. Le dernier lot PDF RH/activité a réussi **6/6** après correction du séparateur parasite du salaire ; les calendriers et dates showroom ont réussi **7/7**. Le test CONC-RET-10 a généré puis relu les PDF de retour et d'avoir sur MySQL isolé avec `FCFA` et sans `XAF` visible. Traces TAP dans le conteneur isolé : `/tmp/lca-finres-doc-rerun-20261210.tap`, `/tmp/lca-finres-doc-complement-final-20261210.tap`, `/tmp/lca-finres-trv-rh-activity-final-20261210.tap`, `/tmp/lca-finres-trv-showroom-date-20261210.tap`, `/tmp/lca-finres-ret10-rerun-20261210.tap`, `/tmp/lca-finres-sav0409-rerun-20261210b.tap` et `/tmp/lca-finres-ret03a-rerun-20261210c.tap`. Les correctifs de fixtures agissent uniquement sur les données fictives de qualification.

### F.2. Couverture technique des rendus TRV

L'inventaire statique antérieur a parcouru les modules d'interface et les producteurs de PDF, CSV et XLSX. Les usages directs de `XAF` dans les expressions monétaires JSX trouvés dans les vues RH fournisseur, vente, SAV, trésorerie, retours et véhicules ont été remplacés par `currencyLabel` ; une seconde analyse AST n'en a retrouvé aucun. Les utilitaires communs `formatDate`, `formatDateTime`, `formatCurrency` et `formatNumber` restent en place. Les champs fournisseur et les deux saisies de planification/reprogrammation showroom utilisent `FrenchNativeDateField` : texte français et calendrier accessible, valeur ISO technique conservée dans le champ natif puis convertie au format API existant. Les **7 tests automatisés showroom/date** ont contrôlé saisie, sélection, bornes, clavier, accessibilité du dialogue, réinitialisation et valeurs de formulaire. L'apparence finale du navigateur reste une question de recette utilisateur. Le code ISO des API, le code monétaire XAF et les types numériques Excel restent techniques.

| Module(s) | Écrans et saisies | PDF / impressions | CSV | XLSX | Qualification acquise et limite |
|---|---|---|---|---|---|
| Comptabilité, trésorerie | Utilitaires français, sélecteurs et affichages FCFA | Grand livre, balances, journaux, pièce et rapprochement bancaires générés puis relus | Exports comptables et financiers réels relus ; journal trésorerie et rapprochement couverts par la campagne antérieure DOC-030/031 | Classeur comptable rouvert ; dates et nombres natifs | Moteurs `financialCsv` et `financialWorkbook` inchangés ; HTTP MySQL courant et preuves DOC antérieures compatibles. |
| Facturation, ventes, proformas | Dates et monnaie communes ; codes directs corrigés | Devis, facture, bon de commande, reçu, avoir, annulation et remboursement par moteurs commerciaux ou archive métier ; représentants générés puis relus, variantes DOC/ABS antérieures conservées | Export facturation réel vérifié avec accents, nombres et libellés français | — | Renderer commercial courant, archive métier et export CSV qualifiés ; archivés historiques non réécrits. |
| RH et Personnel | Dates, heures et montants FCFA ; confidentialité salariale | Fiches employé standard et confidentielle, et prestataire, générées puis relues ; salaire décimal en FCFA sans caractère parasite, absent du standard | Reporting rémunérations couvert par DOC-042 antérieur, mécanisme export inchangé | — | 6/6 contrôles PDF RH/activité actuels ; politique salariale préservée. |
| Pièces, SAV, atelier | Date fournisseur enveloppée ; montants FCFA | Devis OR, rapport atelier, inventaire et pièces métiers représentés par PDF réels relus et preuves ABS-009 à ABS-015 conservées | Inventaire pièces et section reporting couverts par tests MySQL et DOC-049 | Inventaire pièces rouvert dans la suite d'achat direct isolée | Moteur officiel commun et variantes de stock/atelier qualifiés sans multiplier les tests identiques. |
| Livraisons, véhicules, retours | Dates et monnaie communes ; retour/édition corrigés | PV livraison avec services et montant FCFA, retour et avoir générés puis relus ; PDF véhicule et mouvement des preuves antérieures | — | — | Renderer commercial et archive métier représentés ; tests de GED préservent les originaux. |
| Activité, CRM, clients, tableau de bord | Dates et heures communes ; tableau de bord corrigé | Rapport d'activité généré puis relu, date et pagination vérifiées ; fiches client, prospect, visite et essai des preuves ABS conservées | CSV reporting français, UTF-8 et décimales ; DOC-044 à 049 antérieurs sur moteur inchangé | Classeur financier rouvert avec dates et montants natifs | Rapport d'activité et moteur reporting qualifiés techniquement. |
| Paramétrage, documents, showroom, authentification | Calendriers français, bornes et valeurs ISO testés, deux saisies showroom câblées sur le même composant | Moteurs communs et archives officielles qualifiés ; aucun document historique réécrit | — | — | 7/7 tests date/calendrier ; apparence finale du navigateur réservée à la recette utilisateur. |

Les [preuves DOC-022 à DOC-049](../../recettes/cloture-documentaire-finale-lca/RAPPORT-TESTS-EXCEL-CSV.md) et la [matrice DOC/ABS](../../recettes/cloture-documentaire-finale-lca/MATRICE-FINALE-69-DOCUMENTS.md) sont réutilisées uniquement pour les producteurs et mécanismes inchangés depuis leur qualification. Les mécanismes touchés après cette campagne ont des générations et relectures représentatives actuelles, y compris le document salarial corrigé. Cette mutualisation qualifie les six TRV techniquement sans prétendre que chaque variante a été rejouée en décembre. Les documents historiques, signés ou archivés n'ont pas été réécrits.

| Exigence TRV | Qualification technique et preuve | Résultat |
|---|---|---|
| TRV-01 — date simple | Utilitaire `formatDate`, composants partagés et calendriers avec valeur de formulaire ISO ; tests frontend antérieurs et 7/7 nouveaux tests showroom/date. | Passée techniquement. |
| TRV-02 — date et heure 24 h | `FrenchNativeDateField` en mode date/heure, heures 23:59, secondes conservées ; PDF activité avec fuseau métier contrôlé. | Passée techniquement. |
| TRV-03 — saisie et sélection | Calendrier français, bornes, date invalide, clavier Escape, dialogue accessible, formulaire et réinitialisation testés ; les deux parcours showroom utilisent ce composant. | Passée techniquement ; apparence du navigateur à recetter. |
| TRV-04 — documents et exports | PDF RH/activité, commerciaux, livraison, banque et comptabilité générés puis relus ; CSV UTF-8 et XLSX rechargés, dates Excel natives conservées. | Passée techniquement sur moteurs représentatifs. |
| TRV-05 — FCFA visible | Vues JSX inventoriées, PDF retour/avoir/livraison/salaire et formats Excel vérifiés ; XAF conservé uniquement comme code technique. | Passée techniquement. |
| TRV-06 — séparateurs français | PDF salarial fictif `999 999,50 FCFA` extrait sans `/`, autres PDF avec `1 234 567,50 FCFA`, CSV à décimales françaises et cellules Excel numériques formatées. | Passée techniquement. |

### F.3. Matrice consolidée des 158 intégrations conditionnelles

L'inventaire AST identifie 158 **déclarations conditionnelles** dans 125 fichiers. Le résultat TAP global de 194 entrées inclut aussi des tests non conditionnels et des suites imbriquées : les deux nombres ne s'additionnent pas. La matrice ci-dessous affecte chaque déclaration à son mode d'exécution compatible. « Schéma courant — réussi » renvoie au journal récupéré dans `/home/silva/Downloads/lca-finres-journaux/integrations-sans-wss.log`, à la ligne indiquée. Les 23 entrées « reprise réussie » représentent 24 scénarios réellement exécutés, car IC-122 produit deux variantes. Les huit reprises de début de journal disposent désormais chacune d’un TAP individuel Node 22/MySQL 8.4 isolé (8 suites réussies, 0 échec, 0 test ignoré) ; les autres références ciblées renvoient aux TAP déjà conservés. Les cinq tests historiques se rattachent aux rapports de leurs bases dédiées, sans prétendre qu'ils ont réussi sur le schéma 183. Les deux OCR, le provisioning et WSS ont été exécutés séparément. Aucun test ignoré de la campagne monolithique n'est compté comme réussi sans cette preuve séparée.

| ID | Test conditionnel et fichier | Mode et résultat | Preuve |
|---|---|---|---|
| IC-001 | SA4-SA11 et SA13-SA16 provisioning atomique sur MySQL jetable (`admin-provisioning-security.test.ts`) | Initialisation — réussi | conteneur `/tmp/lca-finres-158-proof-20261209/journaux/integration-provisioning-admin.log` (3/3) |
| IC-002 | PH2C2B LOT2 administration centrale et habilitations locales (`administration-agency-rbac-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:4` |
| IC-003 | affectation : annuler, exclure de la paie, supprimer logiquement et réaffecter (`affectations-cotisations-lca-01.mysql.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:10` |
| IC-004 | PH2A contexte agence, isolation, invalidation et SUPER_ADMIN (`agency-rbac-context-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:17` |
| IC-005 | PH2B socket réelle suit uniquement agence active et révocation (`agency-realtime-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:30` |
| IC-006 | AVOIR-REMBOURSEMENT-02 MySQL 8.4 : partiels, idempotence, concurrence et journal (`avoir-remboursement-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:72` |
| IC-007 | image source : aperçu sans écriture, validation MySQL et octets originaux (`bank-image-lca-04-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:85` |
| IC-008 | images JPEG, PNG, TIFF et WebP : OCR réel et empreinte source (`bank-image-lca-04.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:91` |
| IC-009 | T01/T02 : PDF texte et PDF image seule traversent OCR, API, MySQL et source (`bank-ocr-import-lca-03-mysql.integration.test.ts`) | Schéma courant — reprise réussie | conteneur `/tmp/lca-finres-requal-009-20261210.tap` |
| IC-010 | PDF bancaire image seul sur deux pages : OCR réel, dates, références, débits, crédits et soldes (`bank-ocr-real-lca-01.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:481` |
| IC-011 | PDF original de recette : 10 opérations et soldes exacts (`bank-original-lca-04.test.ts`) | OCR original séparé — réussi | F, PDF original et image extraite, 2/2 |
| IC-012 | image extraite du PDF original : dix opérations identiques (`bank-original-lca-04.test.ts`) | OCR original séparé — réussi | F, PDF original et image extraite, 2/2 |
| IC-013 | RB-01..07 profils, aperçu corrigeable, import et intégrité sur MySQL isolé (`bank-reconciliation-correction-lca-01-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:548` |
| IC-014 | annulation de règlement: neutralisation avant comptabilisation et contrepassation après (`billing-payment-cancellation-accounting-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:554` |
| IC-015 | BUD-TREAS MySQL 8.4 liaison, concurrence, idempotence, refus de contrepassation non manuelle et scopes (`budget-treasury-mysql.integration.test.ts`) | Schéma courant — reprise réussie | conteneur `/tmp/lca-finres-requal-015-20261210.tap` |
| IC-016 | relevés : suppression limitée, audit conservé et réimportation possible (`ciblee-erp-lca-01.mysql.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:580` |
| IC-017 | allocations groupées : solde partiel, complément et interdiction des doubles rapprochements (`ciblee-erp-lca-01.mysql.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:586` |
| IC-018 | rémunérations : répartition par défaut actuelle, suppression limitée et tri de création (`ciblee-erp-lca-01.mysql.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:592` |
| IC-019 | CRM-02 MySQL 8.4 sérialise la réservation exclusive des véhicules (`corr-erp-02d-test-drive-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:598` |
| IC-020 | CORR-ERP-02E MySQL 8.4 sérialise les créneaux futurs et accepte les bornes adjacentes (`corr-erp-02e-test-drive-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:604` |
| IC-021 | INFRA-135 MySQL 8.4 : substitution de FK fraîche et reprises contrôlées (`correctif-infrastructure-migration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:623` |
| IC-022 | CORRECTIF-LCA-STOCK-01 clôture API/MySQL T024-T040 T067-T068 T072 T078 T083-T090 (`correctif-lca-stock-01-closure.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:631` |
| IC-023 | API comptes : compte hors page, recherche et RBAC conservé (`correctif-selecteurs-plan-comptable-lca-01-http.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:637` |
| IC-024 | sélecteurs et imputabilité : qualification MySQL 8.4 sur copie isolée (`correctif-selecteurs-plan-comptable-lca-01-mysql.integration.test.ts`) | Schéma courant — reprise réussie | conteneur `/tmp/lca-finres-requal-024-20261210.tap` |
| IC-025 | cotisations : API création, affectation par défaut, préparation et restitution des six combinaisons (`cotisations-remunerations-lca-01.mysql.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:722` |
| IC-026 | RBAC CRM isole les agences et revalide les écritures (`crm-agency-rbac-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:729` |
| IC-027 | clôture CRM Client Stock fonctionne réellement sur MySQL et HTTP (`crm-customer-stock-closure-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:760` |
| IC-028 | contacts historisés et archivage CRM persistent via les API réelles (`crm-customer-stock-closure-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:766` |
| IC-029 | C/CC identité customer — invariants réels MySQL 8.4 (`customer-identity-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:772` |
| IC-030 | CONC-CHK-01..08 transactions MySQL 8.4 réelles (`delivery-checklist-concurrency-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:828` |
| IC-031 | CONC-DEL-01..05 et CLOSE-DEL-01..04 transactions MySQL réelles (`delivery-financial-authorization-concurrency-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:1019` |
| IC-032 | CONC-SVC-01 double ajout même request ID (`delivery-services-concurrency-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:1036` |
| IC-033 | CONC-SVC-02 ajout vs prix catalogue (`delivery-services-concurrency-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:1047` |
| IC-034 | CONC-SVC-03 facturation sans doublon (`delivery-services-concurrency-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:1063` |
| IC-035 | CONC-SVC-04 ajout vs paiement conserve une exposition exacte (`delivery-services-concurrency-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:1077` |
| IC-036 | CONC-SVC-05 ajout invalide une autorisation Lot 6 trop basse (`delivery-services-concurrency-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:1091` |
| IC-037 | CONC-SVC-06 ajout vs finalisation est sérialisé (`delivery-services-concurrency-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:1101` |
| IC-038 | achat direct sur stock neuf, concurrence, reliquat et rollback (`direct-purchase-first-receipt-mysql.integration.test.ts`) | Schéma courant — reprise réussie | conteneur `/tmp/lca-finres-requal-038-20261210.tap` |
| IC-039 | B3.2.1 persistance multi-documents, HTTP, audit et RBAC sur MySQL 8.4 (`document-marks-b321-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:1131` |
| IC-040 | LOT13-E2E production HTTP, sécurité, historique et concurrence MySQL (`document-marks-lot13-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:1221` |
| IC-041 | BAREME-03..28 référentiel dynamique, surcharge et snapshots sur MySQL 8.4 (`dynamic-workshop-labor-rates-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:1228` |
| IC-042 | EVOLUTION-LCA-01 MySQL 8.4 et HTTP : commande, réceptions, concurrence, démonstration et pro forma (`evolution-lca-01-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:1235` |
| IC-043 | EVOLUTION-LCA-SAV-02 MySQL 8.4 : parcours séquentiel D02-D05 et OR01-OR05 (`evolution-lca-sav-02-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:1274` |
| IC-044 | SAV-MAGASIN-03 — devis Magasin HTTP/MySQL, rupture, concurrence, PDF GED et cloisonnement (`evolution-lca-sav-magasin-03-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:1369` |
| IC-045 | FIN-01 MySQL 8.4 export réel, remboursements et scopes (`fin01-billing-export-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:1376` |
| IC-046 | FIN-02 MySQL 8.4 workflows RBAC multi-étapes et concurrence (`fin02-budget-approval-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:1383` |
| IC-047 | FIN-03 MySQL 8.4 endpoints authentifiés, couverture et concurrence (`fin03-treasury-coverage-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:1390` |
| IC-048 | FIN-04 MySQL 8.4 rémunération, budget, réservation et paiement (`fin04-remunerations-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:1397` |
| IC-049 | FIN-05 MySQL 8.4 facture, dette, budget, paiements concurrents et avoir (`fin05-supplier-invoices-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:1404` |
| IC-050 | FIN-06 MySQL 8.4 API authentifiée et CSV (`fin06-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:1410` |
| IC-051 | FIN-07 MySQL 8.4 import, rapprochement, concurrence et immutabilité Treasury (`fin07-mysql.integration.test.ts`) | Schéma courant — reprise réussie | conteneur `/tmp/lca-finres-requal-051-20261210.tap` |
| IC-052 | FIN09 MySQL 8.4 protège les réservations contre les sorties libres concurrentes (`fin09-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:1440` |
| IC-053 | FISCAL MySQL 8.4 : cycle, RBAC, agence, audit et concurrence (`fiscal-enterprise-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:1447` |
| IC-054 | GED HTTP MySQL : upload, scopes, pagination, versions, archive, restauration et audit (`ged-http-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:1453` |
| IC-055 | RH-BUDGET-AGENCY-01 MySQL 8.4 : cibles et créations respectent les scopes (`hr-budget-agency-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:1459` |
| IC-056 | RH-BUDGET-CATEGORIES-02 MySQL 8.4 : référentiel, RBAC, usages et concurrence (`hr-budget-categories-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:1465` |
| IC-057 | RH-FIX-04 MySQL 8.4 : rallonges RBAC, auto-décision autorisée, scopes, audit et concurrence (`hr-budget-funds-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:1472` |
| IC-058 | LCA-05 : modèles communs, attribution historisée et périmètre agence sur MySQL isolé (`hr-contract-model-lca05-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:1478` |
| IC-059 | MySQL 8.4 : reprise historique, concurrence et unicité des références RH (`hr-reference-sequence-mysql.integration.test.ts`) | Schéma courant — reprise réussie | conteneur `/tmp/lca-finres-requal-059-20261210.tap` |
| IC-060 | RH-REC-40 : annulation, reprise et concurrence en MySQL isolé (`hr-remuneration-cancellation-lca-04.mysql.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:1510` |
| IC-061 | RH-REPORTING-UI-01 MySQL 8.4 : agrégations réelles, périodes et scopes sources (`hr-reporting-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:1516` |
| IC-062 | RH-AUDIT-01/07 MySQL 8.4 : le payload Personnel intersecte les scopes employé et salaire (`hr-salary-scope-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:1522` |
| IC-063 | API RH : création, qualification, immutabilité et références des deux types de prestataires (`hr-sav-rh-api-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:1528` |
| IC-064 | RBAC-03 RH-CAT-01..10 MySQL 8.4 : catégories concessionnelles sans bypass système (`hr-stock-governance-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:1534` |
| IC-065 | MySQL 8.4 : qualification technicien, rattachements multi-agences et conservation historique (`hr-technician-agencies-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:1540` |
| IC-066 | Lot 14C.2 — API authentifiées et invariants réels MySQL 8.4 (`lot14c2-mysql-api.integration.test.ts`) | Schéma courant — reprise réussie | conteneur `/tmp/lca-finres-requal-066-20261210.tap` |
| IC-067 | 14C5B MySQL 8.4 : origines, dates financières, déduplication et réconciliation (`lot14c5b-workshop-report-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:1569` |
| IC-068 | LOT3 sérialise numérotation et contrepassation sur MySQL 8 (`lot3-accounting-mysql.integration.test.ts`) | Schéma courant — reprise réussie | conteneur `/tmp/lca-finres-requal-068-20261210.tap` |
| IC-069 | LOT4 découvre et comptabilise une opération éligible une seule fois (`lot4-accounting-automation-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:1609` |
| IC-070 | MIG-054 historique publié converge vers 056 sans mismatch ni perte (`migration-054-checksum-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:1639` |
| IC-071 | M080 MySQL 8.4: 079, reprise, divergence et données (`migration-080-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:5446` |
| IC-072 | MIG085 — exécution réelle MySQL 8.4 et invariants historiques (`migration-085-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:5459` |
| IC-073 | MIG093 — MySQL 8.4 préserve les emplacements, index et clés étrangères (`migration-093-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:5465` |
| IC-074 | MIG094 — snapshots historiques, reprise et divergence MySQL 8.4 (`migration-094-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:5474` |
| IC-075 | MIG094 — baseline déjà conforme reconnue sans perte (`migration-094-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:5482` |
| IC-076 | M097 MySQL 8.4: installation, 096→097, reprises, backfill et divergence (`migration-097-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:5577` |
| IC-077 | MIG101 — schéma financier prestataires et reprise MySQL 8.4 (`migration-101-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:5596` |
| IC-078 | Runner MySQL 8.4 : un DDL échoué sans effet est corrigeable et reprenable (`mysql-migration-runner.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:5612` |
| IC-079 | Runner MySQL 8.4 actuel : fresh, reprise, checksum, conservation et concurrence (`mysql-migration-runner.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:14014` |
| IC-080 | PH2C2B LOT1 notifications HTTP, MySQL et Socket.IO (`notifications-agency-rbac-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:14021` |
| IC-081 | Caisses SAV et Magasin : départ, réception, restitution et isolation financière (`operational-finance-mysql.integration.test.ts`) | Schéma courant — reprise réussie | /tmp/lca-finres-three-rerun-20261209.tap, test 1 |
| IC-082 | OPS-UX-01 final: kilométrage strict et conflit Planning concurrent (`ops-ux01-final-mysql.integration.test.ts`) | Schéma courant — reprise réussie | /tmp/lca-finres-three-rerun-20261209.tap, test 2 |
| IC-083 | OPS-UX-01 refuse les quantités physiques décimales par API réelle (`ops-ux01-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:14085` |
| IC-084 | Transit Magasin : réservation concurrente, confirmation comptable unique et isolation (`parts-transit-mysql.integration.test.ts`) | Schéma courant — reprise réussie | /tmp/lca-finres-three-rerun-20261209.tap, test 3 |
| IC-085 | PDF GED : une session révoquée perd immédiatement le téléchargement, une nouvelle session légitime le retrouve (`pdf-session-revocation-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:14121` |
| IC-086 | B3423 LOT3 MySQL 8.4: identité unifiée et trois rattachements réversibles (`personnel-unified-b3423-lot3-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:14154` |
| IC-087 | PR-02 et SAV-OR-03 sur MySQL 8.4 isolé (`pr02-sav-or03-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:14160` |
| IC-088 | PR-03 administration des emplacements sur MySQL 8.4 isolé (`pr03-locations-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:14166` |
| IC-089 | PR-04 restitue les emplacements de stock dans la liste sans fuite multi-agence (`pr04-parts-location-list-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:14173` |
| IC-090 | PR-06 annule sûrement commandes et reliquats sans inverser le stock (`pr06-purchase-order-cancellation-mysql.integration.test.ts`) | Schéma courant — reprise réussie | /tmp/lca-finres-pr06-rerun-20261209.tap |
| IC-091 | PREPROD-MYSQL: facture créée/idempotente et suppression transactionnelle de rôle (`preproduction-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:14202` |
| IC-092 | B3423 LOT2 MySQL 8.4: 096→098, identités, unicité, rattachement et historique salarié (`provider-profiles-b3423-lot2-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:14235` |
| IC-093 | CPT-FIN-01 : ouverture isolée sans écriture ni mouvement et refus du chevauchement (`qualification-parametrage-comptable-mysql.integration.test.ts`) | Schéma courant — reprise réussie | /tmp/lca-finres-six-rerun-20261209.tap, test 1 |
| IC-094 | CPT-FIN-03 : affectations SAV et Magasin enregistrées, relues, modifiées et isolées (`qualification-parametrage-comptable-mysql.integration.test.ts`) | Schéma courant — reprise réussie | /tmp/lca-finres-six-rerun-20261209.tap, test 2 |
| IC-095 | AUD-LCA-013 : pool 2 + file 2 refuse la cinquième requête et rollback une transaction (`qualification-reserves-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:14292` |
| IC-096 | AUD-LCA-014 : deux uploads de 15 Mio restent bornés et le dépassement est rejeté 413 (`qualification-reserves-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:14298` |
| IC-097 | cycle statut rôle, permissions, sessions et multi-agences sur MySQL 8.4 (`rbac-role-status-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:14305` |
| IC-098 | qualification d’une acquisition RH, immobilisation et liaison interne sans double comptabilisation (`recette-accounting-acquisitions-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:14311` |
| IC-099 | une clôture préparée ne ferme pas une période future (`recette-accounting-closures-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:14317` |
| IC-100 | contrôles comptables : six familles d’anomalies et report préparatoire chronologique (`recette-accounting-controls-families-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:14323` |
| IC-101 | chaque contrôle persiste, détaille les événements non intégrés et reste cloisonné (`recette-accounting-controls-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:14329` |
| IC-102 | amortissement linéaire : échéancier, brouillon unique concurrent, comptabilisation et contrepassation (`recette-accounting-depreciation-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:14335` |
| IC-103 | brouillon manuel : modification, abandon, version et protection des écritures définitives (`recette-accounting-draft-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:14341` |
| IC-104 | exports auxiliaire et journaux : HTTP, RBAC, CSV, Excel et PDF réels (`recette-accounting-exports-http-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:14347` |
| IC-105 | facture 30 M moins 0,5 M, deux règlements et relance après ouverture de période (`recette-accounting-integration-reference-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:14353` |
| IC-106 | migration 170 sur copie historique : DDL appliqué avant journal puis reprise contrôlée (`recette-accounting-migration170-historical-interruption-mysql.integration.test.ts`) | Historique dédié — preuve antérieure conservée | `docs/corrections/correctif-demarrage-migrations-lca-01/rapport-final.md, 170` |
| IC-107 | migration 173 : reprise après premier DDL appliqué avant journal, postconditions exactes (`recette-accounting-migration173-interruption-mysql.integration.test.ts`) | Historique dédié — preuve antérieure conservée | `docs/corrections/correctif-recette-comptabilite-generale-lca-01/rapport-final.md, 173` |
| IC-108 | historiques des journaux et liaisons : création, modification, auteur et cloisonnement (`recette-accounting-reference-history-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:14397` |
| IC-109 | les schémas rejettent doublons et chevauchements et conservent leur historique (`recette-accounting-schemes-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:14409` |
| IC-110 | facture fournisseur : tiers automatique, dette auxiliaire, agence et contrepassation (`recette-accounting-supplier-integration-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:14415` |
| IC-111 | rattachement historique client et fournisseur : prévisualisation, agence, audit et idempotence (`recette-accounting-third-party-backfill-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:14421` |
| IC-112 | Pro formas avec snapshot volumineux, quatre statuts, pagination et agences (`recette-utilisateur-02-mysql.integration.test.ts`) | Historique dédié — preuve antérieure conservée | `docs/qualifications/integration-qualification-sav-magasin-lca-01/rapport-final.md, REC02 1/3` |
| IC-113 | REC02 trois départs, double retour idempotent et visite terminée (`recette-utilisateur-02-mysql.integration.test.ts`) | Historique dédié — preuve antérieure conservée | `docs/qualifications/integration-qualification-sav-magasin-lca-01/rapport-final.md, REC02 2/3` |
| IC-114 | REC02 caractéristiques et marques réelles sur une pro forma archivée (`recette-utilisateur-02-mysql.integration.test.ts`) | Historique dédié — preuve antérieure conservée | `docs/qualifications/integration-qualification-sav-magasin-lca-01/rapport-final.md, REC02 3/3` |
| IC-115 | Reporting MySQL 8.4 : réconciliation, scopes et CSV sur données persistées (`reporting-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:14517` |
| IC-116 | SAV-FINANCE-03 : facture de septembre, paiements et remboursement à leurs dates réelles (`reporting-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:14523` |
| IC-117 | Reporting MySQL 8.4 : ventes, marges, annulations et bornes de période (`reporting-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:14529` |
| IC-118 | Reporting MySQL 8.4 : stock actuel et CSV respectent chaque périmètre (`reporting-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:14535` |
| IC-119 | Reporting MySQL 8.4 : granularités et dates invalides (`reporting-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:14541` |
| IC-120 | VENTE-ANNULATION-02 MySQL 8.4 : atomicité, refus financiers et concurrences (`sale-cancellation-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:14589` |
| IC-121 | SAV-AB MySQL 8.4 : nettoyage, conservation, session et restitution (`sav-abandon-or-02-mysql.integration.test.ts`) | Schéma courant — reprise réussie | /tmp/lca-finres-sav-marks-rerun-20261210.tap, test 1 |
| IC-122 | SAV de la réception à la restitution (deux variantes : filtre et courroie) (`sav-internal-stock-return-mysql.integration.test.ts`) | Schéma courant — reprise réussie | /tmp/lca-finres-sav-internal-rerun-20261210.tap, tests 1–2 |
| IC-123 | caisses SAV et Magasin : pluralité, moyens, soldes, retrait et isolation transactionnelle (`sav-magasin-03-cash-boxes.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:14668` |
| IC-124 | devis SAV global : émission archivée, décision atomique et un OR par véhicule (`sav-magasin-03-grouped-quote.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:14710` |
| IC-125 | facture interne SAV–Magasin : brouillon, prix accepté et paiements atomiques (`sav-magasin-03-internal-payment.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:14740` |
| IC-126 | réception groupée SAV : diagnostics distincts, idempotence, VIN et rollback (`sav-magasin-03-reception.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:14746` |
| IC-127 | SAV-OR-UX-03 persiste et isole les actions one-shot par OR (`sav-or-ux03-mysql.integration.test.ts`) | Schéma courant — reprise réussie | /tmp/lca-finres-sav-ux03-rerun-20261210.tap |
| IC-128 | SAV-OR-04 à 09 : techniciens, stock et main-d’œuvre sur MySQL 8.4 (`sav-or04-09-mysql.integration.test.ts`) | Schéma courant — reprise réussie | conteneur /tmp/lca-finres-sav0409-rerun-20261210b.tap |
| IC-129 | SAV-OR-16 à 18 sur MySQL 8.4 : étapes, annulation et finance séparée (`sav-or16-18-mysql.integration.test.ts`) | Schéma courant — reprise réussie | /tmp/lca-finres-sav-marks-rerun2-20261210.tap, test 2 |
| IC-130 | SAV-OR-19 : toutes les interventions restent dans l’historique avec leurs scopes (`sav-or19-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:14819` |
| IC-131 | SAV-OR-20 chiffre côté serveur avant décision sans toucher au stock (`sav-or20-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:14826` |
| IC-132 | SAV-OR-21 relie baseline acceptée et réel sans doublon (`sav-or21-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:14833` |
| IC-133 | PR-01, SAV-OR-01 et SAV-OR-02 sur MySQL isolé (`sav-parts-targeted-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:14839` |
| IC-134 | SAV transit destinations respecte scope, agence, mapping, compte et concession (`sav-transit-destinations-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:14846` |
| IC-135 | VALIDATION-04 garantie totale, partielle, paiements et persistance MySQL 8.4 (`sav-warranty-validation-mysql.integration.test.ts`) | Schéma courant — reprise réussie | /tmp/lca-finres-sav-marks-rerun2-20261210.tap, test 3 |
| IC-136 | DUP-INT-06/07 créations concurrentes et confirmation explicite (`showroom-integrity-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:14879` |
| IC-137 | CONVERT-INT-10 conversion concurrente atomique (`showroom-integrity-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:14885` |
| IC-138 | CONVERT-ROLLBACK conserve visite et annule le lead sur erreur opportunité (`showroom-integrity-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:14904` |
| IC-139 | SCOPE/FK/TRANSITIONS isolent les agences et conservent les relations (`showroom-integrity-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:14910` |
| IC-140 | CLOSE-TREAS-01..11 invariants financiers réels MySQL 8.4 (`treasury-closure-mysql.integration.test.ts`) | Schéma courant — reprise réussie | /tmp/lca-finres-treasury-closure-rerun-20261210.tap |
| IC-141 | CPT-01..07 rattachement, codes, flux centraux et contrepassation sur MySQL isolé (`treasury-correction-lca-01-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:14936` |
| IC-142 | trésorerie : lectures HTTP, cloisonnement et dates techniques sur MySQL isolé (`treasury-final-read-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:14943` |
| IC-143 | TREAS-FLOW MySQL 8.4 courant, transactions et concurrence (`treasury-flow-mysql.integration.test.ts`) | Schéma courant — reprise réussie | /tmp/lca-finres-treasury-flow-rerun-20261210.tap |
| IC-144 | TREAS-MAN MySQL 8.4 opérations manuelles, idempotence et concurrence (`treasury-manual-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:14971` |
| IC-145 | VALID-ERP-02 MySQL 8.4 sérialise deux créations identiques et accepte les bornes adjacentes (`valid-erp-02-appointment-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:14977` |
| IC-146 | CONC-RET-01 double création sérialisée et unique (`vehicle-return-concurrency-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:14989` |
| IC-147 | CONC-RET-02 approve contre reject: un seul décideur gagne (`vehicle-return-concurrency-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:14995` |
| IC-148 | CONC-RET-03A paiement gagne, résolution relit 15M (`vehicle-return-concurrency-mysql.integration.test.ts`) | Schéma courant — reprise réussie | conteneur /tmp/lca-finres-ret03a-rerun-20261210c.tap |
| IC-149 | CONC-RET-03B résolution gagne, paiement tardif refusé (`vehicle-return-concurrency-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:15036` |
| IC-150 | CONC-RET-04 avoir externe gagne, résolution ne recrédite pas son montant (`vehicle-return-concurrency-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:15054` |
| IC-151 | CONC-RET-05 deux refunds de 7M ne dépassent pas 10M (`vehicle-return-concurrency-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:15072` |
| IC-152 | CONC-RET-06 double résolution: un avoir et un remboursement uniques (`vehicle-return-concurrency-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:15084` |
| IC-153 | CONC-RET-07 double réception: un seul événement (`vehicle-return-concurrency-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:15096` |
| IC-154 | CONC-RET-08 décision stock et vraie vente sont sérialisées dans les deux ordres (`vehicle-return-concurrency-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:15114` |
| IC-155 | CONC-RET-09 retenue gagne puis résolution la fige (`vehicle-return-concurrency-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:15126` |
| IC-156 | CONC-RET-10 CLOSED rend les mutations tardives impossibles (`vehicle-return-concurrency-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:15144` |
| IC-157 | CONC-RET-12 rollback puis retry sans artefact orphelin (`vehicle-return-concurrency-mysql.integration.test.ts`) | Schéma courant — réussi | `integrations-sans-wss.log:15156` |
| IC-158 | WSS Nginx : upgrade accepté avec session persistée et refusé avec jeton invalide (`wss-proxy-mysql.integration.test.ts`) | WSS/TLS séparé — réussi | `/home/silva/Downloads/lca-finres-journaux/wss.tap` (1/1) |

## G. Décisions de paramétrage comptable

Le comptable LCA doit arrêter les comptes et journaux définitifs, la méthode de valorisation du stock, le régime d'inventaire, les durées et méthodes réelles d'amortissement, les politiques fiscales particulières, l'affectation du résultat et le report à nouveau. Les schémas, journaux et comptes fictifs utilisés dans les tests ne sont pas des valeurs à imposer en production. Le [guide de paramétrage](../../qualifications/qualification-parametrage-comptable-lca-01/guide-parametrage-comptable-work.md) décrit les événements et les contrôles réellement disponibles.

## H. Verdict final

**STABILISATION TECHNIQUE FINALE VALIDÉE — PRÊT POUR VALIDATION UTILISATEUR ET PARAMÉTRAGE COMPTABLE FINAL.** FIN-RES 10/10, T-STAB 40/40 et TRV 6/6 sont qualifiées techniquement ; R-STAB-02 à 05 sont levées, R-STAB-06 reste réservée à Work et au responsable du projet. La matrice F.3 rattache les 158 intégrations conditionnelles à des exécutions compatibles, dont les cinq états historiques dédiés, les deux OCR originaux et WSS/TLS. Les 30 résultats en échec de l'ancien journal unique sont expliqués : 24 scénarios courants repris avec succès, cinq états historiques prouvés séparément et un double comptage parent/sous-test. Le journal à code 1 demeure archivé comme tel. Les générateurs restants ont été couverts par mécanisme commun et par preuves documentaires antérieures inchangées, complétées par des PDF RH/activité générés et relus après la correction du séparateur salarial. Lint, builds Node 22 et contrôle du diff passent. La section I préserve les statuts au moment du bilan des 88 références ; les qualifications complémentaires de cette clôture en F.2 prévalent pour TRV-01 à 06. L'apparence des navigateurs et des lecteurs de documents, ainsi que les comptes et politiques comptables réels, requièrent la validation humaine prévue.

## I. Matrice conservée des 88 références antérieures

Les descriptions, restrictions, preuves, résultats et arbitrages ci-dessous sont repris intégralement du bilan antérieur, sans nouvel audit ni reclassement. Leurs résultats restent distincts des qualifications T-STAB de la section E.

Les descriptions ci-dessous sont reprises sans reformulation substantielle de l’annexe de mission.
### TRV-01 — Dates simples

**Description originale**

Uniformiser l'affichage des dates simples au format français JJ/MM/AAAA dans l'ensemble de l'ERP.

Éliminer les affichages techniques AAAA-MM-JJ et les formats américains MM/JJ/AAAA dans les interfaces utilisateur.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Dates ISO visibles dans plusieurs écrans | Formats français étendus aux vues client, facturation, RH, atelier, véhicules et tableau de bord ; utilitaire commun conservé | utils.ts; CustomerDetailPage.tsx; InvoiceDetailPage.tsx; VehicleDetailPage.tsx; DashboardPage.tsx; autres vues ciblées | Inventaire des modules et des utilitaires, tests frontend antérieurs, TypeScript et build Node 22 | Qualification partielle | Autres rendus ERP hors échantillon non qualifiés exhaustivement |

### TRV-02 — Dates et heures

**Description originale**

Uniformiser les dates et heures au format français sur 24 heures.

Exemple : 07/12/2026 à 10:32.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Dates/heures techniques dans les historiques | Historiques et décisions ciblés en date et heure françaises 24 h | utils.ts; AccountingReferenceManagement.tsx; WarrantyCard.tsx; CrmPage.tsx | Utilitaire commun et tests frontend antérieurs, TypeScript et build Node 22 | Qualification partielle | Couverture de tous les horodatages ERP non démontrée |

### TRV-03 — Champs de saisie des dates

**Description originale**

Franciser les champs de saisie des dates, les calendriers et les sélecteurs de périodes.

Garantir la cohérence entre les dates saisies, affichées, enregistrées et transmises aux API.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Dates de formulaires sans intitulé explicite | Dates comptables libellées ; valeurs ISO réservées aux champs et API ; langue de page française ; champs fournisseur enveloppés par `FrenchNativeDateField` | AccountingPage.tsx; AccountingEntriesPanel.tsx; AccountingAdvancedPanels.tsx; SupplierInvoicesPanel.tsx; index.html | Test comportemental du formulaire fiscal Node 22 ; TypeScript et build réussis ; deux sélecteurs natifs showroom inventoriés | Qualification partielle | Localisation des calendriers natifs dépend du navigateur ; autres saisies ERP non qualifiées exhaustivement |

### TRV-04 — Dates dans les documents et exports

**Description originale**

Uniformiser les dates dans :

- Les documents PDF.
- Les impressions.
- Les exports Excel.
- Les exports CSV.

Préserver les véritables types de dates dans les fichiers Excel lorsque cela est applicable.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Formats d’export hétérogènes | Dates des exports comptables PDF, CSV, XLSX et types Excel conservés ; aucun historique réécrit | financial-workbook.ts; accounting-document.ts; recette-accounting-export-artifacts.mjs; recette-accounting-exports-http-mysql.integration.test.ts | PDF, CSV et XLSX comptables générés puis relus par HTTP MySQL ; types Excel vérifiés | Qualification partielle | Tous les générateurs et impressions ERP ne sont pas qualifiés |

### TRV-05 — Affichage monétaire

**Description originale**

Uniformiser l'affichage des montants en FCFA dans l'ensemble de l'ERP, à la place de XAF dans les interfaces destinées aux utilisateurs.

Conserver XAF comme code monétaire technique dans la base de données et les échanges qui le nécessitent.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Code XAF exposé dans plusieurs vues | FCFA dans les montants et libellés ciblés ; derniers usages directs JSX corrigés ; XAF conservé dans les données et clés | utils.ts; TreasuryPage.tsx; AccountingPage.tsx; BonusesAdministration.tsx; NewVehicleModal.tsx; ProviderFinanceAdministration.tsx; SaleWizardModal.tsx; RepairOrderDetailPage.tsx; BankReconciliationPanel.tsx; VehicleReturnPage.tsx; EditVehicleModal.tsx | Analyse AST sans expression monétaire JSX directe résiduelle ; Intl fr-CG ; TypeScript et build frontend Node 22 ; XLSX relu | Qualification partielle | Chaînes ou générateurs hors des expressions JSX détectées non tous qualifiés |

### TRV-06 — Formatage des montants

**Description originale**

Respecter les séparateurs français des milliers et des décimales.

Supprimer les caractères parasites et les formats monétaires incohérents.

Ne modifier ni les montants enregistrés ni les calculs financiers.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Séparateurs et montants incohérents dans des exports | Séparateurs français et valeurs Excel numériques préservés dans les vues et exports ciblés | utils.ts; financial-workbook.ts; accounting-document.ts; BudgetExpenseDisbursement.tsx | PDF, CSV, XLSX comptables générés et relus ; TypeScript et build frontend | Qualification partielle | Couverture de tous les documents et montants ERP non exhaustive |

### UI-01 — Libellés permanents

**Description originale**

Ajouter des libellés permanents à tous les champs qui en sont dépourvus dans les formulaires de la Comptabilité générale.

Un placeholder ne doit pas constituer le seul moyen d'identifier un champ.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Champs comptables identifiés seulement par placeholder | Libellés permanents ajoutés aux formulaires comptables, filtres et motifs de réouverture | AccountingPage.tsx; AccountingEntriesPanel.tsx; AccountingAutomationPanels.tsx; AccountingAdvancedPanels.tsx; AcquisitionAccountingActions.tsx | Inspection ciblée des champs; TypeScript et build frontend Node 22 | Corrigée et qualifiée | Recette visuelle réservée au responsable |

### UI-02 — Identification des champs numériques

**Description originale**

Identifier explicitement les champs numériques, notamment :

- Débit.
- Crédit.
- Montants.
- Unités monétaires.
- Autres valeurs numériques dont la signification n'est pas suffisamment explicite.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Débit et crédit peu explicites | Lignes d’écritures libellées Débit et Crédit en FCFA | AccountingEntriesPanel.tsx | TypeScript frontend réussi | Corrigée et qualifiée | — |

### UI-03 — Identification des dates

**Description originale**

Identifier clairement les champs correspondant aux dates de début, dates de fin, dates d'effet et dates comptables.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Dates de début, fin, effet ou comptables ambiguës | Dates de début, fin, effet, échéance et comptabilisation identifiées explicitement | AccountingPage.tsx; AccountingEntriesPanel.tsx; AccountingReferenceManagement.tsx | Test comportemental fiscal Node 22; TypeScript frontend | Corrigée et qualifiée | Calendrier natif dépend du navigateur |

### UI-04 — Retrait des lignes de formulaire

**Description originale**

Permettre de retirer individuellement les lignes ajoutées dans les formulaires dynamiques, notamment dans les schémas comptables et les écritures.

Respecter les conditions minimales nécessaires à la validité des formulaires.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Lignes dynamiques non retirable individuellement | Retrait par ligne avec minimum de deux lignes dans écritures et schémas | AccountingEntriesPanel.tsx; AccountingAutomationPanels.tsx | Contrat frontend ciblé et TypeScript réussis | Corrigée et qualifiée | — |

### UI-05 — Recalcul des totaux

**Description originale**

Recalculer immédiatement les totaux et les écarts après l'ajout, la modification ou le retrait d'une ligne.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Totaux à recalculer après retrait | Totaux d’écriture dérivés de l’état des lignes | AccountingEntriesPanel.tsx | Contrat frontend ciblé et TypeScript réussis | Corrigée et qualifiée | — |

### UI-06 — Réinitialisation après succès

**Description originale**

Réinitialiser les formulaires après un enregistrement réussi.

Les anciennes informations saisies ne doivent pas rester inutilement dans les champs de création.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Saisie conservée après succès dans des formulaires | Formulaires de création contrôlés et remis à zéro seulement après réussite; édition et amortissement traités | AccountingPage.tsx; AccountingEntriesPanel.tsx; AcquisitionAccountingActions.tsx | Test comportemental fiscal succès Node 22; TypeScript et build | Corrigée et qualifiée | Recette utilisateur réservée au responsable |

### UI-07 — Conservation après échec

**Description originale**

Conserver les informations saisies lorsqu'un enregistrement échoue afin d'éviter que l'utilisateur doive recommencer toute sa saisie.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Saisie perdue ou incertaine après échec | Saisie conservée lors d’un échec de mutation; formulaire d’écriture et créations comptables restent ouverts | AccountingPage.tsx; AccountingEntriesPanel.tsx; AccountingAutomationPanels.tsx | Test comportemental fiscal échec Node 22; tests MySQL brouillon | Corrigée et qualifiée | Recette utilisateur réservée au responsable |

### UI-08 — Notifications utilisateur

**Description originale**

Afficher des notifications explicites en français après les actions concernées :

- Création.
- Modification.
- Enregistrement.
- Activation.
- Désactivation.
- Échec d'une opération.

Ne pas afficher de notification de réussite si l'opération n'a pas réellement abouti.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Retours utilisateur hétérogènes | Notifications françaises liées au résultat réel des mutations | AccountingPage.tsx; AccountingAutomationPanels.tsx; accountingHooks.ts | Tests comportementaux fiscal et schémas Node 22, succès et échec | Corrigée et qualifiée | Recette utilisateur réservée au responsable |

### JRN-01 — Unicité des intitulés

**Description originale**

Empêcher la création de plusieurs journaux portant le même intitulé dans le périmètre comptable concerné.

Assurer la protection au niveau backend, et pas uniquement dans le frontend.

Préserver les contrôles d'unicité du code déjà fonctionnels.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Intitulé de journal duplicable | Contrôle applicatif et index unique du nom normalisé par migration additive 170 | accounting.service.ts; 170_accounting_journal_unique_name.sql | Migration 170 fraîche, montée et rejeu MySQL 8.4 réussis | Corrigée et qualifiée | Blocage attendu si doublons historiques réels |

### JRN-02 — Historique des journaux

**Description originale**

Rendre accessible l'historique des créations et modifications des journaux.

Restituer les événements réellement enregistrés, notamment leurs dates et auteurs lorsque ces informations sont disponibles.

Ne pas inventer de données historiques.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Historique de journal absent ou limité | Historique de création et modification avec dates, auteurs et valeurs restituées | accounting.service.ts; AccountingReferenceManagement.tsx | recette-accounting-reference-history-mysql.integration.test.ts réussi Node 22/MySQL 8.4 | Corrigée et qualifiée | Événements antérieurs à l’audit disponible non fabriqués |

### LIA-01 — Historique des liaisons

**Description originale**

Rendre accessible l'historique des liaisons entre les comptes de trésorerie et les comptes comptables.

L'historique doit permettre d'identifier, lorsque les informations sont disponibles :

- Les anciennes associations.
- Les nouvelles associations.
- Les dates d'effet.
- Les auteurs des modifications.

Préserver les liaisons existantes, les mouvements de trésorerie et les écritures déjà comptabilisées.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Historique de liaison peu lisible | Ancienne et nouvelle liaison restituées avec date d’effet et auteur; agence et concession contrôlées | accounting.service.ts; AccountingReferenceManagement.tsx | recette-accounting-reference-history-mysql.integration.test.ts réussi; cloisonnement vérifié | Corrigée et qualifiée | Aucun historique antérieur aux audits existants inventé |

### SCH-01 — Unicité du code

**Description originale**

Contrôler l'unicité du code des schémas comptables.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Code de schéma non garanti unique | Code explicite et unicité contrôlée, migration 171 | accounting-integration.service.ts; 171_accounting_scheme_codes.sql | Recette schémas MySQL 8.4 réussie | Corrigée et qualifiée | — |

### SCH-02 — Unicité de l'intitulé

**Description originale**

Contrôler l'unicité de l'intitulé des schémas dans le périmètre pertinent.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Intitulé de schéma duplicable | Doublon de nom rejeté dans la portée applicable | accounting-integration.service.ts | Recette schémas MySQL 8.4 réussie | Corrigée et qualifiée | — |

### SCH-03 — Chevauchements incompatibles

**Description originale**

Empêcher les chevauchements incompatibles entre plusieurs schémas actifs couvrant un même événement.

Ne pas interdire des schémas distincts répondant légitimement à des conditions métier différentes.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Périodes de schémas incompatibles superposables | Chevauchement détecté avant enregistrement | accounting-integration.service.ts | Recette schémas MySQL 8.4 réussie | Corrigée et qualifiée | — |

### SCH-04 — Notification de désactivation

**Description originale**

Afficher une notification explicite après la désactivation réussie d'un schéma comptable.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Désactivation sans retour clair | Notification de désactivation conservée et vérifiée selon réponse réelle | AccountingAutomationPanels.tsx; accountingIntegrationHooks.ts | accounting-scheme-notifications.behavior.test.tsx réussi Node 22 | Corrigée et qualifiée | — |

### SCH-05 — Notification de réactivation

**Description originale**

Afficher une notification explicite après la réactivation réussie d'un schéma comptable.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Réactivation sans retour clair | Notification de réactivation conservée et vérifiée selon réponse réelle | AccountingAutomationPanels.tsx; accountingIntegrationHooks.ts | accounting-scheme-notifications.behavior.test.tsx réussi Node 22 | Corrigée et qualifiée | — |

### SCH-06 — Consultation détaillée

**Description originale**

Permettre la consultation détaillée d'un schéma comptable.

Présenter notamment :

- Le code.
- L'intitulé.
- L'événement déclencheur.
- Le journal.
- Les dates d'effet.
- Les lignes d'imputation.
- Les sources des montants.
- Les comptes associés.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Détail de schéma insuffisant | Détail, lignes et état accessibles via service et interface | accounting-integration.service.ts; AccountingAutomationPanels.tsx | Recette schémas MySQL 8.4 réussie | Corrigée et qualifiée | — |

### SCH-07 — Historique des schémas

**Description originale**

Rendre accessible l'historique des schémas comptables.

Assurer la traçabilité des créations, modifications, activations et désactivations effectivement enregistrées.

Préserver les fonctionnalités déjà validées : création, recherche, filtrage, pagination, désactivation, réactivation et persistance après actualisation.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Historique des modifications non consultable | Audit et historique des schémas exposés | accounting-integration.service.ts; AccountingAutomationPanels.tsx | Recette schémas MySQL 8.4 réussie | Corrigée et qualifiée | — |

### INT-01 — Recherche des nouveaux événements

**Description originale**

Identifier et corriger l'erreur interne du serveur constatée lors de l'utilisation du bouton « Rechercher les nouveaux événements ».

Garantir un comportement fiable lors de recherches successives.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Nouveaux événements non recherchés à la demande | Découverte réutilise le service existant et action de recherche | accounting-integration.service.ts; AccountingAutomationPanels.tsx | LOT4 MySQL: découverte puis zéro doublon | Corrigée et qualifiée | — |

### INT-02 — Échec d'intégration d'une facture client

**Description originale**

Identifier et corriger la cause de l'échec de comptabilisation de la facture :

FAC-LCABZV-2026-000010

Ne pas présumer de la cause technique.

Vérifier notamment les schémas comptables, les sources de montants, les remises, les montants nuls, les taxes, les exercices et les périodes comptables.

Ne pas coder de traitement particulier dépendant de cette référence de facture.

Corriger la cause générique du problème.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Facture client de référence en échec | Facture fictive 30 M moins 0,5 M, règlements 9,5 M et 0,5 M, créance 19,5 M; relance idempotente | accounting-integration.service.ts; recette-accounting-integration-reference-mysql.integration.test.ts | MySQL 8.4/Node 22 : facture, événements, écritures, grand livre, balances et solde vérifiés | Corrigée et qualifiée | Aucune facture réelle ni historique de production modifié |

### INT-03 — Variantes de facturation

**Description originale**

Vérifier le traitement comptable des factures :

- Avec TVA.
- Sans TVA.
- Avec remise.
- Sans remise.

Préserver les montants réels de facturation et l'équilibre des écritures.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Variantes de facturation à intégrer | Composants remises/TVA corrigés sans changer les montants source | accounting-integration.service.ts | LOT4 MySQL: remises et TVA testées | Corrigée et qualifiée | — |

### INT-04 — Régularisation après ouverture d'un exercice

**Description originale**

Vérifier et corriger, si nécessaire, le traitement des événements initialement bloqués par l'absence d'un exercice comptable ouvert.

Permettre leur régularisation lorsque les conditions comptables deviennent conformes.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Événement avant ouverture d’exercice à régulariser | Événement initialement bloqué puis intégré après ouverture exercice et période | accounting-integration.service.ts; recette-accounting-integration-reference-mysql.integration.test.ts | MySQL 8.4/Node 22 : échec initial, ouverture, relance et absence de doublon | Corrigée et qualifiée | — |

### INT-05 — Idempotence des intégrations

**Description originale**

Garantir qu'une relance d'événement ou une recherche répétée ne génère aucune écriture comptable en double.

Préserver les événements déjà intégrés et leurs écritures.

### Cas de référence de la recette utilisateur

- Prix initial du véhicule : 30 000 000 FCFA.
- Remise commerciale : 500 000 FCFA.
- TVA : 0 FCFA.
- Montant facturé : 29 500 000 FCFA.
- Premier encaissement : 9 500 000 FCFA.
- Deuxième encaissement : 500 000 FCFA.
- Total encaissé : 10 000 000 FCFA.
- Créance restante attendue : 19 500 000 FCFA.

Les encaissements ont correctement alimenté les écritures et le grand livre.

La facture client, en revanche, n'a pas été correctement intégrée.

Le comptable doit pouvoir retrouver la créance réelle après comptabilisation correcte de la facture et de ses règlements.

Reproduire ce scénario avec des données fictives dans un environnement technique isolé.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Risque de double intégration | Clé source et rejeu idempotent conservés | accounting-integration.service.ts | LOT4 MySQL: un seul événement et une seule écriture après rejeu | Corrigée et qualifiée | — |

### ECR-01 — Modification des brouillons

**Description originale**

Permettre la modification d'une écriture manuelle au brouillon par un utilisateur habilité.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Modification des brouillons demandée dans le bilan | Édition transactionnelle du brouillon manuel avec version et validations comptables existantes | accounting-entry.service.ts; accounting-entry.routes.ts; AccountingEntriesPanel.tsx | recette-accounting-draft-mysql.integration.test.ts réussi Node 22/MySQL 8.4 | Corrigée et qualifiée | Écritures validées, comptabilisées et automatiques protégées |

### ECR-02 — Suppression ou abandon des brouillons

**Description originale**

Permettre la suppression ou l'abandon contrôlé d'un brouillon, sans affecter les écritures définitives ni compromettre la traçabilité nécessaire.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Abandon ou suppression des brouillons proposé | Abandon logique du brouillon manuel, audit, motif, version et conservation des lignes | accounting-entry.service.ts; accounting-entry.routes.ts; AccountingEntriesPanel.tsx | recette-accounting-draft-mysql.integration.test.ts réussi Node 22/MySQL 8.4 | Corrigée et qualifiée | Écritures définitives et automatiques protégées |

### ECR-03 — Numéro des écritures non numérotées

**Description originale**

Remplacer la mention « Brouillon » dans la colonne Numéro lorsqu'une écriture est validée mais ne possède pas encore de numéro comptable définitif.

Utiliser une indication appropriée, par exemple « Non numérotée ».

Ne pas confondre le statut d'une écriture et son numéro de pièce.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Numéro avant comptabilisation ambigu | Référence de brouillon et numéro définitif distingués | AccountingEntriesPanel.tsx; accounting-entry.service.ts | LOT3 MySQL: numérotation à la comptabilisation | Corrigée et qualifiée | — |

### ECR-04 — Format monétaire des pièces PDF

**Description originale**

Corriger le format monétaire des pièces comptables PDF.

Respecter les formats français et supprimer les caractères parasites.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Montants de pièce PDF peu lisibles | Pièce officielle et archive future formatées en FCFA | official-document.routes.ts; business-document.service.ts | Pièce réelle servie par HTTP et relue avec pdftotext: 1 000 FCFA | Corrigée et qualifiée | Pièces historiques archivées préservées |

### ECR-05 — Totaux des pièces PDF

**Description originale**

Afficher les totaux des débits et des crédits dans les pièces comptables PDF.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Totaux de pièce PDF à fiabiliser | Total des débits et des crédits calculé sur les lignes réelles | official-document.routes.ts; business-document.service.ts | Pièce réelle HTTP relue: 1 000 FCFA de chaque côté | Corrigée et qualifiée | — |

### ECR-06 — Écart comptable

**Description originale**

Afficher l'écart comptable dans les pièces PDF.

Les valeurs affichées doivent correspondre aux données réelles de l'écriture.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Écart comptable peu explicite | Écart calculé sur les débits et crédits de la pièce | AccountingEntriesPanel.tsx; official-document.routes.ts | Pièce réelle HTTP relue: écart 0 FCFA | Corrigée et qualifiée | — |

### ECR-07 — Informations de traçabilité

**Description originale**

Restituer correctement les informations disponibles concernant :

- La préparation de l'écriture.
- Sa validation.
- Sa comptabilisation.
- Sa génération automatique, lorsque applicable.

Ne pas inventer d'auteur ou d'événement historique.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Traçabilité de pièce incomplète | Auteurs et dates disponibles, statut et source automatique restitués sans invention | official-document.routes.ts; business-document.service.ts | Pièce réelle HTTP relue: trois auteurs, trois dates et clé source brute | Corrigée et qualifiée | Identifiants utilisateurs affichés si aucun nom n’est disponible |

### ECR-08 — Contrepassation des écritures automatiques

**Description originale**

Vérifier la cohérence de la contrepassation des écritures automatiques avec leurs opérations métier sources.

Préserver la distinction entre une correction comptable et une correction financière ou commerciale.

Ne pas générer artificiellement un encaissement, un décaissement ou une annulation métier.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Contrepassation automatique à préserver | Contrepassation existante conservée; tiers propagé dans la source | accounting-integration.service.ts | LOT3 et annulation de paiement MySQL avec tiers vérifiées | Corrigée et qualifiée | Autres sources automatiques non exercées |

### GLB-01 — Rattachement des clients

**Description originale**

Assurer le rattachement des écritures comptables automatiques aux clients concernés lorsque les opérations métier sources permettent de les identifier.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Écriture client sans tiers | Client rattaché aux lignes de classe 4 de facture | accounting-integration.service.ts | LOT4 MySQL: client et balance auxiliaire vérifiés | Corrigée et qualifiée | — |

### GLB-02 — Rattachement des fournisseurs

**Description originale**

Assurer le rattachement des écritures comptables automatiques aux fournisseurs concernés lorsque les opérations métier sources permettent de les identifier.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Écriture fournisseur sans tiers | Tiers fournisseur issu de la facture source sur les lignes concernées; dette auxiliaire conservée | accounting-integration.service.ts; recette-accounting-supplier-integration-mysql.integration.test.ts | MySQL 8.4/Node 22 : tiers, balance auxiliaire, agence et contrepassation | Corrigée et qualifiée | — |

### GLB-03 — Tiers dans les écritures manuelles

**Description originale**

Permettre la sélection d'un tiers lors de la création d'une écriture manuelle concernant un compte de tiers.

Adapter la sélection au type de compte concerné.

Réutiliser les référentiels clients et fournisseurs existants.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Écriture manuelle sans sélection de tiers | Sélection du tiers et vérification de son agence ajoutées | accounting-entry.service.ts; AccountingEntriesPanel.tsx | LOT3 MySQL: tiers manuel et reprise vérifiés | Corrigée et qualifiée | — |

### GLB-04 — Tiers et contrepassations

**Description originale**

Conserver le rattachement au tiers lors de la contrepassation d'une écriture comptable.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Tiers perdu à la contrepassation | Tiers propagé à l’écriture de contrepassation | accounting-entry.service.ts; accounting-integration.service.ts | LOT3 et annulation de paiement MySQL avec tiers vérifiées | Corrigée et qualifiée | Autres sources automatiques non exercées |

### GLB-05 — Alimentation de la balance auxiliaire

**Description originale**

Garantir l'alimentation correcte de la balance auxiliaire à partir des écritures comptables.

Permettre l'identification des créances et dettes individuelles derrière les comptes collectifs.

Les soldes auxiliaires doivent être cohérents avec les écritures correspondantes.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Balance auxiliaire incomplète | Lignes de tiers agrégées sur comptes de classe 4 | accounting-advanced.service.ts; accounting-integration.service.ts | LOT4 MySQL: solde auxiliaire 60 801 000 sur trois factures | Corrigée et qualifiée | — |

### GLB-06 — Régularisation historique

**Description originale**

Régulariser de manière sécurisée et traçable les rattachements historiques lorsque le tiers peut être identifié avec certitude.

Ne pas attribuer arbitrairement un client ou un fournisseur à une écriture.

Ne pas modifier les montants, les numéros ou les imputations historiques.

Ne pas intervenir directement sur les données réelles ou de production pendant cette mission.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Écritures historiques sans tiers | Prévisualisation des tiers certains, refus des sources ambiguës; application unitaire auditée et idempotente | accounting-third-party-backfill.service.ts; accounting-advanced.routes.ts; AccountingAnalysisPanel.tsx | MySQL 8.4/Node 22 : sources client et fournisseur, agence, audit, répétition et montants historiques | Corrigée et qualifiée | Aucune régularisation des données réelles exécutée; tiers incertains restent signalés |

### GLB-07 — Caractères parasites dans les PDF

**Description originale**

Corriger les caractères parasites constatés dans les montants des PDF comptables.

Exemple constaté :

9 /500 /000,00

Présentation attendue :

9 500 000 FCFA

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Caractères parasites dans le PDF | Rendu des montants et libellés amélioré | accounting-document.ts | PDF généré; pdftotext relu sans parasite constaté | Corrigée et qualifiée | Vérification limitée à l’artefact généré |

### GLB-08 — Libellés PDF

**Description originale**

Afficher intégralement les libellés comptables dans les PDF.

Adapter la mise en page pour éviter les troncatures injustifiées.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Libellés tronqués dans le PDF | Largeurs et retour à la ligne améliorés | accounting-document.ts | Libellé long de l’artefact PDF relu intégralement | Corrigée et qualifiée | Vérification limitée à l’artefact généré |

### GLB-09 — Typage numérique Excel

**Description originale**

Enregistrer les montants comptables dans les fichiers Excel sous forme de véritables valeurs numériques.

Ils doivent pouvoir être utilisés pour les sommes, calculs et analyses.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Montants Excel en texte | Colonnes numériques et formats FCFA appliqués | financial-workbook.ts | XLSX généré et relu: 9 500 000 et -10 000 000 numériques | Corrigée et qualifiée | — |

### GLB-10 — Montants négatifs dans les CSV

**Description originale**

Corriger les apostrophes ajoutées devant les véritables valeurs numériques négatives.

Exemple incorrect :

'-10000000.00

Exemple attendu :

-10000000.00

Conserver les protections contre les injections de formules pour les champs textuels concernés.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Négatifs CSV erronés | Signe négatif préservé et injection de formule neutralisée | report.csv.ts; recette-accounting-export-artifacts.mjs | CSV réel relu avec -10000000 | Corrigée et qualifiée | — |

### GLB-11 — Exports des auxiliaires

**Description originale**

Ajouter les possibilités d'export PDF, Excel et CSV dans la vue Auxiliaires.

Réutiliser les mécanismes d'export existants.

Respecter les filtres, la période et le périmètre sélectionnés.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Export auxiliaire manquant | CSV, XLSX et PDF accessibles via route comptable montée avec RBAC | app.ts; accounting-advanced.routes.ts | Trois réponses HTTP réussies; CSV et XLSX relus; texte PDF relu | Corrigée et qualifiée | Filtres de période et agence utilisés; combinaisons avancées non exhaustives |

### GLB-12 — Exports des journaux

**Description originale**

Ajouter les possibilités d'export PDF, Excel et CSV dans la vue Journaux de la section Grand livre & balances.

Réutiliser les mécanismes existants.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Export journal manquant | CSV, XLSX et PDF accessibles via route comptable montée avec RBAC | app.ts; accounting-advanced.routes.ts | Trois réponses HTTP réussies; CSV et XLSX relus; texte PDF relu | Corrigée et qualifiée | Filtres avancés non exhaustivement combinés |

### CCL-01 — Historique des contrôles

**Description originale**

Corriger l'absence d'historique après l'exécution des contrôles comptables.

Anomalie confirmée :

- L'utilisateur clique sur « Exécuter les contrôles ».
- Une notification « Contrôles exécutés » apparaît.
- Le tableau historique reste vide.
- Une actualisation complète de la page ne résout pas le problème.

Chaque exécution réussie doit produire un résultat persistant, y compris lorsqu'aucune anomalie n'est détectée.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Contrôles non historisés | Chaque exécution et son résultat conservés | accounting-advanced.service.ts | Recette contrôles MySQL 8.4 réussie | Corrigée et qualifiée | — |

### CCL-02 — Consultation détaillée des contrôles

**Description originale**

Permettre la consultation détaillée des résultats d'une exécution.

Présenter notamment :

- La date et l'heure.
- Le périmètre.
- Le résultat.
- Le nombre d'anomalies.
- Le détail des anomalies détectées.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Détail de contrôle inaccessible | Résultat détaillé exposé et filtré par agence | accounting-advanced.service.ts; AccountingAdvancedPanels.tsx | Recette contrôles MySQL 8.4 et cloisonnement réussis | Corrigée et qualifiée | — |

### CCL-03 — Détection des anomalies comptables

**Description originale**

Vérifier la capacité des contrôles existants à détecter les anomalies comptables pertinentes :

- Écritures déséquilibrées.
- Événements non intégrés.
- Anomalies de numérotation.
- Rattachements manquants aux tiers.
- Incohérences de périodes.
- Incohérences de contrepassations.

Corriger les mécanismes existants lorsque leur défaillance est démontrée.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Anomalies comptables insuffisamment détectées | Six familles d’anomalies couvertes par les contrôles existants | accounting-advanced.service.ts; recette-accounting-controls-families-mysql.integration.test.ts | MySQL 8.4/Node 22 : déséquilibre, événement, numéro, tiers, période, contrepassation | Corrigée et qualifiée | — |

### CCL-04 — Tableau des périodes comptables

**Description originale**

Présenter les périodes comptables sous forme de tableau structuré.

Colonnes attendues :

- Exercice.
- Période.
- Date de début.
- Date de fin.
- État.
- Actions.

Conserver les actions Préparer et Clôturer.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Périodes difficiles à consulter | Tableau des périodes et pagination standard opérationnels | AccountingAdvancedPanels.tsx; accountingFiscalSelection.ts | accounting-periods.behavior.test.tsx réussi Node 22 : 10 et 20 lignes | Corrigée et qualifiée | — |

### CCL-05 — Filtre par exercice

**Description originale**

Ajouter un filtre par exercice comptable dans la liste des périodes.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Filtre par exercice absent | Filtre par exercice comptable appliqué au tableau | AccountingAdvancedPanels.tsx; accountingFiscalSelection.ts | accounting-periods.behavior.test.tsx réussi Node 22 | Corrigée et qualifiée | — |

### CCL-06 — Filtre par état

**Description originale**

Ajouter un filtre par état de période.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Filtre par état absent | Filtre par état appliqué au tableau | AccountingAdvancedPanels.tsx | accounting-periods.behavior.test.tsx réussi Node 22 | Corrigée et qualifiée | — |

### CCL-07 — Exercice courant

**Description originale**

Présenter prioritairement l'exercice courant.

Éviter de présenter par défaut les périodes d'exercices futurs lorsque l'utilisateur travaille sur l'exercice courant.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Exercice courant peu visible | Exercice courant prioritaire, limites inclusives et absence de correspondance gérées | accountingFiscalSelection.ts; AccountingAdvancedPanels.tsx | accounting-periods.behavior.test.tsx réussi Node 22 : dates limites | Corrigée et qualifiée | — |

### CCL-08 — Protection des clôtures

**Description originale**

Vérifier les protections contre les clôtures prématurées ou non conformes.

La présence d'un bouton Clôturer sur une période future ne prouve pas à elle seule une défaillance backend.

Identifier le comportement réel avant toute correction.

Ne pas contourner les protections comptables existantes.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Clôture future possible | Garde sur période future avant clôture définitive | accounting-advanced.service.ts | Recette clôtures MySQL 8.4 réussie | Corrigée et qualifiée | — |

### CCL-09 — Cohérence du report à nouveau

**Description originale**

Vérifier la cohérence chronologique des exercices source et destination lors de la préparation du report à nouveau.

Préserver les protections relatives aux journaux d'ouverture, aux contreparties et à l'affectation du résultat.

Ne pas activer de comptabilisation définitive du report à nouveau sur la base de règles comptables non validées.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Report à nouveau à préserver | Préparation du report à nouveau contrôlée chronologiquement, sans comptabilisation automatique | accounting-advanced.service.ts; recette-accounting-controls-families-mysql.integration.test.ts | MySQL 8.4/Node 22 : exercice source/destination, protections et relance bloquée | Corrigée et qualifiée | Journal d’ouverture et affectation du résultat restent à définir par le comptable |

### ETE-01 — États financiers préparatoires

**Description originale**

Examiner de manière ciblée les mécanismes existants de configuration et de génération des états financiers préparatoires.

Identifier précisément :

- Les fonctionnalités implémentées.
- Les fonctionnalités partiellement développées.
- Les fonctionnalités absentes.
- Les paramètres et références réglementaires nécessaires.

Ne pas inventer une nomenclature SYSCOHADA ou des règles de construction des états financiers.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Besoin d’états SYSCOHADA préparatoires | Analyse du périmètre; aucun état réglementaire inventé | AccountingAdvancedPanels.tsx; annexe §19 | Analyse ciblée effectuée | Analysée selon périmètre | Décision du comptable sur normes et présentation |

### ETE-02 — Profils d'échange comptable

**Description originale**

Examiner de manière ciblée les mécanismes existants de configuration des profils d'échange et d'export comptable.

Identifier les fonctionnalités disponibles et les éléments nécessaires pour une future exploitation.

Ne pas développer un adaptateur Sage sur la base d'hypothèses concernant le produit, sa version ou son format d'importation.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Besoin de profils d’échange comptable | Analyse du périmètre; aucun adaptateur Sage supposé | accounting-advanced.routes.ts; annexe §19 | Analyse ciblée effectuée | Analysée selon périmètre | Format et système cible à arbitrer |

### ACQ-01 — Préservation de la remontée RH

**Description originale**

Conserver la remontée automatique des acquisitions administratives depuis la RH.

Ne pas recréer ce mécanisme.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Remontée RH à préserver | Acquisitions valorisées reprises par jointure sans changer le flux RH | accounting-acquisition.service.ts; InternalStockValuation.tsx | Recette acquisitions MySQL 8.4 réussie | Corrigée et qualifiée | — |

### ACQ-02 — Qualification comptable

**Description originale**

Permettre au comptable de qualifier une acquisition :

- Charge.
- Stock.
- Immobilisation.

La qualification doit résulter d'une décision comptable explicite.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Traitement comptable non qualifié | Décision charge, stock ou immobilisation persistée et auditée | 172_accounting_acquisition_qualification.sql; accounting-acquisition.service.ts | Recette acquisitions MySQL 8.4 réussie | Corrigée et qualifiée | — |

### ACQ-03 — Association à une écriture interne

**Description originale**

Permettre l'association d'une acquisition à une véritable écriture comptable existante dans l'ERP.

Présenter les informations permettant au comptable d'identifier l'écriture correspondante.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Lien à une écriture interne absent | Lien unique à une écriture manuelle d’agence et garde de doublon | accounting-acquisition.service.ts | Recette acquisitions MySQL 8.4 réussie | Corrigée et qualifiée | — |

### ACQ-04 — Référence comptable externe

**Description originale**

Conserver la possibilité d'associer une référence comptable externe.

Cette possibilité doit notamment permettre le traitement des acquisitions déjà comptabilisées dans un autre système.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Référence externe historiquement possible | Champ RH conservé; liaison interne refuse la coexistence | accounting-acquisition.service.ts | Recette acquisitions MySQL 8.4: conflit refusé | Conforme sans modification | Référence externe historique non altérée |

### ACQ-05 — Préparation des écritures

**Description originale**

Faciliter la préparation d'une écriture comptable à partir des informations d'une acquisition.

Réutiliser le moteur de création et de validation des écritures existant.

Ne pas générer automatiquement une écriture définitive.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Préparation des écritures à faciliter | Préremplissage depuis acquisition RH, comptes sélectionnables et association interne vérifiée | AcquisitionAccountingActions.tsx; AccountingEntriesPanel.tsx; accounting-acquisition.service.ts | recette-accounting-acquisitions-mysql.integration.test.ts réussi Node 22/MySQL 8.4 | Corrigée et qualifiée | Choix comptable des montants conservé |

### ACQ-06 — Traçabilité comptable

**Description originale**

Assurer la traçabilité entre :

- L'acquisition.
- Le matériel.
- Sa valorisation.
- Ses justificatifs.
- Son traitement comptable.
- Ses écritures associées.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Traçabilité de décision insuffisante | Audit création et liaison, liens source conservés | accounting-acquisition.service.ts | Recette acquisitions MySQL 8.4 réussie | Corrigée et qualifiée | — |

### ACQ-07 — Prévention des doubles comptabilisations

**Description originale**

Empêcher la double comptabilisation d'une même acquisition.

Préserver les acquisitions historiques déjà traitées.

Une association à une écriture existante ne doit pas générer une nouvelle écriture.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Risque de comptabilisation double | Liaison multiple rejetée, références externes et écritures automatiques protégées; écart affiché | accounting-acquisition.service.ts; AcquisitionAccountingActions.tsx | recette-accounting-acquisitions-mysql.integration.test.ts réussi; concurrence et liaison unique vérifiées | Corrigée et qualifiée | Écart de montant soumis à appréciation comptable sans réécriture |

### IMM-01 — Qualification en immobilisation

**Description originale**

Permettre au comptable de qualifier explicitement une acquisition en immobilisation.

Ne pas transformer automatiquement toutes les acquisitions RH en immobilisations.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Qualification en immobilisation absente | Traitement FIXED_ASSET requis avant création | accounting-acquisition.service.ts | Recette acquisitions MySQL 8.4 réussie | Corrigée et qualifiée | — |

### IMM-02 — Identification des immobilisations

**Description originale**

Permettre l'identification individuelle des immobilisations ou leur regroupement lorsque leur traitement comptable le permet.

Préserver le rattachement aux matériels et acquisitions d'origine.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Inventaire des immobilisations absent | Code unique par agence et rattachement à l’acquisition | 172_accounting_acquisition_qualification.sql; accounting-acquisition.service.ts | Recette acquisitions MySQL 8.4 réussie | Corrigée et qualifiée | — |

### IMM-03 — Valeur d'acquisition et base amortissable

**Description originale**

Conserver la valeur d'acquisition et la base amortissable de l'immobilisation.

Ne pas modifier arbitrairement la valorisation provenant de la RH.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Valeurs patrimoniales à encadrer | Quantité, valeur et base contrôlées contre acquisition RH | accounting-acquisition.service.ts | Recette acquisitions MySQL 8.4 réussie | Corrigée et qualifiée | — |

### IMM-04 — Date de mise en service

**Description originale**

Permettre au comptable de renseigner la date de mise en service.

Cette date doit être distinguée de la date d'acquisition lorsque cela est nécessaire.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Date de mise en service à enregistrer | Date civile validée et persistée | accounting-acquisition.service.ts | Recette acquisitions MySQL 8.4 réussie | Corrigée et qualifiée | — |

### IMM-05 — Comptes comptables

**Description originale**

Permettre la sélection des comptes comptables appropriés :

- Compte d'immobilisation.
- Compte d'amortissement.
- Compte de dotation aux amortissements.

Réutiliser le plan comptable existant.

Ne pas imposer de numéros de comptes codés en dur.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Comptes d’actif et d’amortissement à renseigner | Comptes actifs et imputables, classes 2/2/6 vérifiées au backend et recherche ciblée au frontend | accounting-acquisition.service.ts; accounting-depreciation.service.ts; AcquisitionAccountingActions.tsx | MySQL 8.4 acquisitions/amortissement; TypeScript frontend | Corrigée et qualifiée | Numéros de compte choisis par le comptable |

### IMM-06 — Consultation et traçabilité

**Description originale**

Assurer la consultation et la traçabilité des informations comptables de l'immobilisation.

Préserver les liens avec les acquisitions, les matériels et les écritures comptables.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Traçabilité et consultation des actifs absentes | Liste liée à acquisition, comptes et décision; audit conservé | accounting-acquisition.service.ts | Recette acquisitions MySQL 8.4 réussie | Corrigée et qualifiée | — |

### AMO-01 — Durée d'amortissement

**Description originale**

Permettre au comptable de configurer la durée d'amortissement d'une immobilisation.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Durée d’amortissement à renseigner | Durée en mois validée, persistée et utilisée dans le nombre d’échéances | accounting-acquisition.service.ts; accounting-depreciation.service.ts | 36 mois/36 échéances et périodicités testés; MySQL 8.4 | Corrigée et qualifiée | Durée de chaque actif fournie par le comptable |

### AMO-02 — Méthode d'amortissement

**Description originale**

Permettre la configuration de la méthode d'amortissement selon les règles comptables validées.

Ne pas inventer de méthode ou de règle réglementaire non approuvée.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Méthode à renseigner | Méthode linéaire seule activée et réellement calculée | accounting-depreciation.service.ts | recette-accounting-depreciation-plan.test.ts et test MySQL réussis | Corrigée et qualifiée | Autres méthodes hors périmètre |

### AMO-03 — Périodicité

**Description originale**

Permettre la configuration de la périodicité des amortissements.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Périodicité à renseigner | Mensuelle, trimestrielle et annuelle validées; durée compatible exigée | accounting-depreciation.service.ts | Tests de planification et MySQL 8.4 réussis | Corrigée et qualifiée | Périodicité de chaque actif fournie par le comptable |

### AMO-04 — Valeur résiduelle

**Description originale**

Prendre en compte la valeur résiduelle lorsqu'elle est applicable.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Valeur résiduelle à renseigner | Valeur résiduelle non négative prise dans la base et la VNC prévisionnelle | accounting-depreciation.service.ts; 173_accounting_depreciation_schedule.sql | Tests de calcul et contraintes MySQL 8.4 réussis | Corrigée et qualifiée | Valeur de chaque actif fournie par le comptable |

### AMO-05 — Échéancier prévisionnel

**Description originale**

Générer un échéancier prévisionnel d'amortissement à partir des paramètres définis par le comptable.

Garantir la cohérence des montants et des arrondis sur l'ensemble de la durée.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Échéancier prévisionnel demandé | Échéancier explicite, daté, arrondi au centime et total égal à la base; convention de départ choisie | accounting-depreciation.service.ts; 173_accounting_depreciation_schedule.sql; AcquisitionAccountingActions.tsx | 36×600 000 FCFA, mensualités, total, VNC et fréquence testés | Corrigée et qualifiée | Convention de première période à sélectionner par le comptable |

### AMO-06 — Préparation des écritures périodiques

**Description originale**

Faciliter la préparation des écritures périodiques à partir de l'échéancier.

Réutiliser le moteur comptable existant.

Le comptable doit conserver la maîtrise de la préparation, de la validation et de la comptabilisation.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Écritures périodiques demandées | Brouillon périodique débit dotation/crédit amortissement via le moteur existant, période ouverte | accounting-depreciation.service.ts; accounting-acquisition.routes.ts | MySQL 8.4/Node 22 : préparation, validation, comptabilisation et période | Corrigée et qualifiée | Aucune comptabilisation automatique |

### AMO-07 — Association des échéances aux écritures

**Description originale**

Associer chaque échéance effectivement comptabilisée à son écriture comptable.

Distinguer une échéance prévisionnelle d'une échéance réellement comptabilisée.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Association échéance-écriture demandée | Échéance reliée à une écriture unique, états prévision, préparation, comptabilisation, contrepassation | accounting-depreciation.service.ts; 173_accounting_depreciation_schedule.sql; AcquisitionAccountingActions.tsx | MySQL 8.4/Node 22 : consultation des états et lien | Corrigée et qualifiée | — |

### AMO-08 — Prévention des doublons

**Description originale**

Empêcher la double comptabilisation d'une même échéance d'amortissement.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Doublons d’amortissement à prévenir | Verrouillage transactionnel et unicité empêchent deux écritures actives; contrepassation traçable | accounting-depreciation.service.ts; 173_accounting_depreciation_schedule.sql | MySQL 8.4/Node 22 : deux préparations concurrentes, un seul brouillon, rejeu | Corrigée et qualifiée | — |

### AMO-09 — Amortissements cumulés

**Description originale**

Calculer les amortissements cumulés.

Distinguer les montants prévisionnels des montants effectivement comptabilisés.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Amortissements cumulés demandés | Cumul prévu et cumul comptabilisé distincts; brouillon exclu et contrepassation neutralisée | accounting-depreciation.service.ts | MySQL 8.4/Node 22 : cumul après post et après contrepassation | Corrigée et qualifiée | — |

### AMO-10 — Valeur nette comptable

**Description originale**

Calculer la valeur nette comptable de l'immobilisation à partir des données comptables pertinentes.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Valeur nette comptable demandée | VNC réelle calculée sur les écritures comptabilisées; prévision séparée | accounting-depreciation.service.ts; AcquisitionAccountingActions.tsx | MySQL 8.4/Node 22 : 583 333,33 puis 600 000 FCFA après contrepassation | Corrigée et qualifiée | Autres ajustements comptables non spécifiés hors calcul automatique |

### AMO-11 — Historique des amortissements

**Description originale**

Conserver l'historique des traitements et des écritures d'amortissement.

Assurer une traçabilité cohérente avec le moteur comptable existant.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Historique d’amortissements demandé | Paramètres figés par échéancier, historique d’audit et liens écriture/échéance | accounting-depreciation.service.ts; 173_accounting_depreciation_schedule.sql | MySQL 8.4/Node 22 : audit génération/préparation, écriture et contrepassation | Corrigée et qualifiée | Aucune écriture définitive historique réécrite |

### ERG-01 — Plan comptable

**Description originale**

Créer deux sous-onglets :

### Plan des comptes

Sous-onglet affiché par défaut.

Regrouper les composants existants :

- Recherche.
- Filtre par classe comptable.
- Export CSV.
- Export Excel.
- Import CSV.
- Création d'une subdivision.
- Tableau des comptes.
- Pagination.

### Gestion des comptes comptables

Déplacer le tableau de gestion existant, avec ses actions Historique et Modifier ainsi que sa pagination.

Ne recréer aucune fonctionnalité existante.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Plan et gestion des comptes confondus | Deux sous-onglets dédiés; état du formulaire conservé | AccountingPage.tsx; AccountingSubtabs.tsx | Contrat 11 sous-onglets et comportement React réussis | Corrigée et qualifiée | Recette visuelle réservée au responsable |

### ERG-02 — Journaux comptables

**Description originale**

Créer deux sous-onglets :

### Journaux comptables

Regrouper :

- Le formulaire de création.
- La liste des journaux.
- Les actions existantes.
- Les documents PDF.
- La pagination.

### Gestion des journaux

Déplacer le tableau de gestion existant, ses actions de modification et les fonctionnalités d'historisation prévues dans le présent bilan.

Franciser les types de journaux affichés sous forme de codes techniques.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Journaux et gestion confondus | Deux sous-onglets; types affichés en français | AccountingPage.tsx; AccountingSubtabs.tsx | Contrat et comportement React réussis | Corrigée et qualifiée | Recette visuelle réservée au responsable |

### ERG-03 — Liaisons comptables

**Description originale**

Créer deux sous-onglets :

### Liaisons comptables

Regrouper :

- Le formulaire Nouvelle liaison.
- La sélection des comptes.
- La date de prise d'effet.
- Le tableau des liaisons.
- La pagination.

### Gestion des liaisons

Déplacer le bloc existant « Gestion des liaisons Trésorerie ↔ Comptabilité ».

Conserver la recherche, les actions, l'historique prévu et la pagination.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Liaisons et gestion confondues | Deux sous-onglets; historique et pagination maintenus | AccountingPage.tsx; AccountingSubtabs.tsx | Contrat et comportement React réussis | Corrigée et qualifiée | Recette visuelle réservée au responsable |

### ERG-04 — Contrôles & clôtures

**Description originale**

Créer cinq sous-onglets :

### Contrôles comptables

- Exécuter les contrôles.
- Historique des contrôles.
- Consultation des résultats.

### Clôtures de périodes

- Tableau des périodes.
- Filtres.
- Actions Préparer et Clôturer.
- Pagination.

### Journal des clôtures

- Tableau historique des clôtures.
- Informations et actions existantes.

### Clôture annuelle et report à nouveau

- Liste des exercices.
- Actions de préparation.
- Avertissements et protections existants.

### Préparer le report à nouveau

- Exercice source.
- Exercice destination.
- Formulaire de préparation.
- Validations existantes.

Le sous-onglet Contrôles comptables doit être affiché par défaut.

| Constat initial | Correction ou justification | Fichiers concernés | Tests et preuves techniques | Statut final | Réserve |
|---|---|---|---|---|---|
| Contrôles et clôtures entremêlés | Cinq sous-onglets; contrôles affichés par défaut | AccountingAdvancedPanels.tsx; AccountingSubtabs.tsx | Contrat et comportement React réussis | Corrigée et qualifiée | Recette visuelle réservée au responsable |

### Réserves et arbitrages antérieurs conservés

### Qualification technique restante

Les six références TRV-01 à TRV-06 restent en **qualification partielle**. L'inventaire technique et les corrections ciblées des codes monétaires directs, les builds et les artefacts comptables relus démontrent les zones citées dans la matrice F.1 ; ils ne prouvent pas tous les rendus, saisies, impressions et générateurs documentaires de l’ensemble de l’ERP. Des affichages ou exports hors échantillon peuvent encore exiger une correction. La réserve de migration historique locale a été levée par le correctif de démarrage cité ci-dessus. Le résultat global ne peut toujours pas être déclaré sans réserve au sens de l’objectif transversal demandé.

### Paramètres comptables à renseigner

La durée, la périodicité, les trois comptes, la base et la valeur résiduelle de chaque immobilisation, ainsi que la convention explicite de première période, relèvent du comptable habilité. Le système fonctionne lorsque ces valeurs sont fournies. Aucune politique de prorata, d’affectation du résultat ou de clôture définitive n’a été imposée. ETE-01 et ETE-02 restent les analyses déjà terminées selon leur périmètre; aucun nouveau modèle SYSCOHADA ni connecteur Sage n’a été inventé.

### Recette réservée au responsable du projet

La recette fonctionnelle et visuelle des parcours, formulaires, sous-onglets ERG-01 à ERG-04, documents et exports reste à effectuer par le responsable du projet. Elle n’a pas été réalisée par Codex.
