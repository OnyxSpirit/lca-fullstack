# Diagnostic initial de l'environnement

| Élément | État observé | Incidence |
|---|---|---|
| Système | Ubuntu 24.04.5 LTS, Linux 6.8.0-90-generic, x86_64 | Compatible avec Docker Rootless |
| Processeur | 4 cœurs | Parallélisme de test à limiter |
| Mémoire | 15 Gio au total, 2,4 Gio disponibles ; échange de 2 Gio saturé | Éviter plusieurs MySQL simultanés |
| Disque | 3,2 Go libres sur 435 Go | Espace supplémentaire nécessaire avant copie et images indépendantes |
| Node/npm hôte | 24.11.1 / 11.7.0 | Node 22 à fournir dans le laboratoire |
| Docker/Compose | 29.10.0 / 5.8.0 | Versions présentes |
| Docker Rootless | `dockerd-rootless.sh`, `rootlesskit`, `slirp4netns` présents ; `uidmap` absent | Démarrage dédié non prêt |
| Sous-identifiants | `silva:100000:65536` dans `subuid` et `subgid` | L'utilisateur dédié doit recevoir des plages distinctes |
| Espaces utilisateur | `kernel.unprivileged_userns_clone=1` ; `unshare -Ur true` réussit | Précondition partielle satisfaite |
| Cgroups | cgroup v2 avec contrôleurs CPU, I/O, mémoire et processus | Limites possibles après configuration |
| Contexte Docker | `default` vers `/var/run/docker.sock` uniquement | Aucun démon indépendant démontré |
| Privilèges Codex | `sudo` bloqué par `no new privileges` | Intervention administrative externe nécessaire |

L'inventaire en lecture seule du démon principal a identifié les services LCA, leurs bases MySQL et volumes, ainsi que des anciens conteneurs de qualification. Aucune ressource n'a été arrêtée, supprimée ou recréée. Les ports n'ont pas pu être inventoriés via `ss` dans le bac à sable (`netlink` interdit) ; ils devront être contrôlés avant l'allocation des ports du laboratoire.

Le répertoire du projet occupe environ 450 Mio hors dépendances et `.git` ; les dépendances installées occupent environ 164 Mio dans le backend et 293 Mio dans le frontend. La copie et les installations ne doivent commencer qu'après attribution d'un espace adapté.
