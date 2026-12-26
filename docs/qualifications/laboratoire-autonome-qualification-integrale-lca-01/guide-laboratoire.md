# Guide du laboratoire autonome LCA

## Frontière et état actuel

Le laboratoire réside dans `/srv/lca-codex-lab`, sous l'utilisateur non privilégié `lca-codex-lab` (UID 1001). Le projet indépendant est dans `/srv/lca-codex-lab/workspace/lca-fullstack`. Docker Rootless utilise `/run/user/1001/docker.sock` et stocke ses objets dans `/srv/lca-codex-lab/.local/share/docker`. Son ID attendu est `53cd447e-a901-4cd9-9172-be957e10831e`.

Le démon principal `/var/run/docker.sock`, ses conteneurs, réseaux, volumes et bases sont hors périmètre. Il est interdit de le modifier dans cette mission. La garde `scripts/lca-lab/lab-docker.sh` impose le socket, l'UID propriétaire, l'ID du démon, son stockage et le mode Rootless à chaque commande Docker du laboratoire. Appeler ce script avec `bash`, car le fichier n'est pas marqué exécutable.

## Vérification rapide

Depuis le projet principal :

```bash
bash scripts/lca-lab/status.sh
```

La commande affiche le démon, l'espace utilisable, les images et les conteneurs Rootless. Elle doit échouer si le démon ne correspond plus à l'identité attendue. Toutes les commandes Docker ci-dessous sont préfixées par `bash scripts/lca-lab/lab-docker.sh` ; ne pas utiliser un `docker` nu pour les ressources du laboratoire.

## Configuration déjà effectuée

- Utilisateur `lca-codex-lab`, sous-UID et sous-GID `165536:65536`, `loginctl` linger activé.
- `uidmap` et `fuse-overlayfs` installés ; Docker Rootless actif.
- ACL de `silva` sur le socket Rootless et le répertoire de travail ; ACL de l'utilisateur dédié sur la copie indépendante.
- Images `mysql:8.4`, `node:22-bookworm-slim`, `alpine:3.21` présentes dans le seul démon Rootless.
- Réseau et volume fictifs `lca-lab-isolation-probe` créés, supprimés puis recréés sans changement constaté dans les inventaires du Docker principal.

## Synchronisation et protection des données

`bash scripts/lca-lab/initial-sync.sh` a créé la copie initiale. Ce script refuse de remplacer une copie déjà présente. Il exclut `.git`, `.env`, clés, certificats, dumps, données de production, dépendances et sorties de compilation. Toute synchronisation ultérieure doit comparer le manifeste `manifest-reference.json` à la source et préserver les modifications éventuellement réalisées dans les deux copies ; ne pas appliquer `rsync --delete` ni écraser toute la copie.

La copie initiale contient les 75 chemins de fichiers modifiés ou nouveaux recensés avant la mission. Le manifeste `manifest-reference.json` fixe leurs empreintes initiales. Les corrections de tests qualifiées et reportées sont tracées dans `integration-tests-qualifies.json` ; comparer ce registre avant toute nouvelle synchronisation.

## Démarrage, arrêt et récupération

Le service utilisateur `docker.service` du compte dédié est activé avec linger et reste disponible sans session ouverte. Le script `status.sh` est le premier contrôle après une interruption. Ne pas redémarrer le démon si l'ID attendu a changé avant d'avoir identifié la cause et les ressources présentes. Les conteneurs de qualification futurs devront être nommés et étiquetés pour permettre leur identification sûre.

Le laboratoire est opérationnel : Node 22, MySQL 8.4, Nginx et TLS/WSS ont été utilisés dans les campagnes automatisées. `lca-lab-mysql-84` et le réseau `lca-lab-qualification-net` restent les ressources fictives de qualification. Les conteneurs HTTP et WSS éphémères ont été arrêtés après leurs preuves. Avant une reprise, contrôler l'identité du démon et les labels de chaque ressource ; ne jamais nettoyer le démon principal.

## Capacité matérielle

Le disque `/dev/sda2` avait environ 87 Go disponibles lors de la reprise du 20 décembre 2026. Vérifier `df -h /srv/lca-codex-lab/workspace` avant une campagne volumineuse. Limiter les opérations lourdes à une à la fois et éviter plusieurs instances MySQL simultanées sur la machine de 4 cœurs et 15 Gio de RAM. Le montage `/` est en lecture seule dans le bac à sable Codex, tandis que la vue hôte autorisée permet les écritures du laboratoire ; cette différence de vue ne constitue pas une erreur du disque.

## Intégration finale

Seules les corrections développées et qualifiées dans la copie du laboratoire pourront être reportées dans le projet principal après comparaison différentielle et contrôle du manifeste préexistant. Aucun commit, push, déploiement ni migration sur une base principale n'est autorisé.

## Image de test documentaire et montages

Construire l'image réutilisable avec `bash scripts/lca-lab/lab-docker.sh build --tag lca-lab-node-test:22 --file scripts/lca-lab/NodeTest.Dockerfile scripts/lca-lab`. Elle ajoute Poppler et Tesseract français/anglais à Node 22. Les tests historiques lisent certains chemins absolus `/backend-node` et `/frontend` et les PDF relatifs `../docs` : monter ces trois sous-répertoires du laboratoire dans le conteneur et travailler depuis `/backend-node`. Le frontend utilise `/frontend` comme répertoire de travail. Une image Node seule produit de faux échecs `ENOENT` et `pdftotext ENOENT`.

La base MySQL fictive `lca_lab_integrations` tourne dans `lca-lab-mysql-84` sur `lca-lab-qualification-net`, sans port publié. Le volume `lca-lab-mysql-data` est exclusif au démon Rootless. Le bootstrap existant l'a créée jusqu'à la migration 191 et son rejeu a réussi. Une seconde base fictive fraîche a également atteint 191. Le test d'amorçage administrateur s'est exécuté sur `lca_lab_seed_admin_test`. Les tests qui créent des bases temporaires exigent des droits MySQL supplémentaires sur cette instance fictive seulement.

## Lancement des partitions MySQL

La commande `bash scripts/lca-lab/run-integration-shard.sh INDEX 8` vérifie le démon Rootless et utilise l'image de test, les montages, la base fictive et les journaux de la partition. Le fichier `/srv/lca-codex-lab/workspace/lca-fullstack/.lab-config/integrations.env` contient uniquement les identifiants fictifs du laboratoire ; il n'est pas synchronisé vers le projet principal. Les preuves se trouvent dans `.lab-proofs/integrations-shardINDEX`. Le runner conditionnel retourne désormais un échec explicite tant qu'un test est ignoré.

## WSS/TLS de qualification

Les fichiers `scripts/lca-lab/nginx-wss.conf` et `nginx-urgent-wss.conf` définissent deux proxys de qualification internes au réseau Rootless. Le certificat et la clé fictifs sont conservés exclusivement dans `.lab-config/wss` de la copie ; la clé n'est pas copiée dans le projet principal. Le certificat possède le SAN `lca-lab-wss-proxy`. Les tests exigent `LCA_WSS_URL=wss://lca-lab-wss-proxy:8443/socket.io/?EIO=4&transport=websocket` et `LCA_WSS_CA_PATH` pointant vers ce certificat monté dans le conteneur Node. La preuve réussie est conservée dans `.lab-proofs/wss-proxy-test.log` et `.lab-proofs/urgent-wss-test.log`. Ne pas désactiver la validation TLS pour rejouer ces tests.
