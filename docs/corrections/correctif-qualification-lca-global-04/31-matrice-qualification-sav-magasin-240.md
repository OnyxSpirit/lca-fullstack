# Matrice des 240 scénarios SAV et Magasin

La [matrice SAV Magasin 03](../../evolutions/evolution-lca-sav-magasin-03/23-matrice-tests-evolution.md) comptabilise 165 scénarios sur 240. Il reste 75 scénarios pour le total et 78 pour satisfaire les minima de tous les domaines.

Six scénarios de fiscalité, de déduction et de devis SAV ont été rapprochés des sorties HTTP/MySQL de Global 04. Les scénarios de calcul isolé et les cas déjà inscrits restent hors de ce nouveau décompte. [Assertions de recette](../../evolutions/evolution-lca-sav-magasin-03/23-matrice-tests-evolution.md#rattachement-des-preuves-global-04)

Les exécutions Chromium ajoutent deux cas historiques distincts, la préparation de l’OR accepté en OR01 et la contention SAV–Magasin sur un stock commun. Le parcours CHR-17 consolide la preuve de la commande client et de son reliquat déjà couverte dans la matrice. [Preuves et périmètre Chromium](30-rapport-levee-reserves-sav-magasin-03.md)

Trois contrôles des états comptables HTTP sont rattachés au grand livre, à la balance et au contrôle de séquence du journal après règlement du diagnostic.

Trois refus de réservation couvrent la référence différente, le stock d’une autre agence et la quantité supérieure au reliquat. Les trois réponses HTTP 409 et l’absence d’effet en base sont vérifiées sur MySQL.
