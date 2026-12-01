# Rapport des devis Magasin

Le devis Magasin est distinct d’une vente physique. Il référence le client, l’agence et les pièces du catalogue, fige prix, remise, fiscalité et devise, puis suit `Brouillon → Émis → Accepté` ou `Refusé`.

La création possède une clé d’idempotence et ne lit pas le stock comme condition d’acceptation. Le détail calcule à la lecture stock physique, réservé, disponible et manquant. L’émission archive un PDF GED. L’acceptation est verrouillée et crée exactement une commande client ; deux acceptations concurrentes ont produit une seule commande et aucune commande fournisseur.

L’interface permet recherche par devis/client, recherche de pièces par référence/désignation, quantité entière positive, affichage du disponible, émission, consultation du PDF, acceptation et refus motivé. Le texte précise qu’aucune réservation n’est faite au chiffrage.

Le test HTTP/MySQL a validé une ligne de quantité quatre avec stock nul, émission, PDF, concurrence, unicité, absence d’achat automatique et rejet inter-agences.

## Reprise du 30 novembre 2026

Le rejeu de la création ramène le même identifiant avec HTTP 200 et le marqueur de doublon. Le PDF relu confirme la quantité quatre, le HT de 100 000 XAF et le TTC de 118 900 XAF. Stock suffisant, stock partiel et refus navigateur restent à qualifier. [TAP MySQL, sous-test 29](preuves/integrations-final3/journaux/integrations-sans-wss.log#L650).

Les essais complémentaires couvrent le stock suffisant (6 physiques pour 4 demandées), le stock partiel (3 physiques, 1 réservé, 4 demandées), la persistance du refus et le refus d’une acceptation ultérieure. Avec deux pièces à 10 000 XAF et une remise de 1 000 XAF, le devis porte 19 000 XAF HT et 22 591 XAF TTC. Une remise au-delà de la ligne reçoit HTTP 400. [Journal](preuves/reprise-2026-11-30/magasin-http.log)

## Seconde reprise du 30 novembre 2026

CHR-14, CHR-15 et CHR-16 ont créé puis émis les devis Magasin à travers HTTPS. La consultation est déclenchée en interface et les PDF sont extraits depuis la même session authentifiée. [PDF, captures et états](preuves/cloture-tls-2026-11-30/chromium/).

### Qualification complémentaire Global 04

Le devis a été rapproché d’une vente directe sur deux lignes remisées avec une remise globale. Le net HT de 279 000 FCFA et la TVA de 52 731 FCFA concordent avec la facture. Le cumul invalide de deux modes a été rejeté avec conservation des réservations. [Trace](../../corrections/correctif-qualification-lca-global-04/preuves/http-remises-magasin.log)
