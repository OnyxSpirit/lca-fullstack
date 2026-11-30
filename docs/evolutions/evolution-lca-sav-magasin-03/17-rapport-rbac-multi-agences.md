# Rapport RBAC et multi-agences

Quatre permissions sont ajoutées : consultation, création et décision des devis Magasin, puis facturation du diagnostic. Leur attribution initiale dérive de permissions métier existantes et ne conserve que les scopes `OWN` ou `AGENCY` ; aucune portée historique n’est introduite.

Les routes relisent le contexte RBAC persistant et contrôlent l’agence de la ressource. Les opérations collectives Magasin exigent `AGENCY`. La dérogation fiscale reste soumise à `service.tax.override`.

Le test HTTP/MySQL crée deux agences et confirme qu’un utilisateur actif dans A ne peut créer un devis pour un client de B. Les documents sont relus après le même contrôle de scope. Les courses de décision restent bornées à la ressource verrouillée.

Les parcours A1/A2/B1, les utilisateurs polyvalents et les révocations temps réel doivent être consolidés avec les intégrations dédiées avant clôture.

## Reprise du 30 novembre 2026

Le refus HTTP 409 concerne la création d’un devis depuis l’agence A pour un client de B, sous utilisateur système. Les autres opérations, délégations dynamiques et révocations nécessitent des acteurs et scénarios dédiés. [TAP MySQL, sous-test 29](preuves/integrations-final3/journaux/integrations-sans-wss.log#L650).

La suite dédiée des destinations a vérifié refus hors agence, compte inactif, mapping désactivé et comptes hors périmètre. La recette du diagnostic autonome a aussi confirmé la possibilité pour le même utilisateur polyvalent d’initier et confirmer le transfert. [Destinations MySQL](preuves/reprise-2026-11-30/transit-mysql.tap) · [Transfert](preuves/reprise-2026-11-30/finance-apres.log)

## Seconde reprise du 30 novembre 2026

Huit nouveaux cas couvrent les permissions de tarif, facture, devis, décision et transit, deux lectures inter-agences et le rejeu d’une session après révocation de son rôle. Les rôles fictifs déclarent le scope `AGENCY`. [Journal RBAC](preuves/cloture-tls-2026-11-30/rbac.log).
