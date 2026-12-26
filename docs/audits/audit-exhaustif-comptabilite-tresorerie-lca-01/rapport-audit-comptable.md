# Audit exhaustif Comptabilité & Trésorerie LCA

**Date : 23 décembre 2026. Nature : audit technique et fonctionnel de couverture, sans correction applicative.** Les conclusions portent sur le code présent dans le répertoire de travail, les migrations jusqu'à 191, les rapports antérieurs et les contrôles nouveaux du laboratoire Docker Rootless. Une validation de conformité SYSCOHADA par un professionnel reste indispensable.

## 1. Synthèse exécutive

L'ERP possède un noyau comptable réel : plan, exercices, journaux, schémas, écritures équilibrées, file d'intégration, grand livre, balances, contrôles, exports, trésorerie, budgets, paie/social, acquisitions et amortissements. Il ne permet pas encore de terminer intégralement un exercice dans l'application : clôture annuelle et report à nouveau sont bloqués par conception, et les états réglementaires n'ont pas de moteur de génération. Deux défauts de cohérence ressortent de l'inspection du code : solde progressif du grand livre non borné par l'agence ; contrôles de clôture périodique hors portée de la période et de l'ensemble des agences, sans revalidation à la fermeture. Le plan de complétion distingue ces corrections des arbitrages et du paramétrage comptables.

## 2. Périmètre réel

Les six sections du module sont présentes dans `TreasuryWorkspace.tsx` : vue d'ensemble, opérations, engagements, rapprochement bancaire, comptabilité et paramétrage. L'audit couvre aussi les sources ventes/factures/avoirs, achats/fournisseurs, SAV/Magasin, RH, patrimoine interne et immobilisations. Les 33 lignes de `matrice-couverture-fonctionnelle.md` détaillent chaque fonction et sa preuve. Les fonctionnalités absentes ne sont pas assimilées à un bug d'une route existante.

## 3. Méthodologie et niveau de preuve

Inventaire croisé frontend, routes API, services, DDL, tests et rapports antérieurs ; vérifications SQL non destructives dans MySQL fictif ; bootstrap d'une nouvelle base de qualification et relances ciblées. Les rapports de stabilisation du 10 décembre 2026 sont des **preuves historiques**. Les sorties de cet audit sont dans `preuves/` et `etat-avancement.md`. Les tests de source prouvent une structure, les tests MySQL prouvent seulement le scénario effectivement exécuté. Aucun contrôle visuel ou fonctionnel manuel n'a été réalisé.

## 4. État et isolation du laboratoire

Le démon Docker Rootless attendu a l'ID `53cd447e-a901-4cd9-9172-be957e10831e`, un socket propre et son stockage sous `/srv/lca-codex-lab`. MySQL 8.4 et Node 22 sont disponibles ; environ 85 Go étaient libres au démarrage de l'audit. Les répertoires comptabilité, trésorerie, RH et frontend trésorerie de la copie sont identiques octet pour octet au projet principal. Une nouvelle base `lca_audit_test_accounting_20261223` a été initialisée jusqu'à 191 par le bootstrap existant. Le Docker principal et ses bases n'ont pas été utilisés.

## 5. Architecture comptable actuelle

Migrations 119–123 : plan, exercices, périodes, journaux, mappings, écritures, schémas, événements, contrôles, états préparatoires. Migrations 172–183 : acquisitions, immobilisations, amortissements, transit opérationnel, obligations sociales. Les événements métier sont découverts par `accounting-integration.service.ts`, dédupliqués par clé source, puis traités en transaction vers des écritures numérotées ou classés `REGULARIZE`/`FAILED`. La carte détaillée est dans `cartographie-integrations-comptables.md`.

## 6. Trésorerie

`treasury.service.ts` calcule comptes, journal, soldes et disponibilité à partir des mouvements, et gère entrées/sorties manuelles, décaissements, transferts et contrepassations. La création d'un transfert simple poste débit et crédit dans la même transaction ; les transferts opérationnels SAV/Magasin ont des états séparés de départ, transit et réception (`operational-finance.service.ts`). Il faut distinguer ces deux contrats lors de la recette : une destination de transit ne doit pas être créditée avant confirmation. Les routes sont protégées par permissions ; les comptes et destinations définitifs restent à configurer. Le test ciblé RB-01 à RB-07 de rapprochement bancaire a réussi sur MySQL isolé. L'audit n'a pas réexécuté un scénario chiffré complet de conservation des fonds ; statut de qualification limité.

## 7. Plan comptable

Le plan comporte numéro unique par version, parent, classe 1–9, type, imputabilité et activation (migration 119). Les routes couvrent création, modification, historique, import et export. `accounting.service.ts` protège les comptes utilisés. La base fictive contient un grand plan de test ; sa présence ne prouve pas le choix du plan définitif LCA ni sa conformité normative. Arbitrage du comptable requis sur comptes, collectifs et version applicable.

## 8. Exercices

Exercices et périodes sont persistés séparément ; l'écriture et l'intégration automatique exigent un exercice et une période ouverts à la date comptable. Le test ciblé de clôture a réussi sur une période future refusée puis une période passée fermée. Le cycle N/N+1 reste incomplet puisque le report à nouveau est bloqué. La continuité des soldes doit être validée avec les comptes définitifs.

## 9. Journaux

Des routes de gestion et d'historique existent. L'écriture postée utilise une séquence par journal et exercice (`accounting_sequences`), avec clé unique sur `entry_number`. `journalsAdvanced()` expose un indicateur de continuité. La concordance des séquences avec toutes les écritures d'un exercice représentatif n'a pas été prouvée ici ; les journaux réels doivent être choisis.

## 10. Liaisons

Liaisons compte financier/compte comptable, flux opérationnels et transit sont présentes, avec dates d'effet et contrôles de compte actif/imputable. Une liaison manquante ou incompatible conduit à régularisation de l'événement, ce qui évite une écriture silencieuse. La complétude des liaisons ne peut être conclue sans paramétrage LCA et jeu de cas métier couvrant chaque caisse, moyen, fournisseur et catégorie.

## 11. Schémas comptables

Les schémas sont versionnés et activés prospectivement ; le moteur sélectionne selon événement, agence, date et conditions métier, lit les composants de montant et refuse l'écriture vide ou déséquilibrée. Les sources VN/VO, lignes de factures et avoirs ventilés, fournisseur, RH et transit sont explicitement traitées. Les schémas fictifs de la base de test ne sont pas les schémas définitifs de LCA. L'ambiguïté de schéma et les choix fiscaux doivent être vérifiés par un comptable avant toute exploitation.

## 12. Intégrations

Les 19 labels d'événements actuels couvrent factures, paiements, annulations, avoirs, fournisseurs, rémunérations, cotisations réglées, budgets, caisses opérationnelles et mouvements manuels. Le worker recherche les événements, utilise une clé source unique et conserve les tentatives. Il refuse les devises non XAF sans taux validé et les données source incohérentes (nature VN/VO absente, avoir non ventilé, dette RH non reconnue). La table des flux décrit les déclencheurs, montants et exclusions anti-double comptabilisation. Un flux existant ne garantit pas que tous les schémas professionnels sont configurés.

## 13. Écritures

Le service couvre brouillon, modification, abandon, validation, comptabilisation et contrepassation, avec contrôles de somme débit/crédit et comptes imputables. La route de poste requiert l'archive officielle. Les `DECIMAL` et clés uniques du DDL protègent montant et numéro, mais la preuve de bout en bout de tous les cas métier n'est pas close. La base fictive antérieure contient 137 écritures postées, 5 contrepassées, 2 brouillons, 1 validée et 1 annulée au moment du relevé ; ce sont des données de tests, pas des comptes LCA.

## 14. Grand livre et balances

Grand livre, balance générale, auxiliaire avec tiers identifié et synthèse des journaux sont présents ; les brouillons ne sont pas inclus dans leurs requêtes de soldes. **AUD-CPT-01 :** le solde progressif du grand livre cumule toutes les agences du compte dans une sous-requête alors que les lignes affichées sont filtrées par agence. Une démonstration SQL fictive donne 1 000 au lieu de 900 pour l'agence 2. Le risque touche aussi l'export du grand livre. Les auxiliaires signalent les écritures de classe 4 sans tiers et n'inventent pas de tiers historique. Une concordance globale après correction et paramétrage reste nécessaire.

## 15. Contrôles et clôtures

Huit familles de contrôles sont persistées, dont déséquilibre, compte invalide, source dupliquée, événement non intégré, numéro et tiers manquants, contrepassation incohérente. Certaines familles sont `BLOCKING`, d'autres `ERROR` ; seuls les `BLOCKING` empêchent la préparation. **AUD-CLO-01 :** pour une période globale, la préparation utilise les anomalies de l'agence active sans filtrer sur la période demandée. La fermeture ne relance pas les contrôles. Les étapes annuelle et report à nouveau restent explicitement bloquées (`AUD-CLO-02`). La recette ciblée de clôture future/past a réussi mais ne couvre pas ces deux défauts de portée.

## 16. États et échanges

Exports CSV, XLSX et PDF existent pour grand livre, balance générale, auxiliaire et synthèse des journaux ; les libellés et feuilles sont en français. Les tables de modèles d'états et profils d'échange sont présentes mais vides dans la base fictive ; seules des routes de consultation existent. Aucun générateur de bilan, compte de résultat, flux ou annexe réglementaire n'a été trouvé (`AUD-ETA-01`). Un export analytique ne constitue pas un état SYSCOHADA. Aucun adaptateur Sage n'est présumé.

## 17. Acquisitions internes

L'entrée de stock interne valorisée peut être classée en charge, stock ou immobilisation ; une décision et un lien vers une écriture postée sont conservés. Le service vérifie la correspondance facture fournisseur/référence/coût et empêche un lien incompatible ou une double création d'actif. Une facture fournisseur déjà intégrée peut servir de preuve comptable sans nouvelle écriture d'acquisition. La qualification complète doit inclure les trois traitements et les corrections de facture.

## 18. Immobilisations

Une fiche relie l'actif à l'entrée de stock, avec quantité, valeur, base amortissable, résiduel, comptes, durée et mise en service. L'échéancier linéaire et la préparation d'une écriture de dotation sont présents ; le scénario MySQL ciblé d'amortissement a réussi. La durée, convention de première période, méthode et comptes relèvent du comptable. Les sorties/cessions et dépréciations éventuelles doivent être arbitrées selon le patrimoine réel ; elles ne sont pas postulées comme obligatoires sans inventaire.

## 19. Budgets et engagements

Budgets RH, catégories, périodes, approbation, fonds, dépenses, réservations et décaissements sont distincts. `hr.routes.ts` et `treasury-coverage.service.ts` séparent approbation budgétaire, réservation de liquidité et paiement effectif. Une prévision budgétaire ne doit pas créer de charge ni de mouvement financier ; la charge peut naître d'une facture ou dette constatée, et le paiement d'un décaissement. Le test ciblé FIN-04 de rémunération, budget, réservation et paiement a réussi ; il ne qualifie pas toutes les variantes de consommation et libération.

## 20. RH : rémunérations

Les rémunérations validées fournissent brut, cotisations employeur/salarié, net et retenues ; le moteur revérifie l'identité `brut + employeur = net + social + retenues` avant comptabilisation. Le règlement exige l'écriture de dette d'origine. Les taux, périodes et comptes professionnels restent à valider. La confidentialité salariale relève des permissions RH et du cloisonnement d'agence ; elle doit être requalifiée avec des comptes de rôles distincts dans la mission finale.

## 21. RH : cotisations et prestataires

Les règles de cotisation, affectation et obligations sociales existent ; `HR_SOCIAL_PAYMENT_POSTED` constate l'apurement sur décaissement effectif. La validation professionnelle des organismes et taux est préalable. Les prestataires ont une gestion de rémunération/paiement distincte ; le rattachement à la bonne dette et au bon tiers doit être démontré par un scénario complet et un schéma adapté, sans assimiler automatiquement ce flux à la paie salariée.

## 22. Autres intégrations

La facturation de vente couvre nature VN/VO et prestations de livraison, avec avoirs ventilés. Les factures SAV/Magasin et caisses opérationnelles sont intégrées via facture/paiement, mouvements de transfert, dépenses et récupérations. Les acquisitions internes évitent une double écriture lorsqu'une facture fournisseur comptabilisée est déjà la source. Les affectations RH d'articles sont quantitatives et sans lien direct à un actif individuel (`AUD-IMM-01`) ; leur effet comptable dépend de la politique patrimoniale.

## 23. Qualification du cycle complet

Les maillons opération → événement → schéma → écriture → journal → grand livre → balance existent. La cohérence du grand livre est compromise par AUD-CPT-01 ; la préparation de clôture par AUD-CLO-01. Les maillons clôture annuelle → report → états réglementaires sont bloqués ou absents. Un exercice fictif complet ne peut donc pas être certifié dans l'état présent. Les tests ciblés, même réussis, ne remplacent pas la réconciliation transversale.

## 24. Couverture SYSCOHADA

Classes, hiérarchie et types de compte permettent de représenter un plan structuré ; le nom SYSCOHADA du module n'est pas une certification. L'[AUDCIF et le SYSCOHADA révisé, présentés par l'OHADA](https://www.ohada.org/acte-uniforme-relatif-au-droit-comptable-et-a-linformation-financiere-audcif/), constituent le référentiel externe à confronter aux choix de LCA. Il faut faire valider la version du référentiel, les comptes, journaux, régimes fiscaux, règles de stock, amortissement, affectation du résultat et modèles d'états par un comptable compétent. L'audit n'a ni imposé un plan définitif ni inventé une présentation réglementaire.

## 25. RBAC

Les routes comptables utilisent des permissions granulaires (`accounting.chart.*`, `entry.*`, `integration.*`, `closure.*`, `advanced.export`) et les flux métier s'appuient sur l'agence active. Les seuls scopes métier admis par le projet sont `OWN` et `AGENCY`. La fuite d'agrégat du solde du grand livre est le constat de cloisonnement AUD-CPT-01. La préparation de clôture ne doit pas confondre permission d'une agence et effet sur une période globale. Les tests RBAC historiques restent des références, non une exécution nouvelle.

## 26. Intégrité MySQL

Les migrations définissent clés étrangères, unicité de source, compte, séquence et références, `DECIMAL` monétaires, contraintes de compte imputable et de valeur d'actif. La base fictive au niveau 191 a zéro clé source d'écriture dupliquée. Une écriture de test `SUPPLIER_INVOICE` avec source 999999999 apparaît déséquilibrée et est signalée par `UNBALANCED` ; c'est une fixture volontairement anormale, pas une preuve de défaut de validation applicative. Les migrations 186–191 n'ont pas été retouchées ; aucune sauvegarde historique réelle n'était disponible pour une montée représentative.

## 27. Résultats des tests de cet audit

La base neuve a atteint la version 191 sans avertissement de bootstrap. Les tests de clôture périodique, contrôles et amortissement ont réussi dans le lot ciblé (3/3). Le test HTTP des exports a d'abord échoué avant l'appel d'export faute d'une écriture de qualification avec tiers dans cette base propre ; l'échec est une précondition de fixture. Son processus a gardé une connexion ouverte et le conteneur éphémère a été arrêté. Après création de la fixture par le test de référence (1/1 réussi), l'export HTTP CSV, XLSX et PDF a réussi (1/1). Fournisseur/acquisition : 2/2 ; rémunération/budget/réservation/paiement FIN-04 : 1/1 ; rapprochement bancaire RB-01 à RB-07 : 1/1. Aucun de ces tests relancés n'a été ignoré. Les sorties figurent dans `preuves/` et `etat-avancement.md`. Les anciens 30 échecs frontend, 25 backend et 73 ignorés de la campagne globale restent des réserves distinctes ; ils ne sont pas réinterprétés comme succès.

## 28. Principales anomalies

`AUD-CPT-01` : solde progressif non borné ; `AUD-CLO-01` : clôture périodique fondée sur contrôles mal ciblés et périmés. Le registre donne pour chacune cause, impact, reproduction, tables, routes et critères de correction. Les autres lacunes sont un cycle annuel inachevé, des états non générés et des preuves transversales insuffisantes ; elles ne sont pas présentées comme corruption actuelle des données.

## 29. Fonctionnalités manquantes

Clôture annuelle opérationnelle et report à nouveau ; bilan, compte de résultat, tableau des flux et annexes selon le périmètre réglementaire validé. L'échange externe et la conversion multidevise sont conditionnels à un besoin confirmé. Un lien individuel actif/détenteur n'est nécessaire que si le suivi unitaire est choisi.

## 30. Paramétrages nécessaires

Plan de comptes LCA, journaux, périodes, schémas et liaisons datés, comptes de caisse centrale/SAV/Magasin, destinations et moyens, catégories budgétaires, rémunérations et cotisations, méthodes/durées/comptes d'immobilisation. Aucune valeur fictive du laboratoire ne doit être recopiée en configuration définitive.

## 31. Arbitrages et conclusion

Le comptable doit décider portée et sévérité de clôture, traitement du résultat, report à nouveau, états applicables, valorisation du stock, règles fiscales, paie/social, amortissement et éventuel change. Le responsable doit confirmer le niveau de suivi patrimonial et l'existence d'une cible d'échange. `plan-final-de-completion.md` propose une mission consolidée structurée en lots A–F avec dépendances et critères d'acceptation.

## 32. Verdict

**AUDIT COMPTABILITÉ & TRÉSORERIE LCA TERMINÉ — ANOMALIES ET LACUNES IDENTIFIÉES — PLAN FINAL DE COMPLÉTION ÉTABLI.** Ce verdict qualifie l'audit, pas l'ERP pour une exploitation comptable définitive. Les risques AUD-CPT-01 et AUD-CLO-01 et la clôture annuelle inachevée imposent une finalisation avant toute certification du cycle complet. Aucune recette manuelle, modification du code métier, migration, commit, push ou déploiement n'a été effectué.
