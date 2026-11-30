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
