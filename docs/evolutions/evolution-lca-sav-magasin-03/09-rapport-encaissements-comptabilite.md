# Rapport encaissements et comptabilité

## Réutilisation

L’évolution ne crée aucune table de paiement, caisse ou écriture. La facture diagnostic est une facture normale avec origine métier explicite ; son `balance_due` est initialisé au TTC. Les encaissements utilisent donc les routes, moyens de paiement, contrôles d’idempotence et transferts comptables déjà en place.

## Séparation des événements

- Réaliser un diagnostic n’encaisse rien.
- Émettre une facture n’atteste aucun paiement.
- Enregistrer un paiement ne constitue pas une sortie physique de pièce.
- Déduire le diagnostic de la réparation ne modifie pas silencieusement l’encaissement antérieur.

## Qualification

La création HTTP/MySQL confirme un solde ouvert de 29 500 sans OR. La suite globale conserve les tests de facturation, trésorerie et comptabilité ; les seize échecs initiaux étaient uniquement documentaires et leur rejeu Poppler a réussi. L’intégration conditionnelle complète est en cours et le parcours d’encaissement/comptabilisation CHR-09 reste requis avant clôture.

## Reprise du 30 novembre 2026

Les réussites transversales d’annulation de règlement, de journalisation et de comptabilisation unique sont conservées. Le test dédié s’arrête à une créance de 29 500 XAF. L’encaissement de cette créance, son transfert, le grand livre et la balance restent à relier à une preuve de bout en bout.

### Encaissement et transit rejoués

Sur la facture autonome fictive de **29 500 XAF**, un versement espèces de **10 000 XAF** puis un règlement de **19 500 XAF** soldent la créance. Le rejeu de la première clé retourne l’identifiant initial, et un versement supplémentaire est rejeté par HTTP 409. Deux mouvements entrants en trésorerie totalisent 29 500 XAF.

La caisse de transit ignorait initialement ces règlements et refusait le transfert. Ses deux calculs incluent désormais les factures issues d’un diagnostic autonome, avec le scope agence existant. Le même acteur habilité a initié et confirmé le transfert. Le rejeu retourne le même identifiant, le disponible passe de 29 500 à zéro et les mouvements de trésorerie restent au nombre de deux. [Avant correction](preuves/reprise-2026-11-30/finance-avant.log) · [Après correction](preuves/reprise-2026-11-30/finance-apres.log)

Les schémas fictifs ont produit trois écritures uniques et équilibrées. La créance comptable présente 29 500 XAF au débit et au crédit, le compte de prestation 25 000 XAF au crédit, la TVA 4 500 XAF au crédit et la caisse 29 500 XAF au débit. [Contrôle SQL et rejeu](preuves/reprise-2026-11-30/comptabilite-rejeu.log)

La preuve concerne le règlement en espèces et ce jeu de schémas. Les autres moyens, annulations, régularisations, variantes de déduction et le parcours CHR-09 restent ouverts.

Les routes grand livre, balance générale et journaux renvoient HTTP 200 pour le journal de recette. Elles confirment sept lignes, 59 000 XAF au débit et au crédit, un solde de créance nul et trois numéros consécutifs. [États comptables HTTP](preuves/reprise-2026-11-30/comptabilite-etats-http.log)

## Seconde reprise du 30 novembre 2026

Les nouveaux versements de qualification couvrent le règlement total et partiel d’une facture autonome avant émission du devis. Les assertions vérifient les montants persistés. La qualification comptable initiale reste documentée au-dessus. [Rejeu encaissement et déduction](preuves/cloture-tls-2026-11-30/deduction.tap).

CHR-09 a émis la facture, enregistré deux paiements espèces et confirmé le transfert de 29 500 XAF depuis les écrans. Les données SQL confirment le solde nul et l’identité du même acteur à l’initiation et à la confirmation. [Journal](preuves/cloture-tls-2026-11-30/CHR-09-https.log)

Les appels concurrents d’encaissement et d’initiation de transfert renvoient chacun 201 et 200 sur les sources corrigées. Le paiement produit un seul mouvement de trésorerie. Le transfert n’est persisté qu’une fois et peut être confirmé. [Concurrence finale](preuves/cloture-tls-2026-11-30/concurrence-finance-final.log)
