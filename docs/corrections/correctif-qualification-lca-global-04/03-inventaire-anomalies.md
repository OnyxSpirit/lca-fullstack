# Inventaire des anomalies reproduites

| Anomalie | Observation de départ | Trace après correction |
| --- | --- | --- |
| Véhicule existant refusé en pro forma | Le véhicule 34, disponible et sans version catalogue, était sélectionnable. Le POST renvoyait 404. | [Chromium et HTTP](preuves/chromium/cor14-concurrence.log) |
| Contrats chargés indéfiniment | La page transmettait une propriété absente de la réponse d’identité. | [Pagination et codes](11-rapport-contrats-pagination.md) |
| WebP absent de la fiche | Poppler détectait deux images sur les trois fichiers fournis. | [Fiche avec les trois formats](preuves/fiche-vehicule-formats-reels.pdf) |
| Contact fournisseur effacé | Omettre le contact lors du PATCH le convertissait en valeur nulle. | [Conservation SQL](preuves/http-mysql.log) |
| Indication d’essai incomplète | La lecture reposait sur l’essai de la visite ou du prospect courant. | [Essais liés](preuves/http-essais-lies.log) |
| Notes de prospect divergentes | La fiche et le CRM pouvaient lire deux champs historiques différents. | [Modification et effacement](preuves/http-notes-crm.log) |
| Remise au chiffrage non bornée | La ligne de diagnostic pouvait accepter un montant de remise supérieur à sa base. | [Calcul](preuves/remises-tests-final.tap) · [Parcours SAV](preuves/http-remises-sav-final.log) |

Les autres corrections et leurs limites de recette sont consignées dans la [matrice des 24 exigences](27-matrice-exigences-correctives.md).
