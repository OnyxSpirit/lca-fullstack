# Intégrations conditionnelles

L’inventaire AST de la version courante recense 110 cas conditionnels. L’inventaire brut est archivé dans `preuves/inventaire-conditionnel.json`. La suite standard ignore ces cas lorsqu’ils sont désactivés. Le décompte de la suite standard ne valide donc aucun de ces cas.

Les preuves HTTP/MySQL de cette mission couvrent des parcours ciblés sur les fournisseurs, les types de contrats, les PDF prospect et le retour Showroom. Une qualification globale exige encore les exécutions dédiées applicables et les observations WSS/TLS dans les trois sessions prévues.

La base dédiée créée pour le passage complémentaire a atteint le niveau 142 sans avertissement historique. L’échec de démarrage du lanceur après le test de provisionnement local a été attribué à l’absence de secret JWT. Le bootstrap de la base a été rejoué et la suite hors WSS a commencé sur la même base après injection de secrets éphémères. Le test WSS du proxy a été exécuté séparément avec validation de sa chaîne TLS.

Le nouvel inventaire AST sur les sources courantes confirme 110 activations. Le premier passage réparti a échoué à l’ouverture des bases car le bootstrap attend une base déjà créée. Le passage suivant crée une base vide propre à chaque partition avant d’appeler le runner existant. Les résultats restent à rapprocher de l’inventaire. [Inventaire courant](preuves/inventaire-conditionnel-courant.json) · [Première tentative](preuves/integrations-reprise-partitions/1796069499/) · [Reprise avec création isolée](preuves/integrations-reprise-partitions/1796069647/)

Le rapprochement associe les 110 activations à une trace TAP réussie dans leur mode dédié. IC-051 a dépassé le délai dans la partition 5, puis a réussi seul sur MySQL 8.4. Les deux intégrations directement liées à la préparation de l’OR ont été rejouées avec succès après la correction du garde OR01. [Rapprochement par activation](preuves/rapprochement-conditionnel-partitions.tsv) · [Rejeu isolé IC-051](preuves/integration-migration080-isolee.tap) · [Rejeu des intégrations SAV](preuves/integrations-or01-courantes.tap)

Le nouvel inventaire sous Node.js 22 confirme les mêmes 110 activations, avec les mêmes fichiers, intitulés, conditions et prérequis. Les numéros de ligne peuvent évoluer avec les assertions. Le rejeu complet en mode dédié sur les sources finales reste ouvert. [Inventaire du rejeu](preuves/inventaire-conditionnel-rejeu.json)

L’intégration dédiée WSS a réussi sur les sources courantes contre le proxy TLS existant et MySQL isolé. Elle vérifie l’ouverture et la reconnexion d’une session valide, puis le refus d’un jeton invalide et d’une session révoquée. Le client impose la validation du certificat de recette. [TAP WSS](preuves/integration-wss-rejeu.tap)

Les suites MySQL dédiées à la concurrence des checklists, aux autorisations financières de livraison et aux marques documentaires ont été rejouées après les corrections de livraison. Le TAP confirme 29 tests réussis, sans échec ni scénario ignoré dans ces trois suites. [TAP livraison](preuves/integrations-livraison-rejeu.tap)

Les suites Showroom et essais routiers ont également été rejouées sur une base MySQL 8.4 neuve dédiée, préparée par le bootstrap existant. Les cinq tests ont réussi, y compris la concurrence sur un essai, l’atomicité de la conversion et le cloisonnement par agence. [Bootstrap](preuves/bootstrap-showroom-rejeu.log) · [TAP Showroom](preuves/integrations-showroom-rejeu.tap)

Le provisionnement initial IC-001 et la clôture Stock IC-011 ont réussi sur la nouvelle base dédiée. Le rejeu a terminé avec quatre tests réussis au total, sans échec ni cas ignoré. [TAP Stock et provisionnement](preuves/integrations-stock-admin-rejeu.tap)

IC-058 a réussi au rejeu dédié sur MySQL 8.4. Le test vérifie qu’une étape DDL échouée sans effet peut être corrigée puis reprise. IC-029 dispose également d’un TAP dédié terminé après l’ajout des tests de concurrence et d’idempotence des réceptions Magasin. [TAP du runner](preuves/integration-runner-ddl-rejeu.tap) · [TAP SAV/Magasin](../../evolutions/evolution-lca-sav-magasin-03/preuves/reprise-2026-11-30/stock-reception-idempotence.tap)

IC-005 et IC-069 ont réussi au rejeu dédié de facturation. Le passage couvre les remboursements partiels, la concurrence et l’idempotence, la facture MySQL et les contrôles transactionnels de rôle. [TAP facturation](preuves/integrations-partition5-facturation-rejeu.tap)

Les cas IC-082, IC-084 et IC-085 sur les ordres de réparation ont réussi au rejeu dédié. Ils couvrent les techniciens, le stock, la main-d’œuvre et les contrôles de l’OR. [TAP SAV](preuves/integrations-sav-or-rejeu.tap)

Les trois contrôles IC-045, IC-063 et IC-073 ont réussi sur MySQL 8.4. Ils vérifient les habilitations de gouvernance RH et Stock, l’accès aux PDF après révocation de session et l’effet de la désactivation d’un rôle. [TAP RBAC](preuves/integrations-rbac-restants-rejeu.tap)

Les intégrations IC-007, IC-095 et IC-096 ont réussi en passage dédié. Elles vérifient notamment les liaisons budget et trésorerie, les transactions concurrentes et les mouvements manuels. [TAP trésorerie](preuves/integrations-tresorerie-rejeu.tap)

IC-046, IC-071 et IC-072 ont réussi au rejeu dédié. Le passage couvre les invariants d’API du lot 14C.2, le refus au-delà de la file MySQL avec rollback, et les limites d’envoi documentaire. [TAP API et réserves](preuves/integrations-api-reserves-rejeu.tap)

IC-059 a réussi en passage dédié, avec son délai nominal. Le test vérifie l’installation fraîche, la reprise, les checksums, la conservation et le bootstrap concurrent. [TAP complet du runner](preuves/integration-runner-complet-rejeu.tap)

Le contrôle des références du rapprochement confirme 109 intégrations sur 110. Pour chaque référence, l’intitulé correspond à une réussite dans un journal TAP terminé. IC-051 reste à confirmer dans le rejeu courant. [Rapprochement](preuves/integrations-node22-final-1796100416/rapprochement-provisoire.tsv)

Le rejeu IC-051 sur MySQL 8.4 a terminé avec le code 0, un test réussi et zéro test ignoré. Il vérifie la montée depuis M079, la conservation des données, la reprise après interruption, la reconnaissance de la définition conforme et le rejet de la divergence. Les 110 intégrations inventoriées ont une réussite en TAP dédié terminé. [TAP M080](preuves/integration-migration080-final-rejeu.tap) · [Rapprochement](preuves/integrations-node22-final-1796100416/rapprochement-provisoire.tsv)

IC-029 a de nouveau réussi sur MySQL après ajout des contrôles de réception à quantité nulle et négative. Les deux refus HTTP 400 laissent les bons, les mouvements et les quantités reçues inchangés. SAV/Magasin atteint 107 sur 240, dont 20 sur 20 pour Réceptions, livraisons et reliquats. [TAP dédié](../../evolutions/evolution-lca-sav-magasin-03/preuves/reprise-2026-11-30/stock-reception-quantites.tap)

Le rejeu IC-029 confirme le refus des trois transitions prématurées de diagnostic. Les dossiers restent à l’étape D02, sans date de réalisation ou de clôture. SAV/Magasin atteint 113 scénarios sur 240. [TAP dédié](../../evolutions/evolution-lca-sav-magasin-03/preuves/reprise-2026-11-30/diagnostics-transitions-prematurees.tap)

Après ajout des derniers rejeux SAV, les 159 références TAP des 110 cas ont été revérifiées à leur ligne exacte. Chaque référence pointe vers une réussite sans marqueur d’ignorance dans un journal terminé. [Registre](preuves/integrations-node22-final-1796100416/rapprochement-provisoire.tsv)
