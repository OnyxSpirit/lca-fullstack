# Rapport temps réel

Les nouveaux événements sont émis uniquement après validation de la transaction : création et mise à jour du devis, création du besoin d’approvisionnement et changements de diagnostic/facture via les événements existants.

Le frontend invalide les clés de cache `part-quotations`, `service-diagnostics`, factures et ressources Pièces concernées. L’événement ne transporte pas de données financières confidentielles inutiles ; le client relit l’API autorisée.

La séparation par room d’agence et la révocation de session restent celles de Socket.IO existant. Aucun second canal temps réel n’est créé.

La preuve finale doit comprendre A1 émetteur, A2 même agence, B1 autre agence, ainsi que WSS/TLS réel. À ce stade, ce rapport décrit l’implémentation mais n’anticipe pas le verdict des parcours conditionnels.
