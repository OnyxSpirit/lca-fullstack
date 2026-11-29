# Rapport navigation des commandes

L'ouverture depuis une commande bascule sur le stock, fixe `vehicleOrderId`, réinitialise les filtres incompatibles et affiche une bannière de filtre supprimable. L'API conserve les véhicules associés quel que soit leur état de réception.

Les assertions de contrat et le parcours Chromium réussissent. Le filtre explicite de `CMD-000002` conserve exactement les 10 véhicules avant réception, après réception partielle de 4 et après réception des 6 restants.
