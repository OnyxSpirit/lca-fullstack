# Guide de recette utilisateur

Le guide intégral a été mis à jour sur douze sections, à partir des opérations reproduites dans la recette. Les trois formats contiennent les mêmes ajouts. Le PDF issu du Word a fait l’objet d’une vérification textuelle des douze paragraphes et d’une revue visuelle du rendu des 72 pages.

- Pour les remises, contrôler le montant HT après remises de ligne, puis après remise globale. En SAV, comparer le devis accepté avec la facture et vérifier la ligne de déduction des frais de diagnostic.
- Dans les paramètres, tester les trois types d’emplacements, l’indépendance du filtre et le tableau de contrats. Le code du contrat est généré à partir de l’intitulé.
- Dans le stock, vérifier le libellé du motif et ouvrir la fiche A4 et l’inventaire filtré. La légende distingue une photographie et une illustration.
- Dans CRM et Showroom, créer un prospect, consulter son PDF et vérifier un retour d’essai avec un kilométrage valide. Dans Pro forma, enregistrer un brouillon, le retrouver après rechargement et ouvrir son PDF.

[Guide intégral](../../guides/guide-utilisation-lca/Guide-utilisation-ERP-CRM-LCA.md)

## Remise d’un véhicule issu du CRM

1. Depuis un prospect autorisé, créer la pro forma pour le véhicule disponible et vérifier la date de validité avant émission.
2. Confirmer la vente, créer la facture véhicule, puis l’émettre. Vérifier que son total correspond à celui de la vente.
3. Enregistrer un règlement partiel et vérifier le solde dans la vente et dans la facture. Après règlement du reliquat, vérifier que les deux soldes sont à zéro.
4. Préparer la vente, la marquer prête à livrer, puis planifier la livraison avec un responsable habilité. Le véhicule reste identifiable si sa version catalogue est absente.
5. Après le contrôle qualité, vérifier qu’un élément obligatoire encore ouvert bloque le passage à l’état « Prêt ». Renseigner la checklist et la décision de garantie, puis confirmer la remise avec le nom du signataire et le kilométrage.
6. Ouvrir le procès-verbal archivé et vérifier le véhicule, le kilométrage et le résultat de la checklist. Vérifier le statut « Livré » sur la livraison, la vente et le véhicule.

[Rejeu sur données fictives](preuves/http-vente-remise.log) · [Procès-verbal de recette](preuves/pv-remise-vente-directe.pdf)

## Reprise d’une pro forma après une erreur temporaire

1. En recette, ouvrir une nouvelle pro forma, sélectionner le client et le véhicule, puis renseigner le prix et les observations.
2. Après un refus temporaire de l’enregistrement, vérifier que le message « Enregistrement impossible » apparaît, que les valeurs saisies restent présentes et que le bouton « Enregistrer le brouillon » redevient disponible.
3. Une fois le service rétabli, cliquer de nouveau sur « Enregistrer le brouillon ». Recharger la liste et vérifier que le brouillon apparaît une seule fois et que ses données correspondent à la saisie.

Le rejeu Chromium en HTTPS a utilisé un refus temporaire simulé en recette. MySQL a confirmé zéro création après le refus, puis une seule création après la nouvelle tentative. [Journal de recette](preuves/chromium-proforma-reprise-confirme.log)
