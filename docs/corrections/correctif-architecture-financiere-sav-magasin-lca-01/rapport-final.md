# CORRECTIF-ARCHITECTURE-FINANCIERE-SAV-MAGASIN-LCA-01 — rapport final technique

## A. Synthèse

Les encaissements SAV étaient affectés selon le compte de Trésorerie choisi, sans caisse SAV autonome ; le Magasin possédait une caisse de transit, mais débitait sa source à la confirmation. Les caisses ne pouvaient pas porter leurs dépenses justifiées, et le consolidé ne séparait pas suffisamment fonds détenus et fonds en transit.

Le circuit livré utilise les comptes et mouvements de Trésorerie existants. Chaque agence configure explicitement, par service et moyen de paiement, si les fonds sont détenus par la caisse SAV/Magasin ou reçus directement au centre. Un transfert opérationnel débite la source au départ ; la réception crédite la destination ; l'annulation restitue la source. Les dépenses et les règlements fournisseurs débitent les fonds réellement disponibles. Le journal commun lit `treasury_movements` ; les événements comptables empruntent le moteur de schémas existant. Le tableau de bord distingue les fonds en transit et les fonds centraux attribuables. Une sortie d'un compte central partagé sans agence identifiable affiche « Non attribuable » et laisse le total par agence indéterminé.

**Verdict : les 30 exigences sont implémentées et techniquement validées sur données fictives isolées, avec les réserves de mise en service ci-dessous.** La recette fonctionnelle et visuelle appartient au responsable du projet et n'a pas été réalisée par Codex.

## B. Matrice des 30 exigences

« Validée » signifie **Implémentée et techniquement validée** par les preuves indiquées. Les lignes avec « réserve » sont **Implémentées avec réserve** ; aucune n'est déclarée validée par une simple lecture de code.

| Exigence | Statut | Correction et preuve technique | Limite |
|---|---|---|---|
| FIN-COR-01 Caisse SAV | Validée | `sav_transit_accounts` relie agence et compte de Trésorerie ; encaissement, solde, dépense, transfert et restitution vérifiés par `operational-finance-mysql.integration.test.ts`. | Configuration par agence requise. |
| FIN-COR-02 Caisse Magasin | Validée | Compte Magasin conservé ; même départ/réception/restitution ; tests financiers et `parts-transit-mysql.integration.test.ts`. | Configuration des moyens requise. |
| FIN-COR-03 Moteur commun | Validée | `operational-finance.service.ts` mutualise routage, soldes, départ, décision et contrôles ; mouvements et comptabilité existants réutilisés ; test des deux services. | Références métier restent distinctes. |
| FIN-COR-04 Encaissement SAV | Validée | Facturation SAV crédite la destination explicitement configurée et crée un reçu de transit si le service détient les fonds ; test MySQL de facture archivée, paiement 500 000 et solde. | Absence de route compatible bloque le paiement. |
| FIN-COR-05 Encaissement Magasin | Validée | Ventes de pièces et paiements emploient la route Magasin ; paiement direct central sans crédit fictif du service ; tests MySQL principal et Magasin historique. | Configuration par moyen et agence requise. |
| FIN-COR-06 Nature/détention | Validée | `operational_payment_routes` distingue `SERVICE`/`CENTRAL` et espèces/chèque/électronique/banque ; validation serveur de la compatibilité ; test bancaire direct central et espèces. | Ne présume pas la détention en l'absence de route. |
| FIN-COR-07 Soldes réels | Validée | Soldes calculés depuis les mouvements postés, par compte et moyen ; fonds partis indisponibles, récupérations traçables ; assertions de soldes SAV/Magasin et récupération. | Les anciens mouvements administratifs restent qualifiés séparément. |
| FIN-COR-08 Moyens dynamiques | Validée | Interfaces utilisent les moyens actifs et routes configurées ; changement de moyen réinitialise la destination ; contrôles frontend et rejet backend dans les tests ciblés. | — |
| FIN-COR-09 Destinations dynamiques | Validée | Destinations filtrées par mapping, agence, moyen, activité, devise et source ; rejets MySQL des comptes non mappés/inactifs et montants excessifs. | — |
| FIN-COR-10 Débit au départ | Validée | `departOperationalTransfer` poste la sortie et le transfert dans une transaction ; test 500 000 → 400 000 avec 100 000 en transit, sans crédit central. | — |
| FIN-COR-11 Fonds en transit | Validée | `operational_transfer_postings` garde le statut et le montant ; consolidé et PDF/CSV/XLSX les exposent sans disponibilité centrale prématurée ; tests MySQL et relecture des exports. | — |
| FIN-COR-12 Réception | Validée | `decideOperationalTransfer` crédite la destination une seule fois sans nouveau débit source ; test de solde, idempotence et journal de réception. | — |
| FIN-COR-13 Annulation | Validée | Restitution par mouvement inverse unique ; annulation SAV/Magasin, refus suivi de restitution, nouvelle tentative et confirmation interdite vérifiés. | — |
| FIN-COR-14 Transaction/concurrence | Validée | Transactions MySQL, verrou d'agence, clés d'idempotence et contraintes uniques ; deux départs concurrents, dépense contre transfert et réception contre annulation testés. | — |
| FIN-COR-15 Dépense SAV | Validée | Dépense justifiée, contrôle de solde et permission SAV ; mouvement, GED et journal vérifiés sur MySQL. | — |
| FIN-COR-16 Dépense Magasin | Validée | Même mécanisme avec permission et compte Magasin ; idempotence et PDF justificatif relu sur MySQL. | — |
| FIN-COR-17 Fournisseurs | Validée | Le décaissement de facture fournisseur réutilise dette, budget et paiement existants avec source opérationnelle ; une facture, charge, sortie et règlement vérifiés. | L'imputation budgétaire et les droits existants doivent être configurés. |
| FIN-COR-18 Justificatifs | Validée | GED existante, type financier, taille/MIME, hash, agence et auteur du dépôt non lié ; accès après liaison contrôlé par domaine ; tests GED et PDF réel relu. | Droit GED requis pour télécharger. |
| FIN-COR-19 Journal financier | Validée | Nouvelle lecture paginée de `treasury_movements`, recherche/type/dates 10/20/50/100, dépenses et documents ; tests API sur départ, réception, dépense, fournisseur, remboursement et agence étrangère. | Les mouvements historiques gardent leur nature d'origine. |
| FIN-COR-20 Ergonomie des caisses | Implémentée avec réserve | Composant commun `SavTransitSection` pour SAV/Magasin, indicateurs encaissé/dépensé/remboursé/en transit/reçu/disponible et actions ; TypeScript, build et tests de structure passent. | Présentation visuelle réservée à la recette utilisateur. |
| FIN-COR-21 Consolidé | Validée | Tableau de bord existant et trois exports séparent caisse, centre attribuable et transit ; conservation des 800 000 fictifs, compte central partagé et « Non attribuable » vérifiés sur MySQL. | Une sortie centrale sans agence ne donne pas un solde d'agence chiffrable. |
| FIN-COR-22 Comptabilité | Validée | Événements départ/réception/annulation/dépense et récupération vers les schémas existants ; quatre schémas fictifs par agence ont produit des écritures équilibrées et idempotentes. | Comptes de caisse, transit, destination et charge à paramétrer réellement par agence. |
| FIN-COR-23 RBAC | Validée | Permissions SAV/Magasin distinctes, scopes `OWN`/`AGENCY` seulement, encaissement sans droit général de facturation ; tests API d'accès séparé et GED. | Aucune attribution de permission aux rôles existants. |
| FIN-COR-24 Agences | Validée | Routes, comptes, opérations, journal et documents filtrés par agence active côté serveur ; deux agences sur un même compte central testées. | — |
| FIN-COR-25 Historique | Validée | Migration additive sans reprise de solde ; comparaison stricte avant/après de facture, paiement, mouvement, transfert administratif et archive fictifs ; annulation ancienne sans crédit fictif. | Toute régularisation historique éventuelle reste à décider et exécuter séparément. |
| FIN-COR-26 Navigation Magasin | Implémentée avec réserve | Onglets horizontaux harmonisés et permissions préservées ; test statique ciblé, TypeScript et build. | Présentation visuelle réservée à la recette utilisateur. |
| FIN-COR-27 Section Inventaire | Validée | Onglet « Inventaire » à la huitième position, sous `parts.inventory.view` ; test de structure. | — |
| FIN-COR-28 Déplacement Inventaire | Validée | `PartsInventoryPanel` existant rendu directement dans cet onglet, sans panneau déroulant ; test de structure. | — |
| FIN-COR-29 Affichage exclusif | Validée | Une seule occurrence du composant, gardée par l'onglet Inventaire ; test de structure. | — |
| FIN-COR-30 Fonctions Inventaire | Implémentée avec réserve | Composant et API d'inventaire inchangés ; test des filtres, pagination, exports CSV/Excel et impression PDF, TypeScript et build. | Le rendu et les résultats métier seront vérifiés par le responsable du projet. |

## C–D. Architecture et réutilisation

| Moment | Caisse source | Fonds en transit | Destination centrale | Support |
|---|---:|---:|---:|---|
| Encaissement détenu par le service | Crédit | Aucun | Aucun | Paiement, reçu de transit, mouvement `PAYMENT` |
| Encaissement direct central | Aucun | Aucun | Crédit | Paiement et mouvement `PAYMENT` |
| Départ du transfert | Débit | Ouverture | Aucun | Transfert métier, `operational_transfer_postings`, mouvement `DEPARTED` |
| Réception | Aucun | Clôture | Crédit | Mouvement `RECEIVED` |
| Annulation avant réception | Crédit de restitution | Clôture | Aucun | Mouvement `CANCELLED` |
| Dépense ou règlement fournisseur | Débit | Aucun | Aucun | Mouvement de dépense ou décaissement budgétaire existant |
| Remboursement d'un paiement transféré | Retour des fonds depuis la destination, puis débit de remboursement | Aucun | Débit de retour | Mécanisme de récupération existant, avec moyen de paiement conservé |

Réutilisation : `treasury_accounts`, `treasury_movements`, `treasury_account_mappings`, transferts et réservations de Trésorerie, factures/paiements/avoirs, service fournisseur et budget, schémas/événements comptables, GED et cachets, RBAC dynamique, TanStack Query et composants de pagination. Les nouveaux fichiers `operational-finance.service.ts` et `.routes.ts` ne remplacent aucun de ces moteurs ; ils portent uniquement la règle de détention et de transfert SAV/Magasin. Le calcul de solde Magasin déduit les récupérations de l'indicateur transféré sans ajouter deux fois leur montant à la disponibilité.

## E. Migration et historique

La seule nouvelle migration est `153_operational_finance_foundation.sql`. Elle crée les relations opérationnelles manquantes et les permissions sans les attribuer aux rôles métier existants ; elle ne régularise aucune ancienne opération. Le runner officiel Node 22/MySQL 8.4.11 a validé : installation fraîche, montée 152 → 153, montée avec cinq lignes financières/documentaires fictives préexistantes inchangées, rejeu, reprise après interruption DDL, DML et avant journal global. Les neuf étapes et les postconditions ont été vérifiées sans manipulation des journaux. Le vérificateur officiel a contrôlé 120 migrations, la référence immuable jusqu'à 134 et l'exception de récupération 135 documentée. Le schéma de qualification qui avait échoué sur une postcondition DDL est resté intact et n'a pas été réutilisé.

Aucune base persistante ni donnée financière réelle n'a été modifiée. Une éventuelle reprise de soldes historiques nécessite un arbitrage et des opérations distinctes du présent correctif.

## F. Permissions

Les permissions nouvelles de configuration, consultation, dépense et transfert restent séparées par service. Les routes de collecte SAV et Magasin vérifient leurs permissions propres ; les routes financières exigent l'agence active et le scope `AGENCY`. Les documents GED conservent leurs contrôles de consultation. Aucun scope `GLOBAL`/`CONCESSION` n'est introduit et aucune permission n'a été attribuée automatiquement à un rôle métier existant.

## G. Validation technique et treize scénarios

- MySQL fictif isolé, Node 22.23.2, MySQL 8.4.11 : `operational-finance-mysql.integration.test.ts` 1/1, `parts-transit-mysql.integration.test.ts` 1/1 en mode MySQL puis 1/1 en mode TLS/WSS avec certificat temporaire, `treasury-flow-mysql.integration.test.ts` et `billing-payment-cancellation-accounting-mysql.integration.test.ts` 2/2. Aucun de ces tests exécutés n'a été ignoré.
- Scénarios 01–07 : encaissements 500 000/300 000, départs 100 000/200 000, réception, annulation, dépenses SAV/Magasin et conservation du total consolidé sont vérifiés par assertions MySQL. Le test Magasin historique couvre également des moyens hors espèces et une récupération après annulation.
- Scénario 08 : moyens/destinations configurés, compte inactif ou non mappé, fonds insuffisants et transfert bancaire fictif rejetés par API ; remise à zéro de destination contrôlée dans le composant.
- Scénario 09 : facture, dette, charge, règlement et mouvement fournisseur uniques vérifiés.
- Scénario 10 : clés d'idempotence, départs simultanés, dépense contre transfert, deux confirmations et réception contre annulation vérifiés ; `treasury-flow-mysql.integration.test.ts` prouve le rollback d'un mouvement financier avant commit. Les interruptions de migration DDL/DML/global ont été contrôlées séparément.
- Scénario 11 : permissions SAV/Magasin distinctes, refus inter-agences, GED et compte central partagé vérifiés.
- Scénario 12 : comparaison stricte d'un échantillon historique fictif avant/après migration ; absence de crédit/réception rétroactifs et refus d'une restitution fictive.
- Scénario 13 : test automatisé des neuf onglets, de l'accès Inventaire sous permission, de son rendu exclusif et de la conservation du composant, des filtres, exports et impression. Aucune recette visuelle au navigateur.
- Non-régression : 7 suites locales backend ciblées et 6 suites frontend ciblées passent après les dernières modifications des services partagés. TypeScript/lint backend et frontend sous Node 22, build backend, build frontend Vite vers `/tmp/lca-finance-build-gate`, et `git diff --check` passent. Le build frontend standard reste empêché par les droits préexistants de `frontend/dist/assets` ; aucun nettoyage ni changement de droits n'a été effectué. La commande alternative est `VITE_BUILD_OUT_DIR=/tmp/lca-finance-build-gate /tmp/lca-finance-node22 node_modules/vite/bin/vite.js build` depuis `frontend`.
- Démarrage complet : serveur compilé lancé sur un port local temporaire avec la base fictive migrée ; `/api/health` a répondu `ok`, puis arrêt propre du processus. Aucun Docker existant n'a été arrêté ou redémarré.

## H. Périmètre des changements

Backend : migration 153 et README ; routes et service opérationnels ; adaptations ciblées de facturation, transit SAV/Magasin, Trésorerie, tableau de bord, comptabilité, GED et libellés ; tests de ces consommateurs. Frontend : formulaire de paiement, caisses, paiement fournisseur, tableau de bord, navigation Magasin et tests de structure/pagination. L'inventaire et ses calculs, les workflows de stock, le plan comptable, le runner de migration et les autres modules restent inchangés. Aucun commit, push ou déploiement n'a été effectué.

## I. Mise en service par le responsable du projet

1. Appliquer la migration 153 avec le runner officiel, après sauvegarde et selon la politique MySQL du projet.
2. Pour chaque agence, créer/identifier la caisse SAV, conserver/configurer la caisse Magasin, puis paramétrer explicitement les routes par moyen et service. Les espèces vont à la caisse du service ; les autres moyens suivent leur détenteur réel. Configurer les mappings de destination centrale compatibles.
3. Paramétrer les schémas comptables par agence, dont le compte de fonds en transit, à partir du plan existant ; configurer les catégories budgétaires et justificatifs applicables. Ne saisir aucun numéro de compte fictif de qualification.
4. Attribuer les permissions SAV/Magasin nécessaires aux rôles voulus selon `AGENCY` ; vérifier GED et droits fournisseur/budget. Aucun rôle existant n'a reçu de droit automatiquement.
5. Examiner séparément les fonds et transferts historiques avant toute éventuelle régularisation. Ne pas réémettre les documents archivés.

## J. Réserves et conclusion

Les configurations financières et comptables réelles de chaque agence ne sont pas démontrées ici : les tests utilisent exclusivement des données fictives isolées. Une sortie non attribuable d'un compte central partagé empêche volontairement un solde consolidé chiffré par agence. Les variantes de l'historique réel au-delà de l'échantillon fictif et la recette fonctionnelle/visuelle restent à vérifier par le responsable du projet. Le build frontend standard demeure bloqué par les droits préexistants sur `dist/assets`, tandis que le build alternatif passe.

**CORRECTIF-ARCHITECTURE-FINANCIERE-SAV-MAGASIN-LCA-01 — 30/30 EXIGENCES IMPLÉMENTÉES ET TECHNIQUEMENT VALIDÉES SUR ENVIRONNEMENT ISOLÉ, AVEC RÉSERVES DE CONFIGURATION ET DE RECETTE UTILISATEUR — CAISSES SAV ET MAGASIN AUTONOMES ET HARMONISÉES — INTÉGRITÉ FINANCIÈRE ET COMPTABLE VALIDÉE TECHNIQUEMENT — EXISTANT PRÉSERVÉ.**
