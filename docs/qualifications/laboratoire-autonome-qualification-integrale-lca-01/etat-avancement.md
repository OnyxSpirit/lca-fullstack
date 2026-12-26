# État de reprise — laboratoire autonome LCA

## Phase en cours

Isolation du laboratoire Rootless démontrée pour les ressources Docker fictives ; préparation de l'environnement Node.js 22 et MySQL 8.4. La qualification globale de l'ERP n'a pas encore été exécutée dans ce laboratoire.

## Travaux terminés

- Manifeste SHA-256 des 75 fichiers modifiés ou nouveaux préexistants établi avant la copie ; aucun fichier préexistant écrasé.
- Diagnostic initial ciblé et inventaire des ressources Docker principales conservés.
- Utilisateur dédié `lca-codex-lab` (UID 1001), plages subuid/subgid distinctes, linger activé et Docker Rootless opérationnel avec socket `/run/user/1001/docker.sock`.
- Démon Rootless ID `53cd447e-a901-4cd9-9172-be957e10831e`, stockage `/srv/lca-codex-lab/.local/share/docker`, garde d'identité `scripts/lca-lab/lab-docker.sh` vérifiée.
- Utilisateur dédié sans accès au socket du Docker principal ; aucune opération d'écriture effectuée sur ce démon.
- Réseau et volume fictifs `lca-lab-isolation-probe` créés, supprimés et recréés dans le seul démon Rootless après accord explicite du responsable. Réseau recréé ID `00e3b4b89854eba36fd39c34431a74039de75deb2173e1585be23eb6b8a50e3f`, sans conteneur ; les listes des conteneurs, réseaux et volumes principaux sont identiques aux inventaires antérieurs.
- Copie indépendante filtrée créée dans `/srv/lca-codex-lab/workspace/lca-fullstack`, environ 234 Mo. Les 75 chemins du manifeste y sont présents ; 74 empreintes inchangées, une différence attendue pour `backend-node/scripts/qualification-conditional-integrations.sh`, ajusté après le manifeste pour le nouveau test conditionnel.
- Inventaire statique des 196 fichiers de tests conditionnels et rapprochement des 85 tests ignorés dans l'ancien journal global établis. Ces tests restent à exécuter dans leurs modes appropriés.

## Contraintes et réserves actives

- Ubuntu 24.04.5, noyau 6.8, 4 cœurs, 15 Gio de RAM ; Node.js 22 requis dans le laboratoire, Node.js 24 sur l'hôte.
- `df` annonce environ 1,7 Go disponibles à l'utilisateur non privilégié sur `/dev/sda2` après installation des images MySQL et Node. Le responsable a indiqué qu'il libérerait 8 Go supplémentaires. Suspendre les écritures volumineuses jusqu'à confirmation de cet espace.
- Images `mysql:8.4`, `node:22-bookworm-slim` et `alpine:3.21` installées uniquement dans le Docker Rootless. Node.js 22.24.0 et npm 10.9.9 vérifiés dans un conteneur éphémère sans réseau ; Nginx et dépendances restent à installer.
- La copie ne contient pas les fichiers `.env`, clés privées, sauvegardes SQL ni volumes principaux. Les accès par conteneur et l'absence de collision de ports restent à prouver avant qualification complète de l'isolation applicative.
- Aucune sauvegarde historique représentative n'est disponible selon le responsable ; les migrations devront être qualifiées avec des fixtures historiques fictives et la limite de représentativité sera documentée.

## Travaux restants

1. Finaliser les contrôles d'isolation applicative, les ports, la capacité matérielle et les scripts reproductibles.
2. Installer l'environnement de référence Node.js 22 / MySQL 8.4, initialiser les données fictives, préparer les suites dédiées.
3. Exécuter et réconcilier les tests frontend, backend et conditionnels MySQL, HTTP, WebSocket/WSS, TLS, documents, migrations, RBAC et finances.
4. Corriger uniquement les anomalies confirmées, requalifier le périmètre impacté, intégrer différentiellement les changements qualifiés.
5. Vérifier l'état intégré puis produire les cinq livrables finaux et un verdict étayé.

## Dernière preuve valide et prochaine action

Dernière preuve : conteneur éphémère Alpine démarré dans le réseau fictif avec volume fictif en lecture seule, puis conteneur Node.js 22 sans réseau et en lecture seule ; images MySQL 8.4 et Node.js 22 disponibles. Prochaine action : attendre la confirmation d'espace libre supplémentaire, puis initialiser MySQL et les dépendances du projet dans le laboratoire.

## Reprise du 20 décembre après libération d'espace

- Le disque offre désormais 87 Go utilisables au contrôle de reprise ; Docker Rootless garde l'ID attendu et aucun conteneur non identifié n'était présent.
- Réseau `lca-lab-qualification-net` et volume `lca-lab-mysql-data` créés uniquement dans Rootless. MySQL 8.4.13 sur `lca-lab-mysql-84`, base fictive `lca_lab_integrations`, sans port publié vers l'hôte. L'utilisateur fictif a reçu les droits de créer des bases temporaires, requis par les tests de migration ; ce droit ne concerne aucune instance principale.
- `deploy/mysql.cnf`, omis par la copie initiale, a été recopié ; `initial-sync.sh` inclut désormais `deploy` avec ses filtres de secrets.
- `npm ci` backend (400 paquets) et frontend (203 paquets) sous Node 22.24.0, puis les deux compilations : succès.
- Bootstrap MySQL neuf : baseline et migrations jusqu'à 191, zéro avertissement. Postconditions : 121 lignes dans `schema_migrations`, version maximale 191, zéro étape en échec ou en cours. Rejeu sur base versionnée : niveau 191, zéro avertissement.
- Test MySQL `finalisation-sale-payments` : 1 réussi, zéro échec, zéro ignoré.
- Suite frontend globale : 1125 tests, 1077 réussis, 48 échoués, zéro ignoré. Parmi les 48, 4 erreurs ENOENT, 29 assertions et 15 autres à classer. La suite n'est pas qualifiée.
- Suite backend standard : 2298 tests, 2007 réussis, 94 échoués, 197 ignorés. Parmi les 94 échecs, 45 erreurs ENOENT et 26 assertions à réexaminer avec montages et outils complets. Les tests ignorés exigent les suites dédiées.
- Requalification ciblée de deux fichiers documentaires backend avec `/backend-node`, `/frontend` et `/docs` montés : 162 tests réussis sur 163. Le seul échec restant est `pdftotext` absent de l'image Node minimale ; image de test Poppler/Tesseract en préparation.
- Première partition des intégrations conditionnelles, après correction des droits MySQL fictifs : 29 tests, 21 réussis, zéro échec, 8 ignorés. Ces huit cas ne sont pas qualifiés. Plusieurs flags sont absents du runner ; trois tests multivéhicules utilisent un nom de base, un port et un fichier secret historiques figés. Ils nécessitent des fixtures isolées et une adaptation ciblée, sans affaiblissement des assertions.
- Les journaux de campagne restent dans `/srv/lca-codex-lab/workspace/lca-fullstack/.lab-proofs/` et n'ont pas été intégrés au projet principal.

Prochaine action : terminer l'image Node de test, rendre les montages et préconditions reproductibles, relancer les échecs imputables à l'environnement puis traiter les défauts restants. La qualification globale et l'intégration différentielle restent ouvertes.

## Environnement documentaire et HTTP

- L'image Rootless `lca-lab-node-test:22` (Node 22, Poppler, Tesseract français/anglais) a été construite. Avec les montages `/backend-node`, `/frontend` et `/docs`, les 163 tests ciblés des deux suites PDF précédemment affectées par `ENOENT` réussissent tous.
- Six fichiers frontend historiquement dépendants de ces montages ont été relancés : 31 tests réussis, zéro échec, zéro ignoré.
- Le backend compilé a démarré dans le réseau interne du laboratoire ; `/api/health` a répondu HTTP 200. Aucun port hôte publié ; le seul montage du conteneur était la copie backend en lecture seule. Le conteneur de preuve a été arrêté.
- Une vue du bac à sable Codex affichait `/dev/sda2` en lecture seule. Une vérification hors bac à sable a montré le système de fichiers hôte en lecture écriture et 87 Go disponibles ; il s'agit d'une restriction de la vue Codex, pas d'une panne disque démontrée. Les écritures du laboratoire sont désormais effectuées uniquement via le contexte autorisé hors bac à sable.
- La deuxième partition d'intégrations et la requalification de la suite backend standard avec montages complets sont en cours au moment de ce relevé. Leurs résultats ne doivent pas être présumés.

## Anomalies de tests isolées dans la copie

- `accounting-integration-collation.test.ts` supposait exactement quatre jointures protégées ; le service en possède désormais sept, toutes avec la collation vérifiée par la seconde assertion. L'assertion de cardinalité a été assouplie à « au moins quatre » dans la seule copie du laboratoire ; test ciblé réussi (1/1). Aucune règle comptable n'a été modifiée.
- `auth-session-revocation.test.ts` mockait `agency-rbac.service` sans l'export `resolveAgencyActorAuthority` désormais importé par les notifications. Le mock a été complété dans la seule copie du laboratoire ; les six scénarios ciblés de session et révocation réussissent. Aucun service d'authentification ni permission n'a été modifié.
- Plusieurs échecs historiques `commercial-residuals.test.ts` attendent des réponses 200/404 des anciennes routes `quotations`, alors que la finalisation pro forma désactive explicitement ce parcours avec HTTP 410. Leur statut d'obsolescence ou de remplacement doit être établi par les nouveaux tests pro forma avant toute modification des assertions.

## Résultats supplémentaires des partitions conditionnelles

- Partition 2 : 43 tests TAP, 37 réussis, zéro échec, 6 ignorés. Les six ignorés incluent un OCR réel depuis qualifié séparément (1/1), un test de reprise historique demandant une base au niveau 169 et trois anciens tests multivéhicules dépendant d'IDs figés.
- Partition 3 : 28 tests TAP, 16 réussis, 2 échoués, 10 ignorés. Les deux échecs ont été résolus dans la seule copie du laboratoire et relancés chacun avec succès : politiques fictives du devis/rapport diagnostic pour SAV/Magasin ; test de migration 173 déplacé vers un schéma temporaire propre. Aucun code métier ni runner MySQL modifié.
- Partition 4 : 27 tests TAP, 18 réussis, zéro échec, 9 ignorés. Les ignorés ne sont pas comptabilisés comme qualifiés.
- Le test OCR bancaire réel sur PDF image de deux pages réussit (1/1). Le test MySQL de consultation historique des devis et du parcours pro forma/vente directe réussit après acceptation explicite du nom de base de qualification `integrations` dans la garde du test (1/1).
- La suite backend standard avec les montages et outils complets : 2548 tests TAP, 2315 réussis, 36 échoués, 197 ignorés. Les 36 échecs demandent réconciliation ciblée ; deux ont déjà été corrigés et relancés dans la copie, sans intégration au projet principal.
- Un garde a été ajouté au runner conditionnel : toute sortie TAP avec compteur `skipped` non nul ou absent rend désormais la qualification en échec avec code 5, même si les assertions exécutées réussissent. Ce garde doit être vérifié sur les prochaines partitions.
- Partition 5 en cours lors de ce relevé ; un test de reprise DDL travaille dans une base temporaire `lca_m097_...`. Les partitions 6 à 8, WSS/TLS, la requalification globale et l'intégration différentielle restent à réaliser.

## WSS/TLS et partition 5

- Partition 5 : 21 tests TAP, 12 réussis, zéro échec, 9 ignorés. Le test long de reprise de migration 097 a réellement créé et supprimé ses schémas fictifs. Le runner exécuté pour cette partition avait déjà chargé son ancien contrôle de fin avant l'ajout du garde « skipped » : code de sortie 0 malgré 9 ignorés. Le résultat est explicitement **non qualifié** ; le garde doit être démontré sur une partition démarrée après sa modification.
- Proxy Nginx `nginx:1.27-alpine` interne au réseau Rootless, certificat autosigné fictif avec SAN `lca-lab-wss-proxy`, aucun port hôte publié. La requête HTTPS `/api/health` avec validation du certificat a répondu 200.
- Test `wss-proxy-mysql.integration.test.ts` : 1 réussi, zéro échec, zéro ignoré. Handshake Socket.IO, session persistée, jeton invalide et révocation vérifiés sous WSS/TLS.
- Test `urgent-notification-wss-mysql.integration.test.ts` : 1 réussi, zéro échec, zéro ignoré. Notification persistée, événement WSS, reconnexion, boîte de réception et idempotence vérifiés. Le test a écouté sur le réseau interne du laboratoire via `LCA_WSS_BIND_HOST=0.0.0.0` dans la seule copie du laboratoire ; le proxy a ciblé ce conteneur. Aucun port externe ni base principale.
- Les conteneurs WSS de preuve ont été arrêtés et retirés après contrôle de leur label `lca.lab=qualification`. MySQL fictif et journaux restent conservés. Partition 6 en cours ; 7 et 8 restantes.

## Garde de qualification et partition 6

- Partition 6 : 20 tests TAP, 11 réussis, zéro échec d'assertion, 9 ignorés. Le lanceur s'est terminé avec le **code 5**, conformément au nouveau garde : la partition est non qualifiée. La preuve du garde est dans `.lab-proofs/integrations-shard6/resultats/code-sortie-integrations-sans-wss.txt` et le journal correspondant.
- Partition 7 lancée, résultat encore inconnu. Aucun test ignoré n'a été assimilé à une réussite.

## Réconciliation initiale des huit partitions

- 226 tests individuels exécutés ou découverts : 150 réussis, 3 échoués et 73 ignorés. Les 3 échecs ont été relancés avec succès sur leurs fichiers après correction ciblée des fixtures de laboratoire ; les partitions initiales restent néanmoins non qualifiées en tant que campagnes globales.
- `ignores-partitions-initiales.tsv` rapproche les 73 tests ignorés de leurs sources et conditions détectées : 42 relèvent principalement de flags ou prérequis non activés, 25 de scénarios avec identifiants ou base historique figés, 6 de tests déjà activés séparément ou nécessitant un mode dédié. Deux titres paramétrés ont un score de rapprochement faible mais leur fichier SAV est identifié.
- Aucun des 73 ignorés n'est présenté comme réussi. Les tests WSS dédiés et l'OCR réel ont des preuves séparées, sans effacer les lignes `SKIP` des partitions initiales.
- Prochaine action : préparer des relances dédiées pour les conditions sans données historiques figées, puis reconstruire les fixtures historiques nécessaires et requalifier les assertions encore en échec.

## Qualification conditionnelle supplémentaire

- Campagne dédiée de 16 fichiers sélectionnés parmi les cas à flag absent : 27 tests individuels, 22 réussis, 5 échoués, zéro ignoré lors de la première passe. Les cinq échecs ont été corrigés uniquement dans les tests de la copie et relancés séparément avec réussite : quatre gardes de nom de base étendus à la valeur exacte `lca_lab_integrations` ; un attendu ancien `409` remplacé par `403` pour un acteur explicitement dépourvu de `document.signature.apply`, conforme au refus RBAC réellement observé. Les autres assertions métier et les permissions applicatives sont intactes.
- Les preuves sont `.lab-proofs/extra-stage1/tests.log`, `recheck-5.log` (quatre succès et un échec de permission), puis `direct-purchase-recheck.log` (succès). Aucune addition artificielle : les 27 cas sont distincts et ont chacun une exécution finale réussie.
- Les flags de cette passe restent à reporter au runner conditionnel principal après intégration différentielle des tests qualifiés. Les 25 tests à identifiants historiques figés, les scénarios demandant une base de version antérieure et les autres cas à prérequis spécifiques restent à traiter.

## Reprise ciblée après interruption — deuxième campagne supplémentaire

- L'appel d'outil précédent avait été refusé par le contrôle automatique pour limite d'utilisation avant toute exécution. À la reprise : les cinq fichiers du laboratoire ne contenaient pas `lca_lab_integrations`, aucun journal `recheck-7.log` n'existait, le démon Rootless avait toujours son ID attendu, MySQL fictif était actif et 87 Go restaient libres. Aucune modification incomplète n'a été constatée.
- La deuxième campagne supplémentaire avait exécuté 17 tests : 10 réussis, 7 échoués, zéro ignoré. Sept échecs provenaient d'anciennes gardes de nom de base ; cinq fichiers de la seule copie ont été adaptés au nom exact `lca_lab_integrations` sans modifier les assertions métier.
- Relance des sept scénarios : cinq réussis, deux parcours SAV encore en échec par doublons de données fictives de marques documentaires déjà héritées des migrations. La fixture `sav-internal-stock-return-mysql.integration.test.ts` a été rendue idempotente pour les insertions de types et politiques existants, avec maintien des exigences de signature/cachet. Relance finale des deux parcours : 2 réussis, zéro échec, zéro ignoré. Preuves `.lab-proofs/extra-stage2/recheck-7.log` et `sav-return-recheck.log`.
- Aucun code métier, aucun runner de migration et aucune ressource Docker principale n'ont été modifiés pendant cette reprise.

## Qualification frontend et amorçage administrateur

- Suite frontend globale relancée une seule fois avec les montages `/frontend`, `/backend-node` et `/docs` corrects : 1150 tests, 1111 réussis, 39 échoués, zéro ignoré. Le premier passage avait 48 échecs ; neuf étaient donc liés à des chemins d'environnement absents, sans correction applicative. Les 39 échecs restants sont listés dans le journal `.lab-proofs/frontend-complete-env.log` et doivent être traités.
- Deux fichiers backend dépendant du `docker-compose.yml` et des scripts hôte ont été relancés avec ces fichiers montés en lecture seule : 30 tests réussis, zéro échec. Les deux anciens `ENOENT` sont levés.
- Une base jetable `lca_lab_seed_admin_test` a été initialisée à 191 sur MySQL Rootless, sans administrateur de départ. Le test dédié d'amorçage concurrent et de rotation a exécuté 3 scénarios, tous réussis, zéro ignoré. Preuves `.lab-proofs/seed-admin-bootstrap.log` et `admin-provisioning-test.log`. Cette base reste distincte de `lca_lab_integrations`.

## Intégration différentielle partielle des corrections qualifiées

- 17 fichiers de tests corrigés et qualifiés individuellement ont été comparés avant intégration. Pour les cinq déjà modifiés avant cette mission, l'empreinte source était encore identique au manifeste initial ; les douze autres fichiers étaient inchangés dans le projet principal. Aucun conflit utilisateur.
- Ces 17 fichiers seuls ont été reportés depuis le laboratoire. `integration-tests-qualifies.json` conserve pour chacun l'empreinte avant et après. Vérification après intégration : 17/17 fichiers du projet principal sont octet pour octet identiques aux versions qualifiées de la copie ; `git diff --check`, `sh -n` du runner et `bash -n` des scripts du laboratoire réussissent.
- Cette intégration concerne uniquement les tests et leurs fixtures. Les scripts de laboratoire, le runner conditionnel, la qualification globale finale, les 39 échecs frontend, les 34 autres échecs backend initiaux et les cas conditionnels historiques restent ouverts. Aucun commit, push ou déploiement.

## Reprise ciblée du 20 décembre 2026

- Vérification ciblée après interruption : les 17 corrections de tests intégrées sont toujours présentes, les journaux frontend et backend sont complets, le laboratoire dispose de 87 Go libres. La vue du bac à sable monte `/dev/sda2` en lecture seule, conformément au comportement déjà identifié ; aucun nouvel incident de disque ni modification partielle n'a été détecté.
- Les 39 échecs frontend ont été rapprochés de leurs fichiers et messages, sans relancer la suite entière. Deux échecs CRM provenaient de tests saisissant une date ISO dans un champ qui affiche maintenant une date française. Seules les deux fixtures de tests `crm-appointment.behavior.test.ts` et `crm-appointment-duplicate-b341.behavior.test.ts` ont été adaptées à la saisie `JJ/MM/AAAA à HH:mm`, sans changer le code métier. Exécution ciblée dans Node 22 Rootless avec fuseau `Africa/Brazzaville` : 2 réussis, zéro échec, zéro ignoré. Leurs assertions sur mutation, UTC et refus de doublon ont été conservées.
- Le décompte résiduel du journal frontend global devient 37 échecs distincts non encore requalifiés, après soustraction de ces deux cas ciblés ; le journal initial reste inchangé et conserve 39 lignes `not ok`. Aucun succès global nouveau n'est revendiqué.
- Autres relances ciblées après lecture des contrats actuels : `treasury-foundation.test.ts` 5/5, `treasury-categories-ux.test.ts` 7/7, `navigation.test.ts` et `hr-remuneration-history-lca-04.test.ts` ensemble 25/25, `sav-invoice-document-action.test.ts` 1/1. Chacun avait un unique échec dans le passage global, sauf les deux fichiers de trésorerie qui en avaient deux chacun. Le résiduel frontend est donc **30 échecs distincts**. Les corrections ont touché uniquement des assertions de tests attachées à une ancienne représentation de date, de type TypeScript ou de formulaire ; les contrôles métier réellement applicables ont été conservés.
- Le registre différentiel compte désormais 24 fichiers de tests intégrés et qualifiés individuellement : 17 backend antérieurs et 7 frontend de cette reprise. La matrice et le registre d'anomalies distinguent les relances réussies du verdict global toujours défavorable.
- Deux tests backend statiques supplémentaires ont été relancés ensemble, 14/14 : inventaire conditionnel SAV/Magasin actualisé de 195 à 196 après ajout du test FIN, et nombre de routes CRM de 15 à 16 après ajout de la route de modèles. Les gardes OWN/AGENCY et les autres assertions sont inchangés. Le registre différentiel compte désormais 26 fichiers (19 backend et 7 frontend). Le résiduel backend du passage global est de 30 échecs distincts après les deux corrections backend de la reprise ; les deux `ENOENT` résolus par montage sont comptés séparément.
- Relances ciblées suivantes : RBAC facturation 8/8 avec permission d'encaissement calculée selon le type de facture ; automatisation comptable 4/4 avec les six types de mouvements réellement exclus ; CRM négociation et temps réel 12/12 sur les deux branches de vente ; livraison 7/7 avec passage de la vente à « livrée » seulement lorsque tous ses véhicules le sont. Un premier essai facturation sans variables MySQL fictives a échoué avant toute assertion et a été immédiatement relancé dans l'environnement correct ; il ne constitue pas un résultat métier. Aucun code métier modifié. Le registre différentiel compte 31 fichiers, et le résiduel backend est **25 échecs distincts**.
