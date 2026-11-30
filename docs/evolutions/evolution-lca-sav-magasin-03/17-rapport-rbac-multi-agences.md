# Rapport RBAC et multi-agences

Quatre permissions sont ajoutées : consultation, création et décision des devis Magasin, puis facturation du diagnostic. Leur attribution initiale dérive de permissions métier existantes et ne conserve que les scopes `OWN` ou `AGENCY` ; aucune portée historique n’est introduite.

Les routes relisent le contexte RBAC persistant et contrôlent l’agence de la ressource. Les opérations collectives Magasin exigent `AGENCY`. La dérogation fiscale reste soumise à `service.tax.override`.

Le test HTTP/MySQL crée deux agences et confirme qu’un utilisateur actif dans A ne peut créer un devis pour un client de B. Les documents sont relus après le même contrôle de scope. Les courses de décision restent bornées à la ressource verrouillée.

Les parcours A1/A2/B1, les utilisateurs polyvalents et les révocations temps réel doivent être consolidés avec les intégrations dédiées avant clôture.
