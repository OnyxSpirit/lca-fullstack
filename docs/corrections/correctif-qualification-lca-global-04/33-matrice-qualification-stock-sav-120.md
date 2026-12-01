# Matrice des 120 scénarios Stock et SAV

La [matrice Stock SAV d’origine](../correctif-lca-stock-sav-01/17-matrice-tests.md) demeure la référence des identifiants. L’audit de SAV Magasin 03 a retrouvé une source et une trace TAP réussie pour chacune des 120 lignes. Le contrôle métier et la couverture par domaine restent ouverts. [Audit des écarts](../../evolutions/evolution-lca-sav-magasin-03/27-rapport-levee-ecarts-anterieurs.md)

Le correctif courant apporte des preuves ciblées sur le sélecteur de statut, les PDF de stock, les essais routiers et la pro forma d’un véhicule existant sans version catalogue. Elles sont rattachées aux exigences Global 04. [Matrice Global 04](28-matrice-tests-global-04.md)

Les 120 identifiants historiques ont chacun un résultat TAP courant réussi et repéré par intitulé exact, sans marqueur d’ignorance. La correspondance des assertions aux domaines attendus et les compléments métier restent à vérifier. [Index courant des 120 traces](preuves/rattachement-courant-stksav.tsv)

Le premier rapprochement par intitulé identifie 31 candidats couvrant les photographies, les filtres, le PDF, les diagnostics et la sécurité. Il laisse à vérifier 89 autres lignes, dont les cas de navigation depuis les commandes, de masquage des transferts et de qualité des interlocuteurs. Les candidats restent soumis à la vérification des assertions et du mode de preuve. [Audit par domaine](preuves/audit-domaines-stock-sav.tsv)

## Navigation et transfert

| Cas de reprise Stock | Assertion vérifiée | Preuve |
| --- | --- | --- |
| T047 | Après réception de la commande, « Voir les véhicules » ouvre le stock filtré sur la commande 135. | [Capture Chromium d’origine](../correctif-lca-stock-01/preuves/cloture-navigateur/T047-navigation-vehicules-associes.png) |
| T097 | Le transfert d’un véhicule réceptionné passe par l’expédition et la réception dans l’agence de destination. Le rejeu vérifie l’idempotence et les écritures de stock. | [Assertions HTTP/MySQL](../../../backend-node/test/crm-customer-stock-closure-mysql.integration.test.ts#L32) · [Trace dédiée](preuves/integrations-reprise-partitions/1796069647/partition-5/journaux/integrations-sans-wss.log#L70) |

Ces deux cas appartiennent au registre T de la reprise Stock. Leur correspondance avec les identifiants STKSAV et le masquage du bouton restent à vérifier avant d’ajuster les quotas.

Le cas **STKSAV-101** vérifie la séparation des quatre opérations de transfert. Le test de source et le cas T097 couvrent la même initiation, expédition et réception. La même suite HTTP/MySQL exerce aussi l’annulation avant expédition et le retour requis après expédition. La réception rejouée ne crée pas de mouvement supplémentaire. Ce rattachement couvre le transfert effectif. L’affichage conditionnel de l’action de transfert, relevant de STKSAV-040, dispose pour l’instant d’une assertion de source et reste à observer en navigateur. [Index historique](preuves/rattachement-courant-stksav.tsv#L102) · [Assertions HTTP/MySQL](../../../backend-node/test/crm-customer-stock-closure-mysql.integration.test.ts#L32)

## Réservation de pièces sur ordre de réparation

**STKSAV-107** est relié à IC-082. Sur un ordre de réparation réel, le rejeu reprend une réservation de deux pièces avec la même clé, retrouve son identifiant, puis refuse la réutilisation de cette clé pour une quantité différente. La consommation autorisée et la sortie directe rejouée laissent deux pièces physiques et aucune unité réservée en base. Le test historique contrôle aussi les clauses de verrouillage et la relance transactionnelle dans les routes. IC-082 exécute ces routes séquentiellement. L’arbitrage simultané sur cette réservation d’atelier reste à vérifier séparément. [TAP dédié](preuves/integrations-sav-or-rejeu.tap#L3) · [Assertions de réservation](../../../backend-node/test/sav-or04-09-mysql.integration.test.ts#L77) · [Assertions de consommation](../../../backend-node/test/sav-or04-09-mysql.integration.test.ts#L120) · [Contrôle du verrouillage](../../../backend-node/test/erp19-parts-workflow.test.ts#L44)

Le rejeu concurrent STKSAV-107 a soumis deux consommations de la même réservation. Les réponses HTTP 200 et 404 ont produit un seul mouvement de sortie de deux pièces. MySQL confirme trois pièces physiques restantes et aucune unité réservée. [TAP](preuves/stock-sav-consommation-concurrente.tap)
