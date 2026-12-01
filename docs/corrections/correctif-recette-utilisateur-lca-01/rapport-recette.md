# CORRECTIF-RECETTE-UTILISATEUR-LCA-01

**18/18 EXIGENCES CORRECTIVES TRAITÉES — VALIDATION TECHNIQUE RÉUSSIE — ERP LCA PRÊT POUR POURSUITE DE LA RECETTE UTILISATEUR**

## Suivi par exigence

| Exigence | Cause et correction | Contrôle et verdict |
| --- | --- | --- |
| REC-01 | La route PDF client omettait les notes persistées. Elle réutilise désormais le rendu paginé de notes. | Bouton Chromium, note accentuée, modification, effacement et 95 lignes vérifiés. [PDF](preuves/rec01-bouton-fiche-client.pdf) · [Rejeu](preuves/rec01-notes.log) |
| REC-02 | PDFKit recevait le format source brut. La pro forma réutilise la conversion du PDF A4. | JPEG, PNG et WebP présents dans les PDF générés, aux dimensions attendues. [Formats](preuves/rec02-formats-photo.log) |
| REC-03 | L’action pouvait rester affichée sur la liste après émission. Les caches sont actualisés et l’événement est publié à l’agence. | Émission concurrente avec numéro unique, changement d’état et retrait de l’action dans Chromium. [Deux sessions](preuves/chromium-proformas-ventes.log) |
| REC-04 | La transition d’annulation admettait les états émis et expiré. Elle est désormais limitée au brouillon. | Refus serveur après émission et disparition de l’action dans Chromium. Une course réelle a persisté une seule transition, vers Annulée, sans archive ni numéro. [Course HTTP/MySQL](preuves/rec04-concurrence.log). [Parcours](preuves/chromium-proformas-ventes.log) |
| REC-05 | Le filtre Tous, la pagination et l’invalidation sont alignés sur le contrat de liste. | La pro forma reste dans Toutes, quitte Brouillons et rejoint Émises via WSS. [Parcours](preuves/chromium-proformas-ventes.log) |
| REC-06 | La pro forma était absente du moteur des marques. Le type PROFORMA est résolu et enregistré dans le snapshot d’archive. | Signature et cachet obligatoires inclus, PDF archivé et restitution identique au rejeu. [Émission](preuves/rec15-apres-agence.log) · [Configuration](preuves/rec16-referentiel-chromium.log) |
| REC-07 | Le véhicule n’était repris que depuis le devis. Le CRM expose les associations dans le périmètre actif et l’assistant préremplit un choix unique éligible. | Fiche prospect et assistant parcourus dans Chromium. Plusieurs associations imposent un choix explicite. Un véhicule réservé déclenche le message d’indisponibilité sans remplacement automatique. [Cas limites](preuves/rec07-associations-chromium.log). [Parcours](preuves/rec07-crm-vente-chromium.log) |
| REC-08 | Les photos unitaires masquaient l’illustration héritée. La galerie commune conserve la référence et applique les préférences locales via M144. | Deux véhicules liés, ajout, photo principale explicite, retrait local et les deux PDF vérifiés. [Galerie](preuves/rec08-galerie.log) |
| REC-09 | La seule visite directe servait à déterminer les actions. La recherche tient compte de la relation prospect ou client. | Essai CRM clôturé depuis le Showroom, planification masquée, visite et essai terminés dans MySQL. [Parcours](preuves/rec09-crm-retour-chromium.log) |
| REC-10 | La préparation de l’essai et sa planification étaient présentées ensemble. Le démarrage immédiat est explicite. | Clôture immédiate dans Chromium, kilométrage inférieur et seconde clôture refusés en HTTP/MySQL. [Navigateur](preuves/chromium-recette-https.log) · [MySQL](preuves/rec09-12-showroom.log) |
| REC-11 | Une visite pouvait être prise en charge sans véhicule. La sélection est exigée dans l’interface et contrôlée sous verrou serveur. | Bouton désactivé sans sélection, HTTP 400 sans véhicule, HTTP 200 avec véhicule. [Navigateur](preuves/chromium-recette-https.log) · [MySQL](preuves/rec09-12-showroom.log) |
| REC-12 | Les actions, le statut visible et la disponibilité n’exploitaient pas tous le même état. Les vues consultent l’essai actif et invalident les données associées. | Refus du doublon et états CRM et Showroom avant et après clôture vérifiés. La seconde session WSS a affiché Terminé et retiré l’action de clôture sans rechargement. [Deux sessions](preuves/rec12-showroom-wss.log). [MySQL](preuves/rec09-12-showroom.log) |
| REC-13 | La jointure catalogue excluait les véhicules sans version et l’assistant conservait des champs après changement de véhicule. Le backend restitue l’affectation et le frontend la recharge. | Garantie persistée et reprise via HTTPS puis dans Ventes et depuis le CRM. Le choix « Sans garantie » efface durée et kilométrage dans Chromium. [Stock](preuves/rec13-garantie-stock.log) · [Ventes](preuves/rec13-garantie-chromium.log) |
| REC-14 | La confirmation pouvait précéder le diagnostic des marques requises. Leur résolution est vérifiée avant mutation. | HTTP 409 en l’absence de droit, états réservés préservés et zéro archive. Après habilitation, bon archivé et relance sans duplication. [Journal](preuves/rec14-15-autorisation-cachet.log) |
| REC-15 | Le moteur des marques reconstruisait ses propres droits. Il réutilise l’autorité par agence et remonte les erreurs de lecture et de rendu. | Bon de vente et pro forma archivés avec deux marques. Le rejeu ciblé sur le diff courant couvre placement et rendu des marques, conservation et récupération GED, avec 28 réussites. [Rejeu documentaire](preuves/rec15-regression-documentaire.tap). [Bon archivé](preuves/vente-cachet-apres-autorisation.pdf) · [Intégrations](preuves/integrations-affectees.tap) |
| REC-16 | Le devis historique figurait dans les choix actifs. Le type pro forma a sa propre identité et le devis porte un indicateur historique. | Choix de nouvelle affectation et règle d’émission vérifiés dans Chromium. L’API conserve le type historique. [Référentiel](preuves/rec16-referentiel-chromium.log) |
| REC-17 | La navigation Ventes exposait l’onglet Devis commercial. L’activation des accès Ventes est conditionnée et le code historique reste en place. | Onglet absent en Chromium, vente directe et pro forma utilisables. [Navigation](preuves/chromium-proformas-ventes.log) |
| REC-18 | Le champ justificatif utilisait le contrôle natif. Il utilise désormais la zone de dépôt commune. | PDF, retrait, format invalide, paiements avec et sans fichier et restitution PDF à l’octet vérifiés. Chromium a également accepté un PNG, puis un PDF après retrait du PNG. [Image](preuves/rec18-justificatif-image.log). [Encaissements](preuves/chromium-paiements.log) |

## Non-régression et base

Sous Node.js 22, le passage frontend archivé compte 1 113 réussites. Le passage backend archivé compte 2 311 réussites et 110 intégrations ignorées par le mode standard. Les intégrations affectées rejouées sur le schéma dédié comptent 24 réussites sans échec ni omission. [Frontend](preuves/frontend-apres-interruption.tap) · [Backend](preuves/backend-final.tap) · [Intégrations](preuves/integrations-affectees.tap)

M144 ajoute uniquement les préférences de photos par véhicule. Le runner officiel a traité une copie du niveau 143, une installation neuve, un rejeu et une interruption entre DDL et écriture du journal. La reprise a conservé les clients de la copie et vérifié les contraintes de l’objet créé. [Copie](preuves/m144-copie.log) · [Neuve](preuves/m144-neuve.log) · [Reprise](preuves/m144-reprise.log) · [Rejeu](preuves/m144-rejeu.log)

## Guide utilisateur

Les instructions sur les pro formas, la prise en charge Showroom, les essais et les justificatifs d’encaissement ont été synchronisées dans les trois éditions du guide. La réexportation Word a repaginé le PDF de 72 à 68 pages. Les 68 pages ont été rendues et inspectées, et les quatre passages corrigés ont été retrouvés dans le texte extrait. [Guide Markdown](../../guides/guide-utilisation-lca/Guide-utilisation-ERP-CRM-LCA.md) · [Word](../../guides/guide-utilisation-lca/Guide-utilisation-ERP-CRM-LCA.docx) · [PDF](../../guides/guide-utilisation-lca/Guide-utilisation-ERP-CRM-LCA.pdf)

## Reprise de la recette manuelle

La recette isolée est accessible depuis le poste hôte sur [l’ERP local](https://localhost:60597). Le compte dédié et le mot de passe initial figurent dans le fichier local privé `/tmp/lca-rec01.aSgudHmk/acces-recette.txt`. Le certificat TLS local est disponible dans `/tmp/lca-rec01.aSgudHmk/recette.crt`. Le schéma dédié a déjà atteint M144. Sur un autre environnement autorisé, M144 s’applique par le bootstrap existant. L’API et le frontend doivent servir les sources et le build de ce lot.

- **REC-01.** Clients → fiche client. Modifier la note, ouvrir « Fiche PDF », puis refaire le contrôle après effacement.
- **REC-02 à REC-06.** Factures pro forma. Créer un brouillon avec un véhicule photographié, contrôler le PDF, renseigner la date de validité puis émettre. Dans deux sessions, vérifier les filtres, la disparition des actions et la présence des marques configurées dans le PDF officiel.
- **REC-07.** CRM → prospect lié à un client → « Créer une vente directe ». Vérifier la présélection du véhicule unique et éligible. Avec plusieurs associations, choisir le véhicule. Avec un véhicule réservé, lire le message et contrôler que l’assistant attend une sélection.
- **REC-08.** Véhicules → fiche d’un véhicule associé à un modèle illustré. Ajouter une photo, changer la principale, retirer la référence sur ce véhicule et vérifier la photo sur l’autre véhicule ainsi que les PDF.
- **REC-09 à REC-12.** Créer un rendez-vous CRM et lancer un essai. Depuis le Showroom, clôturer l’essai avec le kilométrage de retour. Sur une autre visite, vérifier le blocage sans véhicule, démarrer un essai immédiatement et observer la mise à jour depuis une seconde session.
- **REC-13.** Véhicules → fiche du véhicule → Garantie et disponibilité. Affecter un constructeur actif avec une durée valide. Dans l’assistant Ventes, vérifier le constructeur, la durée et le plafond, puis sélectionner un véhicule déclaré sans garantie.
- **REC-14 à REC-16.** Paramètres Concession → Signatures & Cachets. Activer la politique obligatoire pour Bon de commande automobile et Facture pro forma. Utiliser une signature personnelle active et un cachet applicable au type, partagé avec l’agence et autorisé pour un rôle actif du compte. Confirmer une vente puis ouvrir le bon archivé. Contrôler que relancer l’archivage conserve la référence. Vérifier les choix de la facture pro forma dans les nouvelles affectations.
- **REC-17.** Ventes. Contrôler la navigation active, ouvrir une vente directe et rejoindre les factures pro forma depuis leur module. Vérifier les devis SAV et Atelier par leurs entrées métier.
- **REC-18.** Facturation → facture émise → « Encaisser ». Avec un moyen de paiement où le justificatif est facultatif, tester un règlement sans fichier, puis déposer un PNG ou un PDF pour un second règlement. Vérifier le retrait, le remplacement et la consultation depuis l’historique des paiements.

Les ressources Docker existantes ont été préservées. La qualification a utilisé une instance MySQL isolée et des schémas et fichiers dédiés. Les opérations Git et la mise en production restent à la charge du responsable.

## Fichiers par périmètre et sécurité

| Exigences | Sources principales |
| --- | --- |
| REC-01 | `backend-node/src/modules/documents/official-document.routes.ts` |
| REC-02 et REC-08 | `commercial-document.ts`, `vehicle.routes.ts`, `vehicle-image-collection.ts`, `vehicle-technical-profile.ts`, `commercial-catalog.routes.ts`, `VehicleDetailPage.tsx` et M144 |
| REC-03 à REC-05 | `proforma.routes.ts`, `ProformasPage.tsx`, `erpHooks.ts` et `AppBootstrap.tsx` |
| REC-06, REC-14 à REC-16 | `document-mark.routes.ts`, `document-mark-policy.service.ts`, `agency-rbac.service.ts`, `business-document.service.ts`, `commercial-document.ts`, `document-layout.ts`, `proforma.routes.ts`, `sale.service.ts`, `DocumentMarksSettings.tsx` et `documentMarkHooks.ts` |
| REC-07 et REC-13 | `crm.routes.ts`, `sale.service.ts`, `vehicle-warranty.service.ts`, `vehicle-technical-profile.ts`, `CrmPage.tsx`, `SaleWizardModal.tsx`, `erpHooks.ts` et `AppBootstrap.tsx` |
| REC-09 à REC-12 | `showroom.routes.ts`, `showroom-test-drive.ts`, `ShowroomPage.tsx` et `erpHooks.ts` |
| REC-17 | `frontend/src/App.tsx`, `frontend/src/navigation/routes.ts` et `SalesSectionTabs.tsx` |
| REC-18 | `frontend/src/modules/billing/InvoicePaymentComponents.tsx` |

M144 concerne REC-08. Les autres corrections utilisent le schéma existant. Les preuves dédiées incluent le cloisonnement CRM entre agences, l’invalidation des sessions GED, le refus des marques d’une autre agence ou concession et le refus d’un cachet à un rôle non autorisé. La suite documentaire couvre les chemins de rendu communs et la conservation des archives. Le PDF de pro forma et le bon de commande contiennent chacun les deux images de marque du scénario fictif. [Intégrations](preuves/integrations-affectees.tap) · [Rejeu documentaire](preuves/rec15-regression-documentaire.tap) · [Pro forma marquée](preuves/proforma-avec-marques.pdf) · [Bon de commande marqué](preuves/vente-cachet-apres-autorisation.pdf)

Le contrôle du point d’entrée HTTPS a confirmé que l’index servi correspond au build de recette, que l’API répond HTTP 200 et que MySQL dédié est actif avec zéro redémarrage Docker. [Santé API](preuves/recette-sante-finale.json) · [Conteneur dédié](preuves/recette-conteneur-final.log)

Les vérifications de compilation ont été relancées sous Node.js 22.23.5 après l’audit. Le lint et le build des deux applications ont réussi. L’index et les ressources compilées du frontend sont identiques à ceux du build vérifié en recette. [Lint backend](preuves/backend-node-cloture-lint.log) · [Build backend](preuves/backend-node-cloture-build.log) · [Lint frontend](preuves/frontend-cloture-lint.log) · [Build frontend](preuves/frontend-cloture-build.log)

Le rejeu HTTP/MySQL de non-régression SAV, Atelier et Magasin a réussi ses trois tests dédiés sans omission. Les parcours de devis et leurs flux documentaires restent disponibles dans leurs modules métier. [Rejeu SAV, Atelier et Magasin](preuves/rec17-sav.tap)

Les 18 lignes du tableau disposent chacune d’un verdict technique positif et de preuves associées. Aucun commit, push ou déploiement n’a été réalisé. La recette fonctionnelle définitive et la décision de mise en production reviennent au responsable du projet.
