# Rapport de non-régression

La suite frontend complète a exécuté 234 fichiers : 234 réussis, 0 échec, 0 ignoré, durée 574,792 s. Les builds frontend/backend et les tests ciblés sont réussis.

La première suite backend en bac à sable avait produit des faux échecs de sockets et sous-processus PDF. La relance finale hors bac à sable a recensé 2 403 tests : 2 295 réussis, 0 échec et 108 ignorés, en 813,206 s. Ces 108 activations ont ensuite été inventoriées et exécutées séparément sur Node.js 22.23.2/MySQL 8.4.11 : huit partitions à code 0, 136 tests TAP réussis et un test délégué au provisioning dédié, lui-même réussi dans une suite 3/3. WSS/TLS dédié réussit 1/1. Aucun ignoré standard n'est assimilé à une réussite sans preuve séparée.
