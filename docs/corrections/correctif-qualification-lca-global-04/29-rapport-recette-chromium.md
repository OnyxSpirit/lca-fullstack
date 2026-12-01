# Recette Chromium ciblée

La recette utilise le frontend produit par Vite et le backend Express authentifié sur MySQL 8.4.11 isolé. La connexion et l’enrôlement TOTP du compte de recette ont utilisé l’interface normale. Les captures et le journal sont dans `preuves/chromium/`.

| Scénario | Observation |
| --- | --- |
| COR-09/10 | Résultats filtrés affichés sur deux pages de 10 et 2. La saisie ne contient plus de champ Code. Le tableau ne déborde pas de la largeur du document à 1440, 1024 et 390 px. Le défilement de ses colonnes reste possible sur mobile |
| COR-07/08 | Les trois placeholders se mettent à jour, le nom saisi est conservé et le changement du filtre laisse le type de création inchangé |
| COR-11 | Le sélecteur existant ouvre un dialogue dont le champ porte le libellé « Motif ». La recette annule le dialogue après observation |
| COR-12 | Le bouton passe de désactivé à actif après saisie des données obligatoires |
| COR-13 | Le bouton est désactivé à l’ouverture d’une pro forma vide |

Cette exécution locale cible les nouveaux écrans. La recette multi-session WSS/TLS et les vingt scénarios historiques ont leurs propres conditions de validation.

## Rapprochement des 18 parcours complémentaires

| Parcours | Preuve obtenue | Action restante en Chromium |
| --- | --- | --- |
| G04-CHR-01 | Devis SAV émis via Chromium HTTPS avec 10 % de remise globale, net HT de 90 000 FCFA et TTC de 106 200 FCFA confirmés en base | Parcours qualifié · [Journal](preuves/chromium-g04-chr01/execution.log) |
| G04-CHR-02 | Devis SAV émis via Chromium HTTPS avec une remise de 12 345 FCFA, net HT de 87 655 FCFA et TTC de 103 432,90 FCFA confirmés en base | Parcours qualifié · [Journal](preuves/chromium-g04-chr02/execution.log) |
| G04-CHR-03 | Pièces consommées, remise de 5 000 FCFA enregistrée, contrôle qualité validé et facture SAV émise depuis Chromium HTTPS | Parcours qualifié · [Journal](preuves/chromium-g04-or-facture/execution.log) |
| G04-CHR-04 | Devis Magasin saisi et émis depuis Chromium via HTTPS, remise de ligne de 10 % et remise globale de 5 000 FCFA | Parcours qualifié · [Journal](preuves/chromium-g04-chr04-rejeu/execution.log) |
| G04-CHR-05 | Vente directe Magasin remisée et facturée via Chromium HTTPS. Facture de 54 218,40 FCFA et deux unités réservées, stock physique stable | Parcours qualifié · [Journal](preuves/chromium-g04-chr05/execution.log) |
| G04-CHR-06 | Catégorie et type GED francisés retrouvés dans les paramètres via Chromium HTTPS | Parcours qualifié · [Journal](preuves/chromium-g04-referentiels-final/execution.log) |
| G04-CHR-07 | Catégorie et type de checklist francisés retrouvés dans les paramètres via Chromium HTTPS | Parcours qualifié · [Journal](preuves/chromium-g04-referentiels-final/execution.log) |
| G04-CHR-08 | Fournisseur créé dans les paramètres puis téléphone modifié depuis sa fiche. Code et téléphone confirmés en base | Parcours qualifié · [Journal](preuves/chromium-g04-referentiels-final/execution.log) |
| G04-CHR-09 | Placeholders et indépendance des sélecteurs vérifiés dans Chromium via HTTPS | Parcours qualifié |
| G04-CHR-10 | Type créé depuis Chromium via HTTPS, code généré et confirmé par MySQL, pagination 10 puis 2 et largeur du document contrôlée | Parcours qualifié |
| G04-CHR-11 | Motif saisi, changement enregistré et texte relu dans l’historique Chromium et MySQL via HTTPS | Parcours qualifié |
| G04-CHR-12 | Validation du formulaire, création HTTP 201 depuis Chromium et présence du prospect après rechargement via HTTPS | Parcours qualifié pour l’acteur commercial habilité |
| G04-CHR-13 | Pro forma créée, rouverte et consultée en PDF dans Chromium via HTTPS après connexion TOTP. Un seul POST au double clic et un identifiant au rejeu concurrent | Parcours qualifié |
| G04-CHR-14 | Fiche A4 ouverte dans Chromium sur un véhicule doté d’une image WebP. Identité et photographie vérifiées dans le PDF rendu | Parcours qualifié · [Fiche](preuves/chromium-g04-pdf-mise-en-page/G04-CHR-14-fiche.pdf) |
| G04-CHR-15 | Inventaire filtré ouvert dans Chromium. Deux véhicules, deux images et deux statuts français vérifiés dans le PDF rendu | Parcours qualifié · [Inventaire](preuves/chromium-g04-pdf-mise-en-page/G04-CHR-15-inventaire.pdf) |
| G04-CHR-16 | Deux sessions Chromium authentifiées. Essai détecté dans le CRM et le Showroom, véhicule indisponible pour un second essai, retour anticipé visible sans rechargement | Parcours qualifié · [Journal](preuves/chromium-g04-essai-wss-final/execution.log) |
| G04-CHR-17 | Fiche ouverte depuis le prospect dans Chromium. Demande véhicule, budget de 25 millions FCFA, probabilité de 75 % et note vérifiés dans le PDF rendu | Parcours qualifié · [Fiche prospect](preuves/chromium-g04-pdf-prospect-final/G04-CHR-17-prospect.pdf) |
| G04-CHR-18 | Commercial fictif habilité en OWN. Vente initiée dans le CRM, confirmée dans l’assistant, puis retrouvée dans Ventes. Devis nul et véhicule réservé en base | Parcours qualifié pour le commercial · [Journal](preuves/chromium-g04-vente-commercial/execution.log) |

Le rejeu G04-CHR-18 avec un administrateur habilité a aussi abouti. L’assistant charge les candidats via le service Ventes, qui applique les mêmes règles d’éligibilité que la création et limite le résultat à l’agence active. L’administrateur a sélectionné le commercial fictif et la vente réservée a été retrouvée dans Ventes. [Journal d’affectation](preuves/chromium-g04-vente-affectation/execution.log)

[Observations Chromium](preuves/chromium/execution.log) · [Pro forma Chromium et PDF via HTTPS](preuves/chromium-proforma-https-valide/execution.log) · [Preuves de qualification ciblées](28-matrice-tests-global-04.md)

Le journal HTTPS des formulaires enregistre la création du type de contrat, les contrôles à 1024 et 390 px, les trois placeholders, la mutation du statut et la création du prospect. Lors d’un passage préalable, l’API avait renvoyé 409 avec un acteur dépourvu de rôle commercial local éligible à l’affectation. [Formulaires via HTTPS](preuves/chromium-formulaires-qualifies/execution.log) · [Premier passage prospect](preuves/chromium-formulaires-prospect/execution.log)
