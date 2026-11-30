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
