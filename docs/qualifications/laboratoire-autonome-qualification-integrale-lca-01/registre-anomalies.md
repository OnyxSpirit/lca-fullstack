# Registre des anomalies et écarts de qualification

État au 20 décembre 2026. « Corrigé » signifie qu'une relance ciblée a réussi ; cela ne vaut pas verdict global.

| ID | Constat et cause vérifiée | Traitement | État |
|---|---|---|---|
| LAB-01 | Le bac à sable Codex voit `/dev/sda2` en lecture seule alors que la vue hôte autorisée est inscriptible. | Exploitation du seul Docker Rootless avec vérification d'ID et de socket ; aucune anomalie disque hôte confirmée. | Résolu pour le laboratoire |
| LAB-02 | Les premiers passages frontend et backend manquaient de montages de chemins historiques et d'outils PDF, produisant des `ENOENT`. | Montages corrects et image Node 22 avec Poppler/Tesseract ; relances ciblées des scénarios concernés. | Corrigé |
| TEST-01 | Plusieurs fixtures MySQL anciennes exigeaient des noms de base ou IDs figés, incompatibles avec la base fictive isolée. | 17 tests backend ont reçu des fixtures adaptées et ont été qualifiés puis reportés ; les cas historiques restants sont inventoriés. | Partiellement corrigé |
| TEST-02 | Deux tests CRM saisissaient de l'ISO dans le nouveau champ de date affiché en français. | Saisie française dans les tests ; mutation, UTC et refus de doublon toujours vérifiés. | Corrigé, 2/2 |
| TEST-03 | Tests de trésorerie fondation et catégories attachés à d'anciennes chaînes de source : champ date natif, garde ancien, code de catégorie demandé au formulaire. Le backend génère désormais le code et la modification PATCH ne le transmet pas. | Assertions actualisées sur les contrats réellement présents ; aucun code métier changé. | Corrigé, 12/12 sur les deux fichiers |
| TEST-04 | Le test de navigation exigeait une `interface` TypeScript alors que le contrat de vente est un `type`. Le test RH exigeait un mois abrégé alors que l'interface date utilise `JJ/MM/AAAA à HH:mm`. | Assertions actualisées, invariants de mutation et de français conservés. | Corrigé, 25/25 sur les deux fichiers |
| TEST-05 | Le test SAV exigeait deux permissions d'encaissement conjointes alors que la route accepte `service.billing.collect` pour une facture atelier liée à un OR ou diagnostic. | Assertion alignée sur le garde backend effectivement vérifié. | Corrigé, 1/1 |
| QUAL-01 | Passage frontend complet : 39 échecs initiaux ; 9 cas distincts qualifiés depuis, 30 restants. | Analyse et correction ciblées restantes ; ne pas annoncer une suite globale réussie. | Ouvert |
| QUAL-02 | Passage backend complet : 36 échecs initiaux, dont neuf corrigés par relance ciblée et deux `ENOENT` levés avec montages ; 25 autres restent à rapprocher. | Qualification des causes et corrections ciblées restantes. | Ouvert |
| QUAL-03 | Partitions conditionnelles : 73 tests ignorés malgré les flags disponibles ; garde de runner renvoie désormais 5 si des tests restent ignorés. | Reconstruire les fixtures applicables, relancer en mode dédié et justifier chaque non-applicable. | Ouvert |
| QUAL-04 | Aucune sauvegarde MySQL historique représentative n'a été fournie pour la montée vers les migrations 186–191. | Les installations fraîches et rejeux fictifs ont été exécutés ; cette montée historique reste non démontrée. | Réserve explicite |

Les sources exactes et empreintes des 31 fichiers de tests reportés sont dans `integration-tests-qualifies.json`. Les réserves ne doivent pas être effacées par une simple mise à jour de compteur.
