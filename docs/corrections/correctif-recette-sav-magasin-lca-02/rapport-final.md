# CORRECTIF-RECETTE-SAV-MAGASIN-LCA-02 — Rapport consolidé

## A. Synthèse exécutive

La mission traite les quinze exigences de correction du diagnostic SAV, des documents SAV–Magasin, des montants PDF et de l'ergonomie OR02. Les données et archives historiques restent en place. Aucune migration nouvelle n'est nécessaire. Le verdict et les résultats de validation technique figurent en section G. Aucune recette au navigateur, validation visuelle ou mise en service n'a été réalisée par Codex.

L'interruption de session a été contrôlée : aucun processus de test ou de migration n'est resté actif, `git diff --check` a réussi, le conteneur de qualification `lca-sav-mag-02-qualification-20261203` était toujours actif avec ses labels `environment=isolated` et `purpose=codex-sav-mag-02-qualification`, son montage `/tmp/lca-sav-mag-02-mysql-data` et son IP de bridge `172.17.0.3`. Le runner indiquait `READY`, 82 migrations appliquées, 0 attente, 0 avertissement, 0 blocage sur `lca_sav_mag_qualification`. Les journaux des deux installations fraîches atteignent la version 152. Aucun dommage observable n'a été causé par l'interruption.

## B. Matrice des quinze exigences

| Réf. | Besoin et cause racine | Correction, fichiers | Preuve technique et limite | Résultat |
|---|---|---|---|---|
| SAV-MAG-COR-01 | D03 exposait sept zones techniques se recoupant. | Formulaire ramené à contrôles, constats, état de cause, cause et conclusion. Anciennes colonnes conservées et visibles en lecture ; `DiagnosticsPanel.tsx`, `workshop.routes.ts`. | Test de composant et test HTTP/MySQL SAV02 ; aucun effacement des trois champs historiques. | Traité |
| SAV-MAG-COR-02 | Les champs vides et la cause conditionnelle n'étaient pas vérifiés de bout en bout. | Validation commune serveur `technicalReport`, libellés requis et contrôles frontend ; `workshop.routes.ts`, `DiagnosticsPanel.tsx`. | API refuse les espaces et la cause manquante si confirmée/suspectée. | Traité |
| SAV-MAG-COR-03 | Brouillon possible incomplet, sans garde du bouton. | Bouton désactivé tant que D03 est invalide ou qu'une mutation est en cours ; erreur conservant la saisie, version vérifiée. | Test de composant et SAV02 MySQL, relecture après `PATCH`. | Traité |
| SAV-MAG-COR-04 | Finalisation possible sans cause et saisie récente ambiguë. | Même validation que le brouillon ; envoi des données courantes avec version au serveur ; aucune préconisation imposée. | Test API cause, SAV02 et clôture sans réparation. | Traité |
| SAV-MAG-COR-05 | Préconisations ouvertes avant sauvegarde réelle. | Affichage conditionné aux champs D03 persistés ; API refuse l'ajout avant premier brouillon. | Test de composant et refus HTTP avant brouillon. | Traité |
| SAV-MAG-COR-06 | La durée main-d'œuvre portait le libellé quantité. | `Estimation horaire (h)`, pas décimal ; persistance et copie dans D04 inchangées. | Test 1,5 h en MySQL, reprise dans chiffrage. | Traité |
| SAV-MAG-COR-07 | L'UI autorisait 1,5 pièce alors que le serveur refusait. | Pas entier et contrôles frontend/API explicites ; stockage `DECIMAL(12,2)` maintenu. | Rejet HTTP de 1,5 avec message français, sans arrondi. | Traité |
| SAV-MAG-COR-08 | Une note affichait une quantité implicite et pouvait sembler facturable. | Aucun champ de quantité ; API refuse une quantité fournie, persiste `NULL` et interdit sa copie en devis. | MySQL vérifie `NULL` et réponse 409 au chiffrage. | Traité |
| SAV-MAG-COR-09 | Action d'impression du devis redondante. | Seules « Voir le PDF » et « Télécharger le PDF » restent ; `DiagnosticsPanel.tsx`. | Test de composant, contrôle statique et build. | Traité |
| SAV-MAG-COR-10 | Un devis pouvait être émis sans politique ou marques obligatoires. | Résolution obligatoire avant transition ; signature de l'émetteur et cachet autorisé ; `document-mark-policy.service.ts`, `workshop.routes.ts`, `business-document.service.ts`. | Test MySQL : refus sans marques, PDF avec deux images, snapshot émetteur/agence/cachet. La configuration réelle du PDF observé n'était pas disponible. | Traité techniquement |
| SAV-MAG-COR-11 | Les chemins documentaires SAV n'appliquaient pas uniformément les règles de marques. | Politique centralisée obligatoire sur devis, facture diagnostic/atelier, contrôle qualité, restitution et vues officielles pertinentes. Précontrôle de facture avant contrôle qualité. | Matrice D ; intégrations SAV02 et SAV–stock. Les vues à la demande ne sont pas assimilées à des archives. | Traité techniquement |
| SAV-MAG-COR-12 | Documents Magasin produits parfois sans politique. | Politique obligatoire pour devis, facture de vente, réception et mouvement ; routes de bons internes et commande fournisseur ; inventaire garde ses filtres/exports/impression. | Tests Magasin et SAV–stock, PDF à deux images, archive stable. | Traité techniquement |
| SAV-MAG-COR-13 | Le bouton global OR02 précédait la remise. | Unique bouton « Terminer les travaux » après la carte de remise et avant l'historique ; `RepairOrderDetailPage.tsx`. | Test structurel du composant, TypeScript et build ; validation visuelle réservée au responsable. | Traité techniquement |
| SAV-MAG-COR-14 | Format monétaire PDF `40.000 XAF`. | `formatDocumentAmount` produit `40 000 FCFA`, conserve les décimales ; devis SAV/Magasin, documents commerciaux, commande fournisseur et total inventaire PDF. Données XAF et exports numériques inchangés. | Tests de format et relecture `pdftotext` de devis réels. | Traité techniquement |
| SAV-MAG-COR-15 | Remise et justification fiscale paraissaient liées. | Audit des routes : remise modifie les montants HT, le régime reste dans `tax_mode`; dérogation fiscale exige sa permission et justification. Aucune règle fiscale nouvelle. | SAV02 recalcule HT/TVA/TTC ; SAV-MAGASIN-03 vérifie taxe, exonération et snapshot. La justification observée peut être un texte libre de l'utilisateur : sa cause exacte n'est pas établie. | Vérifié |

## C. Compte rendu technique et préconisations

Le formulaire principal expose « Contrôles effectués », « Constats techniques », « État de la cause », « Cause du problème » et « Conclusion du diagnostic ». Les champs contrôles, constats, état et conclusion sont requis après suppression des espaces. La cause est requise pour « Confirmée » ou « Suspectée » et facultative pour « Indéterminée ». Aucune longueur minimale arbitraire n'est imposée. Les anciennes colonnes `anomalies_found`, `recommendations` et `technical_observations` restent stockées, ne sont pas écrasées lors d'une modification du nouveau formulaire et sont consultables dans les résumés historiques, les documents et l'OR.

Les préconisations structurées ne s'affichent qu'après une sauvegarde réelle du compte rendu ; le serveur impose la même condition. `LABOR` accepte une durée décimale positive, `PART` un entier strictement positif, `NOTE` aucune quantité et aucune ligne de devis. Les préconisations restent facultatives pour le parcours sans réparation. Le contrôle de `workflow_version` et les transitions D03–D05 demeurent en place.

## D. Audit documentaire SAV et Magasin

`resolveDocumentMarks` est le référentiel central, basé sur le type documentaire, la concession, l'agence, les rôles actifs, la permission `document.signature.apply`, la permission `stamp.use`, la version active des images, le signataire et le cachet autorisé. `resolveMandatoryDocumentMarks` bloque l'émission des documents concernés lorsque politique, signature de l'émetteur ou cachet manque. Les archives GED et leurs `document_mark_snapshots` sont retournés tels quels à la consultation ; aucun document historique n'est réécrit.

| Module | Document | Type / générateur | Permission d'accès ou d'émission | Marques et archive | Résultat / réserve |
|---|---|---|---|---|---|
| SAV | Réception et OR | `REPAIR_ORDER`, `renderRepairOrderDocument` | `service.documents.view`, workflow OR | Marques obligatoires à l’émission du devis OR ; archive figée | Les vues à la demande sont recalculées, archives figées |
| SAV | Fiche de diagnostic | `WORKSHOP_DIAGNOSTIC_RECORD`, `renderOfficialRecord` | `service.order.view` | Résolution obligatoire sur PDF à la demande | Aucun état d'émission séparé dans ce flux |
| SAV | Devis diagnostic | `WORKSHOP_ESTIMATE`, `renderOfficialRecord` | `service.diagnostic.prepare` / `.view` | Précontrôle, 2 images, snapshot et GED stable | Qualifié par SAV02 |
| SAV | Facture diagnostic | `INVOICE`, `renderInvoiceDocument` | `billing.diagnostic.invoice` / `billing.invoice.view` | Précontrôle dans transaction, GED stable | Qualifié par SAV02/SAV-MAGASIN-03 |
| SAV | Facture réparation | `INVOICE`, `renderInvoiceDocument` | `service.order.quality_control`, facturation | Précontrôle avant transition, GED stable | Qualifiée par SAV02/SAV–stock |
| SAV–Magasin | Demande interne de pièces | `PARTS_INTERNAL_REQUEST`, `renderOfficialRecord` | Accès logistique agence | Signature de l'émetteur et cachet de l'agence | PDF technique à la demande |
| SAV–Magasin | Livraison interne | `PARTS_INTERNAL_DELIVERY`, `renderOfficialRecord` | Accès logistique agence | Signature du magasinier émetteur et cachet | PDF technique à la demande |
| SAV–Magasin | Retour interne | `PARTS_INTERNAL_RETURN`, `renderOfficialRecord` | Accès logistique agence | Signature du déclarant et cachet | PDF technique à la demande |
| SAV | Contrôle qualité | `WORKSHOP_QUALITY_CONTROL`, `renderAgencyBusinessPdf` | `service.order.quality_control` / `.view` | Précontrôle, snapshot, archive GED | Qualifié par SAV–stock |
| SAV | Restitution | `WORKSHOP_HANDOVER`, `renderAgencyBusinessPdf` | `service.order.handover` / `.view` | Précontrôle, snapshot, archive GED | Qualifié par SAV–stock |
| Magasin | Devis de pièces | `PARTS_QUOTATION`, `renderAgencyBusinessPdf` | `parts.quotation.decide` / `.view` | Précontrôle, snapshot, GED stable | PDF à deux images, relecture après décision |
| Magasin | Facture de vente | `INVOICE`, `renderInvoiceDocument` | `parts.sale.create` / `billing.invoice.view` | Précontrôle, snapshot, GED stable | Qualifiée par SAV–stock |
| Magasin | Bon de commande fournisseur | `PARTS_PURCHASE_ORDER`, `renderOfficialRecord` | `parts.purchase_order.view` | Signature de l'auteur et cachet de l'agence | PDF à la demande ; pas d'archive d'émission dans le flux actuel |
| Magasin | Bon de réception | `PARTS_PURCHASE_RECEIPT`, `renderAgencyBusinessPdf` | `parts.purchase_order.receive` / `.view` | Précontrôle, snapshot, GED stable | Qualification Magasin |
| Magasin | Bon de mouvement / retour | `PARTS_MOVEMENT`, `renderAgencyBusinessPdf` | `parts.stock.adjust` ou gestion du mouvement / `parts.stock.view` | Précontrôle, snapshot, GED stable | Qualification Magasin |
| Magasin | Inventaire pièces | `PARTS_INVENTORY`, `renderOfficialRecord` | `parts.inventory.view` | Politique optionnelle ; export instantané, non archivé | Filtres, CSV, Excel et action Imprimer préservés |
| SAV / Magasin | Transfert de caisse de transit | Aucun générateur PDF officiel identifié dans les routes de transit | Permissions de transit existantes | États et mouvements métier sans PDF propre | Aucun faux bordereau créé |
| Magasin | Achats directs et factures fournisseur externes | Flux d'achat et justificatifs importés ; pas de PDF LCA officiel d'achat direct identifié | Permissions achats/fournisseurs existantes | Original fournisseur conservé | Aucune marque LCA apposée sur un original tiers |

La cause exacte du PDF SAV vu pendant la recette ne peut pas être établie sans son snapshot GED et la configuration de politique, de signature et de cachet au moment de son émission. Le code permettait effectivement l'absence de marques si aucune politique n'était trouvée ou si elle autorisait une émission sans marque. La correction empêche désormais cette issue pour les nouveaux devis SAV et Magasin. Les PDF déjà archivés, même sans marques, restent intacts et doivent être recensés par le responsable si besoin.

## E. Ajustements ergonomiques

Le formulaire D03 est simplifié et garde les données anciennes en lecture. Le libellé de `LABOR` indique l'estimation horaire, celui de `PART` la quantité, et `NOTE` n'affiche aucun nombre. Le bouton « Imprimer le devis » a été retiré ; le lecteur PDF conserve sa fonction d'impression. En OR02, le bouton global de fin des travaux apparaît une seule fois après la remise commerciale supplémentaire et avant l'historique, avec les mêmes mutation, permissions et validations.

## F. Montants et fiscalité

La fonction centralisée `formatDocumentAmount` remplace les points de groupement par des espaces ordinaires lisibles par PDFKit et présente XAF sous le libellé « FCFA » dans les PDF. La devise technique des données et des API reste `XAF`. Les valeurs décimales utiles restent affichées avec virgule et deux chiffres. Les calculs de remise, bases HT, TVA et TTC n'ont pas été modifiés. Les PDF SAV, Magasin, factures commerciales, commandes fournisseur et totaux d'inventaire concernés sont harmonisés ; les archives antérieures ne sont pas régénérées. Les CSV/Excel d'inventaire gardent leurs valeurs numériques et leurs filtres.

La remise commerciale agit sur les lignes HT, puis la TVA est calculée selon le régime `tax_mode` enregistré. La dérogation « Sans TVA » est une action distincte soumise à `service.tax.override` et à une justification. Les tests n'établissent aucun lien automatique entre remise et exonération. Le texte libre de justification du document observé ne permet pas, seul, de conclure à un défaut du moteur fiscal. Aucun nouveau motif fiscal ni taux n'a été introduit.

## G. Validation technique

Node.js 22.23.2 et MySQL 8.4.11 ont servi aux suites ciblées. Les tests techniques s'appuient uniquement sur le conteneur isolé créé pour cette mission. Les données et marques fictives sont limitées aux tests. Les statuts ci-dessous doivent être lus avec les journaux conservés sous `/tmp/lca-sav-mag-02-*.log`. Le premier passage backend a mis au jour cinq tests obsolètes (format PDF et mocks GED) ; ils ont été corrigés et réussissent dans les suites ciblées. Le tableau retient uniquement le rejeu intégral final.

| Contrôle | Exécutés | Réussis | Échecs | Ignorés |
|---|---:|---:|---:|---:|
| Frontend complet `npm test` | 1 118 | 1 118 | 0 | 0 |
| Backend standard complet `npm test` | 2 433 | 2 313 | 0 | 120 |
| SAV02 HTTP/MySQL isolé | 1 | 1 | 0 | 0 |
| SAV–stock HTTP/MySQL isolé | 2 | 2 | 0 | 0 |
| Magasin achat/réception/devis HTTP/MySQL isolé | 1 | 1 | 0 | 0 |
| SAV-MAGASIN-03 HTTP/MySQL isolé | 1 | 1 | 0 | 0 |
| Contrôles TypeScript backend/frontend, builds, `git diff --check` | 5 | 5 | 0 | 0 |

Les quatre fichiers de suites conditionnelles ont produit cinq scénarios réussis au total sur MySQL 8.4. Les suites conditionnelles sont comptées séparément de la suite standard et aucun test ignoré n'est compté comme réussi. Les PDF SAV et Magasin ont été générés, relus avec `pdftotext`, contrôlés pour la présence de deux images et comparés à leurs métadonnées de marques GED. La validation visuelle et la recette fonctionnelle restent hors de cette mission.

**Verdict technique : conforme sur le périmètre automatisé exécuté.** La suite standard backend comporte 120 tests conditionnels ignorés par leur mode normal ; les cinq scénarios HTTP/MySQL directement concernés ont été lancés explicitement et ont réussi. Les autres tests conditionnels relèvent de prérequis ou de modules extérieurs à ce correctif et ne sont pas comptés comme qualifiés. La recette visuelle et métier du responsable reste nécessaire avant mise en service.

## H. Migrations et mise en service

Aucune migration nouvelle : les colonnes historiques et la colonne `DECIMAL(12,2)` des préconisations suffisent ; la règle d'intégralité est propre au type `PART`. Deux bases vides de la nouvelle instance de qualification ont été installées par le runner officiel jusqu'à la version 152. L'état final de `lca_sav_mag_qualification` est `READY`. Le responsable doit déployer le code selon sa procédure, vérifier dans Paramètres Concession les politiques actives de signature et cachet pour les documents SAV et Magasin, les versions d'images, les agences et les habilitations `document.signature.apply` et `stamp.use`. Il doit prévoir de corriger les configurations manquantes avant toute nouvelle émission, sans altérer les archives existantes. Codex n'a effectué ni commit, push, déploiement ni modification des bases persistantes.

## I. Réserves et contre-vérification utilisateur

Le responsable du projet vérifiera personnellement la présentation visuelle de D03, des préconisations, de l'action OR02 et des PDF, l'identité visible du signataire et du cachet, les cas historiques sans marques, les parcours sans réparation, la conversion vers l'OR, la facturation et les caisses de transit. Cette contre-vérification fonctionnelle et visuelle n'a pas été lancée par Codex. Les vues PDF à la demande sans cycle d'émission ni archive GED propre sont identifiées dans la matrice D ; leur archivage serait une évolution métier distincte.
