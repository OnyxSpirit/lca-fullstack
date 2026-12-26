# Rapport consolidé de qualification technique LCA

**État au 20 décembre 2026 — verdict : qualification intégrale non acquise.** Ce rapport conserve les preuves et les réserves ; il ne certifie pas une campagne globale réussie. Les détails chronologiques sont dans `etat-avancement.md`, les résultats par suite dans `matrice-qualification.md` et les causes dans `registre-anomalies.md`.

## 1. Synthèse exécutive

Le laboratoire Docker Rootless indépendant est opérationnel. Les deux compilations Node 22, l'installation MySQL 8.4 jusqu'à la migration 191, le rejeu sur base fictive, les tests PDF/OCR et les scénarios HTTP/TLS/WSS dédiés ont réussi. Les suites globales et les intégrations conditionnelles ne satisfont pas encore les critères de clôture : 30 échecs frontend, 25 échecs backend et 73 tests ignorés subsistent après relances ciblées dédupliquées. Aucune sauvegarde historique représentative n'est disponible.

## 2–6. Environnement, architecture, Rootless et isolation

Ubuntu Noble, machine de 4 cœurs et environ 15 Gio de mémoire vive. Le disque `/dev/sda2` disposait d'environ 87 Go libres à la dernière reprise. Le compte `lca-codex-lab` (UID 1001) possède les plages `subuid/subgid` et son propre démon Docker Rootless, socket `/run/user/1001/docker.sock`, stockage `/srv/lca-codex-lab/.local/share/docker`, ID `53cd447e-a901-4cd9-9172-be957e10831e`. Réseau, volume et base fictifs sont réservés au laboratoire. La suppression puis recréation de ressources fictives de preuve n'a pas modifié l'inventaire du Docker principal. Aucun port de MySQL, HTTP ou WSS de qualification n'a été publié sur l'hôte.

## 7–9. Ressources, scripts et inventaire

Node 22, MySQL 8.4.13, image documentaire Poppler/Tesseract et Nginx TLS sont installés dans le seul laboratoire. Les scripts `scripts/lca-lab/` imposent la vérification du démon et les montages attendus ; `guide-laboratoire.md` indique leur emploi. L'inventaire AST recense 196 sources d'intégration conditionnelle. Les huit partitions initiales contiennent 226 cas individuels, dont 73 ignorés. Le garde du runner échoue explicitement lorsqu'un compteur `skipped` est positif ou absent.

## 10. Réconciliation historique

La mission T-FIN précédente annonçait 195 intégrations et 85 ignorés. Le présent inventaire compte 196 sources après le scénario de règlements automobiles ajouté ; les 85 ignorés historiques sont listés dans `85-ignores-historiques.tsv`. Les 73 ignorés des huit partitions de cette campagne figurent dans `ignores-partitions-initiales.tsv`. Les chiffres ne sont pas interchangeables : ils portent sur des exécutions et périmètres différents.

## 11–12. Frontend et backend

Frontend avec montages complets : 1 150 tests, 1 111 réussis, 39 échoués, zéro ignoré. Neuf échecs distincts ont ensuite réussi dans leurs relances ciblées ; 30 restent ouverts. Backend avec montages complets : 2 548 tests, 2 315 réussis, 36 échoués, 197 ignorés. Onze échecs distincts ont été levés par relance ciblée ou correction de montage ; 25 restent ouverts. Les journaux globaux restent inchangés et ne doivent pas être présentés comme des campagnes réussies.

## 13–14. MySQL et migrations

Le bootstrap existant a posé 121 entrées de journal jusqu'à la version 191 sur la base fictive, sans étape `FAILED_PARTIAL` ni `RUNNING`. Un rejeu a réussi sans erreur et une seconde base fictive fraîche a atteint 191. La montée 186–191 depuis une copie historique représentative n'a pas été exécutée, faute de sauvegarde fournie. Aucune migration historique, aucun checksum ni runner de migration n'a été modifié pendant cette mission.

## 15–19. RBAC, documents, finances, comptabilité, WSS/TLS

Des scénarios RBAC et d'amorçage administrateur ont été exécutés sur données fictives ; l'amorçage a réussi 3/3. Les règles de scopes `OWN` et `AGENCY` restent vérifiées par les tests relancés. Les 163 tests documentaires et le scénario OCR image de deux pages ont réussi avec Poppler/Tesseract. Le scénario de règlement final automobile a réussi sur MySQL. Les exclusions de double comptabilisation Treasury ont une relance ciblée 4/4 ; la qualification comptable globale demeure ouverte. Santé HTTPS 200 avec certificat validé et deux tests WSS dédiés réussis 1/1 chacun.

## 20. Qualification par module

La matrice de qualification distingue les preuves récentes par domaine. Les modules CRM, ventes, livraison, SAV, RH, trésorerie et comptabilité comportent encore des échecs de suite standard ou des scénarios conditionnels non exécutés. Il serait inexact de les déclarer qualifiés intégralement sur la base de leurs seules relances ciblées.

## 21–24. Anomalies, causes, corrections et non-régression

Le registre identifie les causes vérifiées : montages manquants, outils PDF absents au premier passage, fixtures MySQL figées, anciennes assertions de présentation ou de chaîne source, et préconditions historiques indisponibles. Trente et un fichiers de tests ont été reportés après qualification différentielle. Les assertions métier et les permissions applicatives n'ont pas été affaiblies pour masquer un échec. Les relances ciblées réussies sont consignées dans `etat-avancement.md`; aucun nouveau passage global favorable n'est revendiqué.

## 25–28. Fichiers, migrations, intégration et vérification

Les 31 fichiers de tests reportés, leurs empreintes initiales et finales sont listés dans `integration-tests-qualifies.json`. Les scripts du laboratoire et le runner conditionnel sont présents dans le projet principal. Les migrations 186–191 préexistaient à cette campagne de laboratoire et sont restées inchangées. Les corrections de tests ont été copiées après comparaison différentielle ; aucune modification utilisateur préexistante n'a été effacée. Les fichiers reportés sont comparés octet par octet à la copie du laboratoire, et `git diff --check` ainsi que les contrôles de syntaxe shell ont réussi lors des contrôles ciblés.

## 29–30. Réserves et verdict

Réserves bloquantes : 30 échecs frontend, 25 échecs backend, 73 tests conditionnels initialement ignorés dont les préconditions applicables restent à reconstruire, et absence de copie historique pour la montée des migrations 186–191. Le verdict final de qualification intégrale est **défavorable à ce stade**. Le laboratoire lui-même est exploitable et isolé. Aucun commit, push, déploiement, recette fonctionnelle ou visuelle manuelle n'a été effectué.
