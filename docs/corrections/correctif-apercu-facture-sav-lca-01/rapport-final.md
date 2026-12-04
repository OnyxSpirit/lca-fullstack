# CORRECTIF-APERCU-FACTURE-SAV-LCA-01 — Rapport final

## Cause et correction

Le bouton « Document » de `SavBillingSection` appelait `navigate('/billing/:id')`, ce qui ouvrait Facturation & Règlements. La table chargeait en outre ses lignes par l'API générale `/invoices`, soumise à `billing.invoice.view` même lorsqu'un utilisateur possédait `service.billing.view`.

Le bouton utilise désormais `openOfficialPdf`, le mécanisme d'aperçu authentifié déjà employé par les factures pro forma. Il demande `/sav/invoices/:id/pdf`, ouvre le PDF dans un nouvel onglet et laisse la page SAV dans l'onglet initial. Le lecteur PDF permet ensuite téléchargement et impression. La table utilise la projection SAV `/sav/invoices`, avec pagination conservée, sous la seule permission `service.billing.view`. Le bouton « Encaisser », son composant et ses conditions d'accès sont inchangés.

La nouvelle route PDF SAV vérifie l'identifiant, la permission `service.billing.view`, l'agence active, le type `workshop` et la présence d'un OR. Elle lit exclusivement le PDF officiel déjà archivé par le service GED existant, avec contrôle de son empreinte. Elle ne génère ni n'émet de facture, n'écrit aucune ligne comptable et ne remplace pas les marques d'origine. Si l'archive officielle manque, elle renvoie l'erreur existante demandant de reprendre la finalisation documentaire ; une consultation ne constitue jamais une nouvelle émission. Les factures Magasin et celles d'une autre agence sont exclues.

## Validation technique

- Test frontend ciblé : 1/1 réussi, vérifiant l'ID sélectionné, l'aperçu PDF, l'absence de navigation vers Facturation & Règlements, la source SAV des lignes et le maintien du bouton « Encaisser ».
- Tests backend SAV/GED ciblés : 14/14 réussis, sans test ignoré.
- Deux parcours HTTP/MySQL SAV sur MySQL 8.4 isolé : 2/2 réussis, sans test ignoré. Ils comparent les octets PDF à l'archive, vérifient le signataire et les marques, l'absence de duplication documentaire et de changement financier, l'accès SAV sans droit général de facturation ainsi que les refus inter-agences et Magasin.
- TypeScript, lint et builds backend/frontend : réussis. Le build frontend a été produit sous `/tmp/lca-sav-invoice-preview-dist` sans toucher au `dist` préexistant.
- `git diff --check` : réussi.

L'instance utilisée pour les tests MySQL est `lca-sav-mag-02-qualification-20261203`, identifiée comme `isolated`, avec montage `/tmp/lca-sav-mag-02-mysql-data` et adresse bridge `172.17.0.3`. Les autres modifications déjà présentes dans l'arbre de travail ont été préservées. Aucun navigateur, base persistante, commit, push ou déploiement n'a été utilisé.

## Réserves et mise en service

La recette fonctionnelle et visuelle, notamment le comportement du lecteur PDF du navigateur, appartient au responsable du projet. Le déploiement du code et la vérification des habilitations `service.billing.view` par agence lui reviennent. Aucune migration n'est nécessaire.

**CORRECTIF-APERCU-FACTURE-SAV-LCA-01 — BOUTON DOCUMENT CORRIGÉ — APERÇU PDF DIRECT DANS UN NOUVEL ONGLET — VALIDATION TECHNIQUE RÉUSSIE — EN ATTENTE DE CONTRE-VÉRIFICATION UTILISATEUR.**
