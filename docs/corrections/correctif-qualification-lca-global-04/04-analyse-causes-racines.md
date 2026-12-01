# Causes confirmées

| Exigence | Cause observée | Preuve |
| --- | --- | --- |
| COR-06 | La mise à jour convertissait le contact omis en valeur nulle | Requête HTTP PATCH et lecture de la ligne |
| COR-07/08 | La création et le filtre lisaient et modifiaient la même variable React | Lecture du composant et du payload de création |
| COR-09/10 | Le formulaire demandait un code et l’écran Contrats transmettait une propriété `id` que l’API d’identité ne fournit plus | Lecture du contrat d’API et observation du chargement en Chromium |
| COR-11 | L’appel utilisait le libellé par défaut de l’invite générique | Diff localisé au point d’appel |
| COR-12 | Le bouton ne reflétait que l’état réseau, tandis que les règles d’identité étaient vérifiées lors de la soumission | Lecture du composant |
| COR-19 à COR-22 | Les champs du PDF étaient orientés vers un affichage compact sur une ligne, avec formatage brut de la probabilité | Génération des PDF HTTP et lecture des résultats MySQL |
| COR-24 | Le bloc pour les prospects gagnés exigeait un devis historique pour proposer le chemin de vente et masquait l’accès direct à la pro forma | Lecture des chemins de navigation CRM et du formulaire pro forma |

Pour COR-14, la jointure catalogue obligatoire dans la résolution commerciale reste une piste technique. Aucun cas de l’anomalie n’a été reproduit dans le stock disponible.
