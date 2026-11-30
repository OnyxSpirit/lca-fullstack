# Analyse des écarts et causes racines

| Écart observé | Cause racine | Traitement ciblé |
|---|---|---|
| Gratuit ou payant non explicite | Le diagnostic ne portait aucun snapshot tarifaire autonome | Champs additifs, validation backend et section D02 |
| Facture impossible sans réparation | La facture connaissait seulement l’OR comme origine SAV | FK unique nullable `service_diagnostic_id` et route dédiée |
| Risque de double facture concurrente | Absence d’unicité par diagnostic | Contrainte SQL unique et relecture sous verrou |
| Déduction susceptible de varier après émission | Le caractère déductible seul ne figeait pas le montant présenté | Migration 141 et snapshot HT à l’émission |
| Ajout de pièce SAV par identifiant brut | L’interface D04 n’utilisait pas le catalogue | Sélecteur recherché avec stock disponible informatif |
| Aucun devis commercial Magasin avant sortie physique | Le parcours existant était une vente, pas un chiffrage | Devis et commande client, sans mouvement ni facture automatique |
| Rupture susceptible de bloquer le devis | Confusion possible entre quantité demandée et disponible | Calcul informatif `disponible/manquant`, aucune garde de stock à la création ou émission |
| Inventaire conditionnel passé de 109 à 110 | Nouveau test MySQL conditionnel ajouté | Seuil obligatoire 110 et export explicite de son activation |
| Seize échecs de la suite globale initiale | Image Node 22 sans utilitaires Poppler | Rejeu isolé avec Poppler : 27/27 contrôles concernés réussis |
| Premier bootstrap d’intégrations arrêté | Provisionnement officiel sans `ADMIN_EMAIL` explicite | Compte fictif de qualification fourni au rejeu, sans valeur par défaut |

Les écarts logistiques plus larges — affectation d’une commande fournisseur à un besoin Magasin, réservation puis livraison partielle — ne seront déclarés clos qu’après preuve de bout en bout. Leur absence de preuve interdit à ce stade un verdict favorable.

## Reprise du 30 novembre 2026

Deux écarts ont été reproduits pendant la reprise. Le sélecteur D04 lisait un champ absent de la projection du catalogue. La projection PDF omettait la TVA sur les lignes de diagnostic autonome. Le blocage initial de la connexion Chromium provenait de l’absence de clé serveur de chiffrement 2FA. Voir [l’audit des modifications](29-rapport-modifications-techniques.md).

## Seconde reprise du 30 novembre 2026

Après deux livraisons unitaires sur quatre, deux pièces restaient à acheter. Le contrôle d’achat décomptait les pièces à la fois reçues et réservées. Le contrôle de réservation décomptait les livraisons déjà comprises dans le compteur cumulé des réservations. [Refus d’achat](preuves/cloture-tls-2026-11-30/reliquat-avant.log) · [Refus de réservation](preuves/cloture-tls-2026-11-30/reservation-avant.log).

Le premier ajustement de la garde d’achat ouvrait trop de volume si une réception partielle s’ajoutait à un stock réservé distinct. Deux réservées, une reçue et encore disponible, une attendue doivent compter pour quatre. Le calcul final a refusé l’achat supplémentaire. [Avant](preuves/cloture-tls-2026-11-30/couverture-mixte-avant.log) · [Après](preuves/cloture-tls-2026-11-30/couverture-mixte-apres.log)
