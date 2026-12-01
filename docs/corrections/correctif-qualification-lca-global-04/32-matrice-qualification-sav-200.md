# Matrice des 200 scénarios SAV

La [matrice SAV 02](../../evolutions/evolution-lca-sav-02/22-matrice-tests-sav.md) conserve les identifiants historiques. L’audit de SAV Magasin 03 a retrouvé une source et une trace TAP réussie pour chacune de ses 200 lignes. Le verdict historique laisse ouverte la pertinence métier et la répartition par domaine. [Audit des écarts](../../evolutions/evolution-lca-sav-magasin-03/27-rapport-levee-ecarts-anterieurs.md)

Les preuves nouvelles vérifient le chemin remise commerciale, devis accepté, OR et facture avec déduction distincte du diagnostic. Une fermeture de ligne historique exige un rapprochement avec son scénario d’origine et ses assertions. [Trace MySQL et HTTP](preuves/http-remises-sav-final.log)

Les 200 identifiants ont chacun un résultat TAP courant réussi et repéré par intitulé exact, sans marqueur d’ignorance. Le rattachement fournit le chemin et la ligne pour reprendre l’audit des domaines métier. [Index courant des 200 traces](preuves/rattachement-courant-sav02.tsv)

Le premier rapprochement par intitulé identifie 80 candidats sur les domaines contractuels. La réalisation du diagnostic et l’émission du devis ne disposent encore d’aucun candidat dans ce rapprochement. L’examen des assertions et des exécutions métier est requis avant tout décompte par domaine. [Audit par domaine](preuves/audit-domaines-sav.tsv)

Le rejeu MySQL dédié a passé le scénario séquentiel SAV-02. La trace enregistre D02 à D05, la création concurrente de l’OR avec réponses 201 et 200, et le retour OR04 → OR02 avant un nouveau contrôle qualité. Les assertions de ce parcours peuvent étayer plusieurs domaines après rapprochement des préconditions et des identifiants historiques. [Trace séquentielle MySQL](preuves/.execution-conditionnelle-reprise/journaux/integrations-sans-wss.log)

## Preuves métier du diagnostic et de l’émission

Le test séquentiel fournit les contrôles ci-dessous dans les deux domaines où le rapprochement par intitulé ne trouvait aucun candidat. Ils sont rattachés au test d’intégration complet. Les identifiants du registre historique restent à rapprocher avant de modifier leurs verdicts.

| Domaine | Précondition et action | Assertion exécutée |
| --- | --- | --- |
| Réalisation du diagnostic | Diagnostic reçu et technicien affecté, appel d’ouverture | HTTP 200 et étape D03. [Assertion](../../../backend-node/test/evolution-lca-sav-02-mysql.integration.test.ts#L28) |
| Réalisation du diagnostic | Diagnostic ouvert, envoi d’une synthèse, d’un résultat et d’une recommandation | HTTP 200 et étape D04. [Assertion](../../../backend-node/test/evolution-lca-sav-02-mysql.integration.test.ts#L30) |
| Émission du devis | Diagnostic réalisé, tarification encore à valider, demande d’émission | Conflit HTTP 409. [Assertion](../../../backend-node/test/evolution-lca-sav-02-mysql.integration.test.ts#L32) |
| Émission du devis | Validation de la tarification puis émission | Passage D05 et émission HTTP 200. [Assertion](../../../backend-node/test/evolution-lca-sav-02-mysql.integration.test.ts#L34) |

Le scénario englobant a réussi en mode MySQL dédié avec activation effective. [Trace TAP](preuves/.execution-conditionnelle-reprise/journaux/integrations-sans-wss.log#L645)

Le rejeu IC-028 sur les sources courantes a reconfirmé le parcours séquentiel complet en HTTP/MySQL. Il fournit une preuve d’exécution actualisée pour les étapes D02 à D05 et OR01 à OR05. [Journal du rejeu](preuves/integration-sav02-cycle-rejeu.tap)

**SAV02-043** dispose de deux preuves complémentaires. Le test frontend contrôle le verrou de réouverture par phase. Le rejeu HTTP/MySQL confirme qu’après l’échec du premier contrôle en OR04 et le retour en OR02, une nouvelle réalisation et un second rapprochement permettent un nouveau contrôle qui mène à OR05. [Trace MySQL](preuves/integration-sav02-cycle-rejeu.tap#L14)

**SAV02-068**. Le rejeu MySQL confirme le refus HTTP 409 du contrôle qualité avant rapprochement et le maintien de l’ordre en OR03. Cette preuve complète le test frontend du bouton et de son motif de blocage. [TAP](../../evolutions/evolution-lca-sav-magasin-03/preuves/reprise-2026-11-30/sav-controle-avant-rapprochement.tap#L2)

Le rejeu complémentaire SAV02-043 confirme un refus HTTP 409 pendant la reprise avant la nouvelle entrée en phase de contrôle, avec maintien en OR02. Le parcours réussit ensuite jusqu’à OR05. [TAP](../../evolutions/evolution-lca-sav-magasin-03/preuves/reprise-2026-11-30/sav-controle-avant-reprise.tap#L3)
