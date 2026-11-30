# Rapport temps réel

Les nouveaux événements sont émis uniquement après validation de la transaction : création et mise à jour du devis, création du besoin d’approvisionnement et changements de diagnostic/facture via les événements existants.

Le frontend invalide les clés de cache `part-quotations`, `service-diagnostics`, factures et ressources Pièces concernées. L’événement ne transporte pas de données financières confidentielles inutiles ; le client relit l’API autorisée.

La séparation par room d’agence et la révocation de session restent celles de Socket.IO existant. Aucun second canal temps réel n’est créé.

La preuve finale doit comprendre A1 émetteur, A2 même agence, B1 autre agence, ainsi que WSS/TLS réel. À ce stade, ce rapport décrit l’implémentation mais n’anticipe pas le verdict des parcours conditionnels.

## Reprise du 30 novembre 2026

Le WSS historique de SAV-02 démontre l’upgrade authentifié, la reconnexion et les rejets de jeton invalide et de session révoquée dans cet environnement. Ces preuves sont conservées comme référence. Les actualisations visibles de la mission courante avec A1/A2/B1 restent à établir.

### Vérification navigateur sur les sources finales

A1 a accepté le tarif gratuit depuis D02. A2, connecté dans un autre contexte navigateur et avec une permission dynamique `AGENCY` de la même agence, a vu apparaître « Diagnostic gratuit » dans la fiche ouverte, sans navigation ni rechargement. B1, authentifié dans une autre agence, ne voyait pas le diagnostic et n’a reçu aucune trame de sa tarification. Les deux observateurs avaient établi leur connexion Socket.IO avant l’action. [Journal](preuves/reprise-2026-11-30/chromium-realtime-http.log) · [Captures](preuves/reprise-2026-11-30/chromium/)

Le test valide cet événement en WS local. Le WSS avec chaîne de confiance vérifiée, la révocation dans la topologie finale, le changement d’agence et les actions logistiques et financières restantes demeurent ouverts. La revue automatique a refusé la création du proxy Nginx de recette.

## Seconde reprise du 30 novembre 2026

HTTPS vérifie la CA locale et le nom `localhost`. Le test Socket.IO passe par le proxy et valide session persistée, reconnexion, invalidité et révocation. Le jeton expiré est rejeté dans un contrôle séparé. Chromium confirme en WSS l’actualisation visible du tarif, de l’ouverture et de la conclusion dans A2, sans trame ni dossier dans B1 pour ces actions. CHR-19 reste partiel pour le changement d’agence, les autres événements et les révocations visibles. [TLS](preuves/cloture-tls-2026-11-30/chaine-tls.txt) · [Upgrades 101](preuves/cloture-tls-2026-11-30/upgrades-101.txt) · [Navigateur](preuves/cloture-tls-2026-11-30/chromium-wss.log).

La facture apparaît dans A2 après émission et le solde devient 19 500 XAF après paiement. B1 ne reçoit ni trame ni ligne. Le rejeu attribue explicitement la permission de lecture des paiements. [Preuve WSS](preuves/cloture-tls-2026-11-30/chromium-finance-wss-final.log)

Le changement d’agence dans le menu de l’ERP a fait disparaître le diagnostic de l’agence A dans A2. La clôture effectuée ensuite par A1 ne transmet aucune trame à A2 après la bascule ni à B1. [Journal](preuves/cloture-tls-2026-11-30/chromium-agence.log)
