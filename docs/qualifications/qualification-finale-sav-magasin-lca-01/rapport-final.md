# Qualification finale technique SAV–Magasin LCA 01

Date : 5 décembre 2026. Périmètre : sources présentes dans le répertoire de travail, sans recette au navigateur ni changement de données métier persistantes.

## Synthèse et verdicts

| Domaine | Verdict technique | Motif |
| --- | --- | --- |
| SAV / Atelier | **Validé** | Réception groupée, devis global, OR, retours de pièces, encaissements et restitutions passent, y compris les deux scénarios complets rejoués sur MySQL 8.4. |
| Magasin des pièces | **Validé sur les contrôles exécutés** | Achat direct, stock concurrent, devis, inventaire PDF/CSV/XLSX, cloisonnement et caisse passent. |
| Intégration SAV–Magasin | **Validée sur les contrôles exécutés** | Facture interne au prix HT accepté, règlements atomiques, devis global, retour et traçabilité couverts par les tests récents et les preuves antérieures précisées ci-dessous. |
| Circuits financiers | **Validés** | Départ, réception, annulation, protection des fonds engagés, isolation, soldes et exports financiers passent sur MySQL isolé. |
| Documents générés | **Validés sur la couverture ciblée et historique** | PDF réels relus, archives GED et marques vérifiées ; les deux parcours complets incluent les documents de restitution. |

**SAV ET MAGASIN — QUALIFICATION TECHNIQUE FINALE VALIDÉE — PRÊTS POUR VALIDATION UTILISATEUR.** Les deux scénarios historiques ont été actualisés et réussissent intégralement sur MySQL 8.4 isolé, sans modification du code applicatif. La recette fonctionnelle et visuelle demeure à la charge du propriétaire.

## Sources antérieures exploitées

- [Audit financier SAV–Magasin](../../audits/audit-circuit-financier-sav-magasin-lca-01/rapport-audit.md) et [correctif d'architecture financière](../../corrections/correctif-architecture-financiere-sav-magasin-lca-01/rapport-final.md).
- [Qualification d'intégration SAV–Magasin](../integration-qualification-sav-magasin-lca-01/rapport-final.md), notamment sa matrice documentaire, ainsi que [verdict de l'évolution SAV–Magasin 03](../../evolutions/evolution-lca-sav-magasin-03/30-verdict-final.md), [rapport PDF/GED](../../evolutions/evolution-lca-sav-magasin-03/21-rapport-documents-pdf-ged.md) et [levée des réserves SAV–Magasin](../../corrections/correctif-qualification-lca-global-04/30-rapport-levee-reserves-sav-magasin-03.md).
- [Correctif recette SAV–Magasin 02](../../corrections/correctif-recette-sav-magasin-lca-02/rapport-final.md), [aperçu facture SAV](../../corrections/correctif-apercu-facture-sav-lca-01/rapport-final.md), [signataire des documents](../../corrections/correctif-signataire-documents-lca-01/rapport-final.md) et [recette fonctionnelle récente](../../recettes/recette-fonctionnelle-sav-magasin-lca-01/rapport-et-guide.md).

Les rapports antérieurs servent de preuves historiques ; seuls les tests listés ci-dessous ont été rejoués dans cette mission. La recette récente conclut « validée avec réserves » parce qu'elle n'atteste pas le fractionnement du règlement interne individuel ni le solde central juste avant les deux confirmations. Ces limites relèvent de la preuve utilisateur et ne sont pas présentées comme des défauts techniques.

## Matrice consolidée des réserves

| Origine / sujet | État à cette qualification | Justification |
| --- | --- | --- |
| Audit initial : caisse SAV autonome, double comptage, réception comptable | **Levée** | Correctif financier antérieur ; intégration MySQL actuelle vérifie débit source unique, fonds en transit, crédit central unique, annulation et total consolidé. |
| Caisse supprimée ou désactivée provoquant une alerte globale malgré une caisse active | **Levée techniquement** | Sélection multicaisse et tests de pluralité/états réussis ; aucune recette visuelle renouvelée. |
| Caisse opérationnelle présentée comme compte central ordinaire | **Levée techniquement** | Compte marqué `operational_domain`, aucune action de gestion comptable ordinaire ; sélecteurs frontend excluent ce domaine. Le compte reste visible dans les états de trésorerie appropriés. |
| Réactivation des caisses désactivées | **Levée** | Service et action existants ; assertion MySQL ajoutée : statut et moyens conservés, zéro mouvement, caisse supprimée non réactivable. |
| Suppression logique non reflétée en comptabilité | **Levée dans le code courant** | `listAccounts` exclut les comptes liés à une caisse `is_deleted=TRUE` et conserve les mouvements historiques. |
| Totaux `NaN` de `FI-SAV-MAG-2` | **Levée** | Recette reprise : 7 500 + 38 000 = 45 500 FCFA ; test facture interne du prix HT accepté réussi. |
| Préconisations structurées masquées par « Aucune » | **Levée** | Test frontend ciblé réussi sur une préconisation structurée. |
| Message technique au statut `received` | **Levée dans les sources courantes** | Traduction et précondition de démarrage des travaux contrôlées par les tests ciblés. |
| Francisation OR, historiques, dates et ergonomie caisses | **Levée techniquement** | Tests frontend ciblés : libellés, pagination, panneaux, navigation et saisies. Aucune recette visuelle lancée. |
| PDF d'inventaire sans signature/cachet ; signataire ; facture SAV redirigée | **Levée techniquement** | Test MySQL d'inventaire signé et relu ; tests documentaires ; correctifs antérieurs d'archive et d'aperçu. |
| Premier règlement partiel de la facture interne et solde central avant réception lors de la recette | **Réserve de preuve utilisateur** | Parcours de recette non réexécuté ; les règles atomiques et financières passent en automatisé. |
| Deux scénarios historiques SAV retour/encaissement | **Levée le 5 décembre 2026** | Fixtures multicaisses SAV/Magasin et moyens standards compatibles ; transferts depuis la caisse source, annulation puis restitution des fonds, confirmation par habilitation dynamique. Rejeu complet **2/2 réussi**. |

## Qualification exécutée

Deux bases **nouvelles et fictives** ont été créées sur une instance MySQL **8.4.11 isolée** : `lca_finance_qual_final_20261204` et `lca_int_sm_12ab34cd`. Le runner officiel a appliqué le niveau **159** à chacune, sans avertissement. Node **22.23.5** a exécuté tests, TypeScript, lint et builds dans un conteneur de qualification neuf. `pdftotext` a été installé uniquement dans ce conteneur pour relire les PDF réels. Les ressources Docker préexistantes n'ont pas été arrêtées, redémarrées, supprimées ou remplacées ; les nouvelles ressources restent en place.

| Contrôle | Résultat |
| --- | --- |
| Backend ciblé hors MySQL : finance, transit, OR, pièces, RBAC, aperçu documentaire, évolution SAV–Magasin | **87/87 réussis**, aucun ignoré. |
| Frontend ciblé : diagnostic, navigation/permissions, pagination et ergonomie, journal | **10/10 réussis**, aucun ignoré. |
| PDF, reçus, marques et routes documentaires ciblés | **18/18 réussis**, aucun ignoré. |
| MySQL multicaisse et réception groupée | **2/2 réussis**. |
| MySQL réactivation multicaisse, avec assertion ajoutée | **1/1 réussi** ; même suite multicaisse rejouée après extension. |
| MySQL facture interne ; devis SAV global ; devis Magasin/stock concurrent/PDF GED | **1/1**, **1/1**, **1/1** réussis. |
| MySQL finance opérationnelle et exports CSV/XLSX/PDF | **1/1 réussi** lors du rejeu seul. Premier essai : `pdftotext` absent ; second essai concurrent : deadlock entre suites ; les deux causes de qualification ont été éliminées avant le résultat final. |
| MySQL achat direct, inventaire signé, stock concurrent et destinations SAV | **2/2 réussis**. |
| MySQL parcours SAV « réception à restitution », espèces et virement | Échec historique initial **0/2** avec fixtures obsolètes ; après correction ciblée, rejeu intégral **2/2 réussis**, 0 échec, 0 ignoré. Le scénario espèces vérifie 350 FCFA exonérés ; le virement 472 FCFA TTC. |
| Lint backend et frontend | **Réussis**. |
| TypeScript backend et frontend | **Réussis**. |
| Build backend (`tsc`) et frontend (`vite`) | **Réussis** ; sortie frontend alternative `/tmp/lca-qual-final-sav-mag-frontend-dist`, pour éviter les permissions préexistantes de `frontend/dist`. |
| `git diff --check` | **Réussi**. |

Les intégrations exécutées couvrent directement API HTTP, agency/RBAC, idempotence, paiements, transferts, documents, stocks et concurrence. Les tests conditionnels non pertinents pour ce périmètre n'ont pas été lancés. Aucun navigateur n'a été utilisé dans cette qualification.

## Documents : génération et relecture

| Famille | Preuve de cette mission | Complément antérieur / limite |
| --- | --- | --- |
| Devis SAV global et facture groupée | PDF générés et texte extrait par `pdftotext` ; deux véhicules et sous-totaux individuels vérifiés. | Devis individuel et autres variantes : rapport d'intégration antérieur. |
| Factures SAV et Magasin, reçus | Archives GED, empreintes, paiements et reçus exercés dans les tests financiers ; PDF réel relu. | Validation détaillée des autres variantes et marques : rapport d'intégration et correctif signataire. |
| Facture interne SAV–Magasin et règlements | Génération GED et prix HT/quantités/règlements contrôlés par intégration MySQL. | Aucun nouveau modèle documentaire créé. |
| Inventaire Magasin PDF filtré | PDF généré, texte et FCFA relus, signature/cachet et autorisations vérifiés en MySQL. | Ancienne impression d'inventaire : preuve historique dans la matrice d'intégration. |
| Inventaire Magasin CSV et Excel | CSV relu (désignation, quantités, totaux) ; classeur chargé par ExcelJS et valeurs contrôlées. | Aucune modification d'export. |
| Devis Magasin, achat/réception et mouvement de stock | PDF archivé et relu ; 21 600 FCFA contrôlés ; intégrité GED et stock vérifiés. | Bons fournisseur, livraisons/retours internes et variantes : matrice d'intégration antérieure. |
| États financiers PDF, CSV, XLSX | Trois fichiers produits et relus ; fonds centraux, en transit et total contrôlés ; feuille Excel « Rapport financier ». | Pas de contrôle visuel au navigateur. |
| Diagnostic, OR, contrôle qualité, restitution, demande/livraison/retour internes | Les deux parcours MySQL complets atteignent désormais la restitution ; archives signées/cachetées, empreintes, permissions et PDF servis relus. | Les autres variantes restent couvertes par la matrice d'intégration antérieure. |
| Justificatifs de dépenses et transferts | Mouvements, journaux et états financiers contrôlés. | Aucun nouveau bon PDF propre à ces actions n'est identifié dans la matrice antérieure ; aucun modèle ajouté. |

Les archives historiques signées/cachetées n'ont pas été régénérées ou modifiées. L'accès direct au PDF archivé de la facture SAV est couvert par le correctif antérieur et le test d'immuabilité documentaire rejoué ici.

## Fichiers modifiés et suites à donner

- `backend-node/test/sav-magasin-03-cash-boxes.integration.test.ts` : ajout d'assertions ciblées sur la réactivation, les moyens de paiement, l'absence de mouvement et l'impossibilité de réactiver une caisse supprimée. Aucun code produit modifié dans cette mission.
- `backend-node/test/sav-internal-stock-return-mysql.integration.test.ts` : fixtures SAV et Magasin multicaisses, moyens de paiement standards, référence de virement, source et destination distinctes ; assertions des soldes et mouvements réels ; protection contre l'annulation d'un paiement engagé ; suppression de l'attente d'un refus d'auto-confirmation fondé sur l'identité. Le même acteur disposant de la permission `service.transit.confirm` confirme son transfert.
- Le présent rapport est l'autre fichier actualisé lors de la levée de réserve. Les autres modifications visibles dans le répertoire préexistaient et ont été conservées.

La dernière réserve technique est levée. Aucun défaut applicatif n'a été constaté. Les seuls contrôles fonctionnels et visuels restants relèvent de la validation utilisateur.
