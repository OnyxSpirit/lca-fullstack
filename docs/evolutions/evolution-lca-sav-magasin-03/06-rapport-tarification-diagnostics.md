# Rapport de tarification des diagnostics

## Implémentation

La carte existante D02 contient désormais « Conditions tarifaires du diagnostic ». En mode gratuit, les champs inutiles sont masqués. En mode payant, l’utilisateur saisit le HT, choisit la fiscalité autorisée et peut indiquer que les frais seront déductibles d’une réparation acceptée.

Le backend rejette les valeurs non finies, nulles ou négatives. Il relit les paramètres d’entreprise et applique le taux effectif ; l’exonération requiert la permission `service.tax.override` et une justification. Le frontend n’envoie aucun TTC autoritaire.

## Preuves obtenues

- Cas gratuit : total nul et tentative de facture refusée.
- Cas payant : 25 000 HT, TVA 18 %, taxe 4 500 et TTC 29 500 calculés côté serveur.
- Le diagnostic payant a été marqué réalisé avant tout paiement.
- Build frontend final réussi après ajout du sélecteur et des champs tarifaires.

## Points restant à consolider

Les cas navigateur gratuit, payant, exonéré et paiement différé doivent encore être rapprochés individuellement des captures et vérifications SQL de la matrice finale.

## Reprise du 30 novembre 2026

Le scénario fiscal archivé fixe la TVA de la fixture diagnostic à 18 %. Le devis Magasin archivé utilise sa fiscalité effective distincte, 18,9 %. Exonération, persistance après reconnexion et masquage des champs restent des contrôles séparés.

Trois variantes non valides ont été exécutées séparément dans D02. Le serveur rejette le zéro, un montant négatif et une chaîne non numérique avec HTTP 400. [Journal](preuves/reprise-2026-11-30/diagnostics-http.log)

## Seconde reprise du 30 novembre 2026

L’affichage de la tarification D02 a été observé à 1 440, 1 024 et 390 px en HTTPS. La tarification réelle est persistée et reçue dans A2. [Captures](preuves/cloture-tls-2026-11-30/chromium/).
