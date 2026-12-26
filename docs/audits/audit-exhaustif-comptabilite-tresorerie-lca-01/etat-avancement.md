# État d'avancement — audit comptabilité et trésorerie

Date de référence : 23 décembre 2026. Mission d'audit uniquement ; aucun code métier ou migration modifié.

## Vérifications réalisées

- Répertoire de travail préexistant conservé. Le laboratoire Rootless est actif : démon `53cd447e-a901-4cd9-9172-be957e10831e`, stockage sous `/srv/lca-codex-lab`, MySQL 8.4, image Node 22, 85 Go disponibles. Les sources comptabilité, trésorerie, RH et frontend trésorerie de la copie sont octet pour octet identiques au projet principal.
- Inventaire des routes, services, tables et rapports antérieurs consulté. La base fictive existante a atteint la migration 191 ; elle contient des données de campagnes précédentes et n'est pas une base de production ni une preuve d'exercice comptable complet.
- Contrôle SQL en lecture seule : 137 écritures `POSTED`, 5 `REVERSED`, 130 événements `POSTED`, 256 `PENDING`, 18 `REGULARIZE`, 3 `IGNORED`. Une écriture de fixture déséquilibrée (`SUPPLIER_INVOICE` ID fictif 999999999) est présente ; elle n'est pas attribuée au code applicatif sans autre preuve. Aucun `source_key` dupliqué dans les écritures de cette base.
- Le service de clôture annuelle rejette explicitement l'opération ; le report à nouveau se prépare avec statut `BLOCKED` faute de règles validées. Les routes des modèles d'états et profils d'échange ne font que lister les tables correspondantes ; celles-ci sont vides dans la base fictive.
- Le calcul du solde progressif du grand livre omet le filtre agence et les autres filtres de la requête principale dans sa sous-requête. Le plan de comptes est global, les écritures sont rattachées à une agence : risque de solde incohérent et de divulgation de montant inter-agences démontré par la structure de la requête. Aucune donnée existante inter-agences sur un même compte n'était présente lors du contrôle ; une reproduction chiffrée SQL a donc été exécutée sur des lignes fictives.
- Reproduction SQL sans écriture avec deux lignes fictives sur un même compte : agence 2 = 900, agence 1 = 100 ; formule actuelle = 1 000, formule filtrée agence = 900. Le défaut de formule est confirmé ; la route HTTP avec données multi-agences réelles reste à qualifier.
- Préparation de clôture : `controls()` utilise le filtre de l'agence active, sans filtre sur la période demandée, tandis que `accounting_periods` est global. La clôture `closePeriod()` ne relance pas les contrôles. Ce défaut de portée et de fraîcheur est démontré par les chemins de code ; un scénario concurrent dédié reste à qualifier. La base fictive contient 14 agences ayant des écritures comptabilisées ou contrepassées.

## Qualification ciblée réalisée

- Base fictive propre `lca_audit_test_accounting_20261223` initialisée par le bootstrap existant jusqu'à 191, sans avertissement. La base précédente `lca_lab_integrations` et le Docker principal sont restés inchangés par cette initialisation.
- Première tentative de cinq fichiers : clôture de période, contrôles et amortissement réussis (3/3). Le fichier d'exports a échoué avant appel d'export, faute de fixture d'écriture avec tiers dans la base neuve ; il a laissé une connexion ouverte et empêché le test suivant de démarrer. Seul le conteneur éphémère `lca-lab-accounting-audit-tests` a été arrêté. Preuve : `preuves/comptabilite-ciblee.tap` ; il ne s'agit pas d'une anomalie d'export.
- Test de référence exécuté séparément : facture 30 M, remise 0,5 M, deux règlements, dette restante, reprise après ouverture de période, grand livre, balance et auxiliaire : 1/1 réussi, zéro ignoré (`preuves/integration-reference.tap`). L'écriture avec tiers créée sert ensuite de précondition explicite à l'export.
- Test HTTP d'exports relancé ensuite : 1/1 réussi, zéro ignoré ; CSV, XLSX, PDF et RBAC vérifiés avec artefacts réels (`preuves/exports-http-apres-fixture.tap`).
- Fournisseurs et acquisitions : deux tests d'intégration MySQL ciblés, 2/2 réussis, zéro ignoré (`preuves/fournisseur-acquisition.tap`).
- Rémunération, budget, réservation et paiement FIN-04 : 1/1 réussi, zéro ignoré (`preuves/remunerations-rh.tap`).
- Rapprochement bancaire RB-01 à RB-07 : 1/1 réussi, zéro ignoré, avec import, profil, conservation de la source, intégrité et cloisonnement (`preuves/rapprochement-bancaire.tap`).

## Clôture de l'audit

- Les cinq livrables sont produits ; les références de source et les preuves historiques sont distinguées des nouvelles exécutions. Les lacunes applicatives identifiées relèvent du plan final de complétion et n'ont pas été corrigées dans cette mission d'audit.
