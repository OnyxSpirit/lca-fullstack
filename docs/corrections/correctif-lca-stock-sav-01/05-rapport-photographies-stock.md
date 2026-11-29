# Rapport photographies Stock

La projection utilise désormais `COALESCE(image individuelle, illustration de commande)` et expose la source `vehicle` ou `order`. Le fichier commun n'est pas dupliqué et sa suppression n'est jamais couplée à celle d'une image individuelle.

Preuves acquises : build backend, test `STOCK-SAV-API-01`, build frontend, tests de stabilisation et Chromium réel. La commande `CMD-000002` affiche 10/10 illustrations avant réception, conserve 10 véhicules après réception de 4 puis des 6 restants, donne la priorité à une image individuelle et revient à l'illustration commune après retrait. La reconnexion officielle 2FA a également réussi.
