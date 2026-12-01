# Fiche PDF prospect

La route authentifiée `GET /api/leads/:id/official-pdf` lit le budget et la probabilité dans `opportunities`, et les notes de la fiche dans `leads.notes`. Elle conserve le filtrage par agence et par propriétaire lorsque la permission est limitée à OWN. Le renderer affiche désormais les notes dans un bloc distinct, mesure le flux jusqu'au pied de page et reprend l'en-tête et la référence sur chaque page.

| Données enregistrées sur MySQL | Résultat relu dans le PDF A4 |
| --- | --- |
| Budget 25000000.00, probabilité 75.00, 100 notes accentuées | 25 000 000 FCFA, 75 %, notes 1 à 100 sur quatre pages |
| Budget 0.00, probabilité 0.00, notes absentes | 0 FCFA, 0 %, Aucune note renseignée sur une page |
| Budget, probabilité et notes absents | Non renseigné, Non renseignée, Aucune note renseignée sur une page |

Les trois fichiers ont été téléchargés via la route PDF et relus avec Poppler. Les prospects fictifs ont été insérés sur MySQL de qualification, faute de commercial éligible dans l'agence active pour utiliser la route de création. Ces preuves couvrent le document et son accès HTTP. L'audit COR-23 reste ouvert pour la comparaison intégrale au CRM, la présence du besoin et des véhicules recherchés, et l'historique attendu.

Le CRM et le PDF utilisent maintenant les notes du prospect en priorité et reprennent les anciennes notes d’opportunité quand la fiche prospect n’en a pas. Une modification ou un effacement aligne les deux représentations. Sur MySQL, trois PDF HTTP ont été relus après consultation d’une note historique, modification puis effacement. Le PDF contient aussi le besoin enregistré et retourne 404 pour un autre commercial disposant seulement du scope OWN.

## Correspondance des champs de COR-23

La route assemble l’identité, la catégorie, le téléphone, l’adresse électronique, la source et la priorité depuis la fiche prospect. Elle affiche le titre enregistré de l’opportunité sous « Véhicule recherché / besoin ». L’étape, l’échéance, le budget et la probabilité proviennent aussi de l’opportunité. Le commercial provient de l’affectation de la fiche prospect. Les notes courantes ont priorité sur les notes héritées.

Le texte archivé de la fiche complète établit la présence de l’identité, de l’adresse électronique, de l’opportunité, du budget, de la probabilité et des notes. Il affiche des champs vides pour le téléphone, l’échéance et le commercial. Son libellé « Opportunité » précède le libellé actuel. Le PDF issu du test des notes établit séparément la présence d’un besoin enregistré. Il reste à comparer sur un même dossier actif les valeurs renseignées visibles dans le CRM et la fiche générée par la route courante, et à déterminer quel historique appartenait déjà au modèle documentaire. [Fiche relue](preuves/fiche-prospect-complet.txt) · [Rejeu des notes](preuves/http-notes-crm.log)

## Vérification finale sur la recette utilisateur

Un même dossier fictif créé par l’API a servi à comparer la fiche CRM et le PDF généré en HTTPS. La fiche restitue le nom, les coordonnées, le besoin avec deux véhicules recherchés, la catégorie, la source Web, la priorité élevée, le statut et l’étape « Nouveau », le budget de 25 000 000 FCFA, la probabilité de 75 %, l’échéance et la commerciale Aline Recette. La différence entre les valeurs SQL décimales et le format d’affichage est couverte par la comparaison numérique. Le modèle historique comportait la note de synthèse sans section de journal d’activités. Ce journal reste dans le CRM. Le PDF utilise la note courante ou sa valeur historique de repli dans l’opportunité, conformément à la preuve de conservation existante.

Le premier PDF a révélé que la source Web valide était signalée comme inconnue. Le référentiel de présentation reconnaît désormais les catégories et sources CRM actuelles, et la fiche rend le statut enregistré. Trois PDF finaux ont été relus avec Poppler et leurs cinq pages ont été inspectées après rendu. Le dossier partiel conserve les mentions d’absence. Le dossier long restitue ses 95 observations sur trois pages avec l’en-tête de continuation et les pieds de page.

[Journal HTTPS](preuves/cor23-comparaison-recette-elargie.log) · [PDF complet](preuves/cor23-recette.pdf) · [PDF partiel](preuves/cor23-partiel-recette.pdf) · [PDF multipage](preuves/cor23-long-recette.pdf)
