# Habilitations et périmètres

| Parcours | Contrôle exercé | Résultat |
| --- | --- | --- |
| Catalogue des contrats | Accès au catalogue collectif avec OWN et demande d’une autre concession | 403 dans les deux cas |
| Inventaire véhicules | Demande d’une autre agence et accès au stock avec OWN | 403 dans les deux cas |
| Fiche prospect | Consultation par le propriétaire et par un autre commercial limité à OWN | PDF pour le propriétaire, 404 pour l’autre commercial |
| Vente liée au CRM | Création avec OWN par le commercial de l’opportunité | 201, inscription de la vente et réservation contrôlées |
| Essai | Changement d’état sur l’essai du client dans le périmètre testé | Retour et actualisation de la lecture CRM et Showroom observés |

Les essais ciblés font intervenir les autorisations dynamiques du serveur. Les permissions de recette sont attribuées sur les agences des données fictives. La recette transverse doit aussi couvrir la révocation de permission et l’absence de diffusion inter-agences dans les interfaces A1, A2 et B1. [Contrats](preuves/http-contrats.log) · [Inventaire](preuves/pdf-vehicules.log) · [Prospects](preuves/http-notes-crm.log) · [Vente](preuves/http-vente-directe.log)
