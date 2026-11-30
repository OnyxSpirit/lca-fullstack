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
