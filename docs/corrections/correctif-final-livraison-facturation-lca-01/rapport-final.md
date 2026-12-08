# CORRECTIF-FINAL-LIVRAISON-FACTURATION-LCA-01 — rapport final consolidé

Date : 8 décembre 2026. Qualification technique automatisée sous Node.js 22.23.5 et MySQL 8.4.11. Aucune recette fonctionnelle ou visuelle manuelle.

## Résultat et causes

**28 exigences techniquement qualifiées sur 29 ; UI-05 reste partiellement qualifiée.** Le champ `balance_due_date` est l'échéance du *solde*, et le modèle d'autorisation ne contient ni date d'expiration de l'autorisation ni état `EXPIRED`. Assimiler cette échéance à une expiration changerait la règle métier existante sans fondement explicite. Les messages distinguent maintenant règlement, absence, insuffisance, révocation et couverture valide ; le cas « autorisation expirée » exige un arbitrage métier et une définition de données. Aucune validation visuelle ou utilisateur n'est revendiquée.

Les anomalies traitées provenaient de quatre écarts ciblés : le prix historique TTC du catalogue était présenté comme une saisie TTC obligatoire et la TVA était forcée ; les agrégats de livraison incluaient toute facture de la vente, même sans provenance livraison ; les factures de service `other` étaient étiquetées « manuelles » ; les écrans exposaient des statuts et libellés anglais ainsi qu'un double marquage FCFA/XAF. Les sélecteurs de dates avaient déjà été corrigés dans la mission précédente ; leur travail et ses preuves ont été conservés, sans reprise du chantier.

## Matrice individuelle des 29 exigences

| Référence | Qualification technique | Preuve ou réserve |
|---|---|---|
| DAT-01 | Qualifiée | Calendrier interactif français déjà corrigé ; test DOM de sélection, navigation et modification réussi. |
| DAT-02 | Qualifiée | Sélection directe date, heure 00–23 et minute 00–59 ; test DOM de date/heure réussi. |
| DAT-03 | Qualifiée | Affichage JJ/MM/AAAA et HH:mm ; contraintes, valeurs initiales et états des champs couverts par les tests du composant partagé. |
| DAT-04 | Qualifiée | Diff final contrôlé : aucune modification backend de format, fuseau, stockage ou calcul de date ; valeurs techniques frontend inchangées. |
| SRV-01 | Qualifiée | Formulaire HT, choix fiscal, taux et montants calculés en lecture seule, nom et description ; build et TypeScript réussis. |
| SRV-02 | Qualifiée | Champ « Ordre » retiré des formulaires ; `display_order` et classement SQL conservés. |
| SRV-03 | Qualifiée | `TAXABLE`/`TAX_EXEMPT` enregistrés ; contrainte MySQL et factures avec/sans TVA vérifiées. |
| SRV-04 | Qualifiée | Taux lu par le résolveur fiscal existant et exposé en lecture seule ; aucun 18,9 % codé en dur dans le formulaire ou la route. |
| SRV-05 | Qualifiée | `calculateTaxLine` contrôle le HT côté backend ; 150 000 HT → 28 350 TVA → 178 350 TTC, ou 150 000 sans TVA ; PDF relus. |
| SRV-06 | Qualifiée | Cartes du catalogue et panneau livraison affichent HT, mode, taux, TVA, TTC ; actions activer/désactiver et modifier conservées. Les lignes historiques indiquent explicitement leur prix TTC non converti. |
| SRV-07 | Qualifiée | Copie historique 173→175 : prix TTC fictif 150 000 inchangé, colonnes fiscales `NULL` ; aucun `UPDATE` des factures ou services historiques dans les migrations. |
| FAC-01 | Qualifiée | Une facture `other` distincte reste créée par le flux existant de facturation ; aucun moteur ajouté. |
| FAC-02 | Qualifiée | Factures tests avec/sans TVA liées à une vente : total et taxe de la facture véhicule identiques avant/après ; aucun `UPDATE` de celle-ci dans la route d'ajout. |
| FAC-03 | Qualifiée | Provenance `delivery_services.invoice_id` renvoyée par Billing ; type affiché « Facture complémentaire de livraison » dans Billing et sur le PDF ; type et rendu des vraies factures manuelles inchangés. |
| FAC-04 | Qualifiée | Liens existants client, vente, livraison, service, agence, facture et ligne conservés ; provenance vérifiée sur les deux factures tests. |
| FAC-05 | Qualifiée | Factures MySQL fictives et PDF réels relus : 150 000 HT/28 350 TVA/178 350 TTC avec TVA ; 150 000/0/150 000 sans TVA. Régime, taux et prix sont figés sur la facture et sa ligne. L'instruction SQL exacte de la route a été exécutée puis annulée : 15 paramètres acceptés. |
| FAC-06 | Qualifiée | Factures accessibles via la requête Billing, PDF générés ; paiement, avoir et intégration comptable existants traitent les factures émises sans filtre excluant `other`. Aucun schéma ni compte comptable modifié. |
| FAC-07 | Qualifiée | Transaction et clés uniques existantes conservées ; intention réutilisée pour une autre livraison rejetée ; 7 scénarios de concurrence MySQL service réussis, sans double facture. |
| LIV-01 | Qualifiée | Agrégat limité à la facture véhicule et aux factures liées à cette livraison ; livraisons annulées écartées du contrôle actif ; soldes MySQL concordants sur deux livraisons. |
| LIV-02 | Qualifiée | Bloc compact : principal, services, total, encaissements réels, avoirs appliqués, soldes séparés et global ; valeurs `amount_paid` utilisées sans assimiler un avoir à un paiement. |
| LIV-03 | Qualifiée | Autorisation active et historique préservés ; auteur, date/heure, échéance du solde, motif et état français visibles ; aucune révocation implicite lors de l'ajout. |
| LIV-04 | Qualifiée | Garde financière réelle : service impayé au-delà du plafond rejeté ; montant non couvert calculé et affiché ; plafond non modifié. |
| LIV-05 | Qualifiée selon les règles existantes | Transaction MySQL annulée : le règlement du service rétablit l'autorisation initiale ; tests MySQL de nouvelle autorisation et d'historique réussis. Aucun paiement créé par une autorisation. La durée de validité reste l'arbitrage signalé sous UI-05. |
| LIV-06 | Qualifiée | Garde transactionnelle de remise et préparation existantes conservées ; 8 scénarios MySQL d'autorisation/finalisation/paiement/révocation réussis après ajustement du périmètre. |
| UI-01 | Qualifiée | Tous les statuts de la fiche livraison et le toast de transition ont un libellé français, dont `planned` → « Planifiée » ; valeurs API/MySQL inchangées. |
| UI-02 | Qualifiée | Montants XAF des panneaux livraison et services rendus en FCFA sans suffixe XAF supplémentaire ; code ISO XAF conservé dans les API et la base. |
| UI-03 | Qualifiée | Mention Billing remplacée par « facturation complémentaire » dans le panneau concerné ; aucune route de facturation changée pour ce seul libellé. |
| UI-04 | Qualifiée | Sélecteur de document avec « Sélectionner un fichier » et « Aucun fichier sélectionné » ; input réel, types acceptés et téléversement GED conservés. |
| UI-05 | **Partielle — réserve métier** | Messages absence, insuffisance, révocation, solde et autorisation valide corrigés. Le cas « autorisation expirée » ne peut être qualifié : `balance_due_date` est une échéance de paiement, pas une date d'expiration de l'autorisation ; aucun état technique d'expiration n'existe. |

| Domaine | Nombre | Qualifiées | Réserve |
|---|---:|---:|---:|
| Sélecteurs dates/heures | 4 | 4 | 0 |
| Services et fiscalité | 7 | 7 | 0 |
| Facturation complémentaire | 7 | 7 | 0 |
| Situation financière et livraison | 6 | 6 | 0 |
| Francisation ciblée | 5 | 4 | 1 |
| **Total** | **29** | **28** | **1** |

## Qualification et conservation

- **Migrations 174 et 175** : installation fraîche jusqu'au niveau 175 ; copie 173→175, rejeu de chacune sans avertissement ; interruption simulée après le DDL 174 avant journalisation, reprise `RECOVERED`, puis 175 appliquée. L'ancienne ligne catalogue reste à 150 000 TTC et `NULL` fiscal. Les contraintes MySQL rejettent une seule colonne fiscale renseignée. Le runner, son bootstrap et ses journaux sont inchangés ; aucun checksum contourné ni état effacé. Migration 175 complète 174 de façon additive après découverte d'un cas `CHECK UNKNOWN` ; 174 n'a pas été réécrite après son premier essai.
- **Fiscalité et documents** : calculs 18,9 % et 0 % vérifiés, factures tests distinctes 22 et 23 dans la base isolée ; deux PDF réels générés et relus par extraction textuelle, portant le libellé « Facture complémentaire de livraison » ; un PDF manuel fictif reste générable. Les champs HT, TVA, TTC, provenance, statut et facture véhicule inchangée sont vérifiés. Aucune facture historique, signature, archive ou écriture comptable existante n'a été réécrite.
- **Finance** : requête réelle de la fiche exécutée sur MySQL pour deux livraisons ; solde global égal à solde véhicule + solde des services. Garde financière testée sur MySQL : dépassement refusé, autorisation initiale redevenue suffisante après règlement simulé et intégralement annulé par rollback. Les suites de concurrence dédiées ont réussi **14/14 tests**, puis **8/8** après le filtrage des livraisons annulées.
- **Automatisation Node 22** : lint TypeScript backend et frontend réussis, build Vite de production réussi. Les suites backend ciblées ont réussi après actualisation des assertions SQL (6/6 au contrôle final) ; les suites frontend ciblées ont réussi (4/4 au contrôle final), dont le calendrier. Les deux échecs intermédiaires de tests de contrat venaient des anciens textes de requête et de message et ont été corrigés sans supprimer ni ignorer de test. La qualification antérieure des sélecteurs comportait 9/9 suites réussies et n'a pas été répétée intégralement. Démarrage temporaire de l'API sur la base isolée : `/api/health` a répondu `ok` ; processus de test arrêté proprement, aucun conteneur existant touché.
- `git diff --check` réussi. Le diff des dates montre uniquement le composant et son test frontend déjà réalisés avant cette mission ; aucune migration ou logique backend temporelle ajoutée. Aucun test manuel visuel ou fonctionnel effectué.

## Fichiers concernés

- `backend-node/database/migrations/174_delivery_service_tax_choice.sql`, `175_delivery_service_tax_choice_pair.sql` et `README.md` : choix fiscal additif, intégrité de la paire nullable et documentation de reprise.
- `backend-node/src/modules/deliveries/delivery-service.routes.ts`, `delivery.routes.ts`, `backend-node/src/modules/billing/sale-financial-gate.ts`, `billing.routes.ts`, `backend-node/src/modules/documents/commercial-document.ts` : facturation fiscale, provenance, libellé du PDF complémentaire et soldes de la livraison ; règles de préparation, permissions et paiements existants conservés.
- `frontend/src/modules/settings/DeliveryServicesSettings.tsx`, `frontend/src/modules/deliveries/DeliveryServicesPanel.tsx`, `DeliveryFinancialAuthorizationPanel.tsx`, `DeliveryDetailPage.tsx`, `frontend/src/modules/billing/BillingPage.tsx`, `frontend/src/api/erpHooks.ts`, `frontend/src/lib/userFacingLabels.ts`, `frontend/src/types/index.ts` : formulaire et affichage fiscal, libellés, montants et rafraîchissement des soldes.
- Tests ciblés backend de livraison/RBAC/finance, `backend-node/test/delivery-final-tax-finance.test.ts`, et test frontend de stabilisation : attentes adaptées aux requêtes et messages corrigés, scénario chiffré ajouté. Les fichiers du correctif antérieur des sélecteurs restent préservés dans le répertoire de travail.

**Réserve à arbitrer :** définir si l'échéance du solde met fin à l'autorisation de livraison ou si une date d'expiration propre à l'autorisation est nécessaire. Aucun blocage par expiration n'a été ajouté sans cette décision. Cette réserve empêche de conclure « 29/29 ».

Aucune modification hors du périmètre demandé par cette mission ; les modifications des sélecteurs déjà présentes ont été préservées. Aucun commit, push, déploiement, intervention en production, nettoyage Docker ou recette manuelle.
