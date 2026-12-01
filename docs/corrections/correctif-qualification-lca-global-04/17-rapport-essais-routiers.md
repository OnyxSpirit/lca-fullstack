# Retour d'essai routier

La garde du retour traite le statut de l'essai et le kilométrage. Le parcours Showroom ouvre l'action pour un essai en cours avec la permission `showroom.status.update`. La durée planifiée sert à la planification et à l'affichage. Aucun contrôle de durée minimale de retour n'a été constaté dans ce parcours.

Dans une agence fictive dédiée au Showroom sur MySQL isolé, le départ via HTTP a renvoyé 201. La tentative de retour avec un compteur inférieur a renvoyé 400. Le retour valide a renvoyé 200, avec un départ et un retour dans la même seconde malgré les 30 minutes prévues. MySQL a confirmé l'état terminé, les observations, le conseiller, le kilométrage à 102 et le véhicule disponible. La fiche d'essai a été générée en GED. Une seconde demande de retour a renvoyé 409.

L'essai portait sur une visite Showroom. La synchronisation d'une visite d'origine CRM dans deux navigateurs, la restitution avec d'autres engagements et la détection intermodulaire des doublons restent ouvertes.

Le CRM repère également les essais actifs reliés au même client dans l’agence. Le Showroom signale un essai actif ailleurs que dans la visite courante, sans exposer l’identifiant d’une autre visite. Le test HTTP vérifie les deux indications avant et après le retour, le refus du même véhicule (409), le retour en une seconde et la présence du véhicule sans version catalogue dans le détail de visite. La synchronisation de ces indications entre navigateurs sur WSS reste ouverte.
