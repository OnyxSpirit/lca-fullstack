# Rapport final — évolution vente multivéhicule LCA-01

Date : 10 décembre 2026. État : **qualification technique validée sur environnement isolé Node 22 / MySQL 8.4**.

## 1. Synthèse exécutive

La reprise a terminé les six corrections RES-MULTI dans le code local : regroupement commercial et snapshot par ligne émise, besoins automobiles persistés dès la prospection, reprise des prix et des centimes d'une pro forma ou d'un devis émis, liste des VIN de livraison avec états, finalisation groupée par réutilisation de la signature individuelle, et allocation fiscale exacte au centime. Une migration additive 185 complète la migration 184 sans altérer les migrations historiques.

La qualification technique ciblée est acquise : MySQL 8.4 (installation, montée historique, rejeu, interruption), Node 22, ventes de un et trois VIN, pro forma indépendante convertie, facture principale unique, règlements, avoir/remboursement partiels à TVA 18 %, trois livraisons signées, facture mixte VN/VO, facture complémentaire, autorisation de solde, écritures et documents réels ont des preuves ci-dessous. Les schémas comptables de qualification ont été ajoutés uniquement au clone fictif, dont la configuration copiée ne couvrait pas décembre 2026. Le paramétrage comptable actif est un prérequis de l'environnement de recette. La matrice compte 33 exigences traitées, 37 scénarios réussis et 1 non applicable ; aucun succès n'est extrapolé.

Les **88 exigences comptables antérieures** sont conservées sans réouverture ni nouvelle affirmation de qualification. Leur matrice et leurs arbitrages restent dans `docs/corrections/correctif-recette-comptabilite-generale-lca-01/rapport-final.md` et le rapport comptabilité/trésorerie le plus récent : `docs/corrections/levee-reserves-finales-comptabilite-tresorerie-lca-01/rapport-final.md`. La présente matrice porte sur les 33 exigences VTE-MULTI ajoutées ensuite.
## 2. Architecture initiale constatée

`sales` porte la transaction et `sale_items` ses lignes. Le flux de création, la garantie et plusieurs lectures supposaient un seul véhicule. `proforma_items` et `invoice_items` sont déjà multilignes. La réservation intervient à la création de vente. Une `delivery` porte un seul véhicule avec sa checklist, ses services, sa validation financière et son PV. Les règlements restent attachés à la facture. Le reporting agrège ventes et factures, avec un risque de double comptage si une vente porte plusieurs VIN.

## 3. Architecture retenue et mécanismes réutilisés

Une vente et une facture principale demeurent les objets commerciaux et financiers. Chaque VIN est porté par une ligne `sale_items` de quantité 1 ; le formulaire regroupe les VIN par modèle/version/nature et affiche leur quantité. Les réservations, garanties et livraisons sont individualisées par VIN. La vente conserve une référence facultative à sa pro forma source ; la pro forma créée depuis une vente conserve la référence inverse. Le calcul fiscal existant, les verrous transactionnels, les gardes financières, les droits par agence et les générateurs documentaires existants sont réutilisés. Aucune synchronisation rétroactive des documents émis n’est ajoutée.

## 4. Modifications frontend

`NewLeadModal` et `CrmPage` enregistrent, relisent et affichent les besoins modèle × quantité ; `QuotationModal` les reprend. `SaleWizardModal` présélectionne les VIN compatibles depuis le prospect ou un devis, propose la création du client depuis le prospect si le commercial y est autorisé et impose le respect des modèles et quantités avant l'étape suivante. Il regroupe les VIN par modèle/version/nature et demande des conditions et garanties propres à chaque VIN. `SaleDetailPage` présente les groupes commerciaux et les VIN physiques. `NewInvoiceModal` expose la facture unique. `NewDeliveryModal` affiche les VIN prêts, indisponibles, planifiés et livrés ; `GroupDeliveryFinalizationModal` permet de signer les fiches choisies avec réceptionnaire et kilométrage individuels, en distinguant succès et échecs. Les libellés de ces écrans restent en français.
## 5. Modifications backend

`commercial-source-allocation.ts` répartit les centimes HT, remise, TVA et TTC d'une ligne émise entre les VIN sans changer ses totaux. `commercial-vehicle-groups.ts` regroupe les VIN uniquement si leurs conditions commerciales correspondent ; les références et prix unitaires commerciaux sont persistés sur les lignes physiques. `sale-multi.service.ts` réserve les VIN sous transaction, crée le client du prospect via le service existant quand il manque et que la permission est acquise, lie les sources, vérifie agence, disponibilité et unicité, et préserve les garanties individuelles. La facturation reprend exactement les snapshots de la vente ; une anomalie révélée par le test HTTP a été corrigée dans la sélection des totaux de vente. Les PDF commande, facture et pro forma utilisent les groupes tout en indiquant les VIN. Les livraisons conservent leur finalisation individuelle et les contrôles financiers/documentaires existants ; l'interface groupée appelle ces opérations une par une et restitue les résultats individuels.
## 6. Évolution MySQL et compatibilité historique

La migration additive `184_multi_vehicle_sale_foundation.sql` porte les relations vente/pro forma et l'unicité garantie par `(sale_id, vehicle_id)`. La migration additive `185_multi_vehicle_commercial_group_snapshot.sql` ajoute les snapshots commerciaux aux lignes de vente et pro forma, ainsi que `leads.vehicle_needs`. Aucune migration exécutée antérieurement ni le runner n'a été modifié. `db:migrations:verify` valide 152 migrations et la référence immuable jusqu'à 134.

Qualification réelle MySQL 8.4.11 dans `lca-finres-qual-20261209` : base vierge `lca_multi_fresh_20261210` montée jusqu'à 185 ; copie de la base historique niveau 183 dans `lca_multi_history_20261210` montée jusqu'à 185, puis rejouée sans étape en attente ; comparaison ligne par ligne des colonnes originales de 12 tables (ventes, lignes, factures, règlements, garanties, livraisons, écritures, documents, pro formas et prospects) réussie ; unicité garantie vérifiée. Sur `lca_multi_resume_20261210`, une interruption simulée après le DDL 184/étape 2 et avant validation du journal a été reprise avec état `RECOVERED`, puis migration 185 appliquée sans avertissement. Les trois bases sont fictives et isolées. Aucune donnée réelle n'a été modifiée.
## 7. Représentation et limites

Une vente demeure une transaction et chaque VIN garde une ligne physique de quantité 1. Les groupes commerciaux sont des vues calculées depuis ces lignes et leurs snapshots, sans nouvelle table ni moteur fiscal. Les PDF de commande, facture et pro forma générés sur la vente fictive de trois VIN montrent les VIN et une quantité 2 pour deux exemplaires du même modèle. La facture principale reste unique. Les lignes de pro forma non automobiles étaient absentes du schéma initial ; leur conversion est **non applicable au module actuel**, sans extension métier. L'exactitude au centime est prouvée par une pro forma indépendante émise à quantité 2, remise de 0,03, TVA à 18 %, puis une vente et une facture aux mêmes totaux. Un avoir de 1 000 HT et 180 TVA sur un VIN, son remboursement de 1 180 et leurs écritures ont été contrôlés sur cette facture.
## 8. Matrice des 33 exigences VTE-MULTI

Les états distinguent implémentation et niveau de preuve ; les 33 références ont une preuve ciblée. Aucune recette manuelle n'est incluse.

| Référence | Exigence | État | Preuve ou réserve précise |
|---|---|---|---|
| VTE-MULTI-01 | Conservation du workflow commercial | Implémenté ; API/MySQL ciblés réussis | Vente monovéhicule par l’ancienne forme de requête, annulation puis nouvelle réservation réussies. |
| VTE-MULTI-02 | Sélection multivéhicule | Implémenté ; API et PDF ciblés réussis | Trois VIN (2 du même modèle, 1 autre modèle) réservés en une vente ; commande et facture regroupées, VIN conservés. |
| VTE-MULTI-03 | Gestion des quantités | Implémenté ; API et domaine ciblés réussis | Quantités 2+1 et lignes physiques de quantité 1 contrôlées sur MySQL 8.4. |
| VTE-MULTI-04 | Conservation des ventes individuelles | Implémenté ; API/MySQL ciblés réussis | Ancienne création à un VIN exercée sur MySQL 8.4 ; une ligne physique et une réservation. |
| VTE-MULTI-05 | Continuité depuis la prospection | Implémenté ; API et UI ciblées réussies | Besoins 2+1 persistés et relus ; prospect sans client converti en client et vente trois VIN par API, sans doublon au rejeu ; présélection wizard testée. |
| VTE-MULTI-06 | Génération d'une proforma depuis la vente | Implémenté ; API/PDF ciblés réussis | Pro forma brouillon créée par API depuis la vente fictive ; montants égaux ; PDF généré et relu. |
| VTE-MULTI-07 | Création d'une vente depuis une proforma | Implémenté ; API/MySQL et PDF ciblés réussis | Pro forma indépendante émise, lignes 2+1 converties en trois VIN ; prix et totaux préservés ; seconde conversion refusée. |
| VTE-MULTI-08 | Liaison et traçabilité vente–proforma | Implémenté ; API/MySQL ciblés réussis | Lien source pro forma → vente enregistré et relu ; conversion unique vérifiée. |
| VTE-MULTI-09 | Préservation des documents émis | Implémenté ; preuve ciblée | Pro forma indépendante émise archivée ; conversion sans réécriture de la source ; autres historiques non rejoués. |
| VTE-MULTI-10 | Modification avant facturation | Implémenté ; API/MySQL ciblés réussis | VIN réservé remplacé avant facture : ancienne réservation libérée, nouveau VIN réservé, vente à une ligne. |
| VTE-MULTI-11 | Distinction entre ligne commerciale et véhicule physique | Implémenté ; API/PDF ciblés réussis | Trois lignes VIN et regroupement commercial 2+1, snapshots 185 ; conditions distinctes non fusionnées par test dédié. |
| VTE-MULTI-12 | Affectation individuelle des VIN | Implémenté ; API ciblée réussie | Trois VIN distincts enregistrés à quantité 1 dans sale_items. |
| VTE-MULTI-13 | Disponibilité et réservation | Implémenté ; API/MySQL ciblés réussis | Trois VIN réservés ; deux créations simultanées pour un quatrième VIN : une seule acceptée, une refusée. |
| VTE-MULTI-14 | Quantités et disponibilité réelle | Implémenté ; API/MySQL ciblés réussis | Disponibilité contrôlée lors de la création et de l’ajustement ; quantité physique par VIN. |
| VTE-MULTI-15 | Annulations et libérations de stock | Implémenté ; API/MySQL ciblés réussis | Annulation d’une vente fictive libère le VIN ; remplacement avant facture libère aussi le VIN retiré. |
| VTE-MULTI-16 | Facture définitive principale unique | Implémenté ; API/PDF ciblés réussis | Une facture principale avec trois lignes physiques, seconde facture active rejetée, PDF agrégé relu. |
| VTE-MULTI-17 | Calcul des montants | Implémenté ; API/MySQL/PDF ciblés réussis | Pro forma quantité 2, remise de 0,03 et TVA 18 % : HT/remise/TVA/TTC identiques en vente et facture ; PDF relu avec montants au centime. |
| VTE-MULTI-18 | Encaissements et créance globale | Implémenté ; API/MySQL ciblés réussis | Deux règlements sur la facture principale : solde partiel puis nul ; vente et facture soldées, sans seconde créance. |
| VTE-MULTI-19 | Préservation du moteur comptable | Implémenté ; intégration comptable ciblée réussie | Facture, paiements, avoir sur un VIN et remboursement à TVA 18 %, ainsi que facture mixte VN/VO et service complémentaire : écritures équilibrées sur schémas fictifs du clone. |
| VTE-MULTI-20 | Liste des véhicules à livrer | Implémenté ; API/MySQL ciblés réussis | Trois VIN listés, planifiés et livrés ; lecture hors agence refusée ; états mis à jour. |
| VTE-MULTI-21 | Livraison sélective | Implémenté ; API/MySQL ciblés réussis | Trois fiches planifiées, signées individuellement en trois opérations ; sélection groupée frontend testée, sans parcours navigateur complet. |
| VTE-MULTI-22 | Préparation et checklist individuelles | Implémenté ; API/MySQL ciblés réussis | Checklist propre à chaque livraison ; signature prématurée refusée puis acceptée après validation de l’item de la fiche. |
| VTE-MULTI-23 | Statut global de livraison | Implémenté ; API/MySQL ciblés réussis | Vente prête après les première et deuxième signatures, livrée après la troisième ; compte par VIN vérifié. |
| VTE-MULTI-24 | Conditions financières de livraison | Implémenté ; API/MySQL ciblés réussis | Facture impayée refusée sans autorisation ; autorisation de solde globale créée et rejouée sans doublon ; facture complémentaire bloque la livraison jusqu’à paiement. |
| VTE-MULTI-25 | Services complémentaires de livraison | Implémenté ; API/MySQL ciblés réussis | Service fictif lié à une livraison, facture complémentaire distincte, PDF archivé et relu, paiement propre ; facture véhicule principale unique. |
| VTE-MULTI-26 | Documents de livraison | Implémenté ; API/PDF ciblés réussis | Trois PV archivés et relus ; chaque PV porte son VIN seulement ; rejeu sans PV ni signature en double. |
| VTE-MULTI-27 | Client 360° et historique automobile | Implémenté ; API/MySQL ciblés réussis | Client 360° relu par HTTP : les trois VIN présents individuellement et la vente affichée une fois. |
| VTE-MULTI-28 | Reporting commercial | Implémenté ; API/MySQL ciblés réussis | Endpoint reporting comparé à des agrégats SQL indépendants : transactions, VIN vendus/livrés et CA ; CSV contrôlé. |
| VTE-MULTI-29 | Documents commerciaux et exports | Implémenté ; PDF/CSV ciblés réussis | Commande, facture, pro forma et PV réels relus ; export CSV ventes généré et relu avec libellés français. |
| VTE-MULTI-30 | Données historiques | Implémenté ; MySQL qualifié | Fresh 185, montée 183→185 sur copie historique, comparaison, rejeu et interruption/reprise réussis. |
| VTE-MULTI-31 | Source de vérité unique | Implémenté ; API/MySQL ciblés réussis | Ligne sale_items par VIN vérifiée ; client 360° lit les trois VIN et restitue une vente. |
| VTE-MULTI-32 | RBAC et multi-agences | Implémenté ; API/MySQL ciblés réussis | OWN refuse la vente d’un autre commercial, AGENCY l’autorise ; six lectures inter-agences et affectation hors agence refusées ; opérations groupées réutilisent ces gardes. |
| VTE-MULTI-33 | Ergonomie et francisation | Implémenté ; tests UI automatisés réussis | Prospect, devis, wizard et livraison groupée testés sur Node 22 ; aucune recette visuelle manuelle. |

## 9. Matrice des 38 scénarios T-MULTI

Les scénarios ci-dessous indiquent la preuve réellement exécutée sur Node 22/MySQL 8.4 ou la réserve restante. Les tests conditionnels sont comptés uniquement dans leur exécution dédiée sans SKIP.

| Référence | Scénario | Qualification | Limite de preuve |
|---|---|---|---|
| T-MULTI-01 | Vente individuelle historique toujours fonctionnelle | Réussi, API MySQL 8.4 | Ancienne requête de création monovéhicule, une ligne et une réservation. |
| T-MULTI-02 | Vente de deux exemplaires d'un même modèle | Réussi, API MySQL 8.4 | Deux exemplaires de version 2 dans la vente HTTP à trois VIN. |
| T-MULTI-03 | Vente de plusieurs modèles avec quantités différentes | Réussi, API MySQL 8.4 | Deux VIN version 2 et un VIN version 4, une transaction. |
| T-MULTI-04 | Rejet des quantités nulles, négatives ou non entières | Réussi, API MySQL 8.4 | Quantités 0, −1 et 1,5 rejetées par HTTP 400 ; doublon de VIN également rejeté. |
| T-MULTI-05 | Conservation des lignes depuis la prospection | Réussi, API MySQL et UI ciblées | Besoins 2+1 persistés et relus ; conversion prospect sans client → vente 2+1 VIN ; wizard présélectionne deux VIN dans son test. |
| T-MULTI-06 | Génération d'une proforma depuis une vente multivéhicule | Réussi, API + PDF | Pro forma brouillon depuis vente de trois VIN, montants égaux et PDF relu. |
| T-MULTI-07 | Reprise d'une proforma multivéhicule dans une vente | Réussi, API MySQL 8.4 | Pro forma indépendante émise, quantité 2+1, convertie en trois VIN, totaux préservés. |
| T-MULTI-08 | Conservation des lignes non automobiles selon leur nature | Non applicable | Le schéma initial de pro forma ne porte pas de ligne non automobile. |
| T-MULTI-09 | Prévention des conversions et lignes dupliquées | Réussi, API MySQL 8.4 | Deuxième conversion de la pro forma émise refusée ; source unique. |
| T-MULTI-10 | Préservation d'une proforma historique déjà émise | Réussi, API/PDF ciblés | Pro forma source émise et archivée avant conversion ; PDF et totaux conservés. |
| T-MULTI-11 | Modification autorisée des quantités avant facturation | Réussi, API MySQL 8.4 | VIN remplacé avant facturation ; ancienne réservation libérée et nouveau VIN réservé. |
| T-MULTI-12 | Affectation individuelle de plusieurs VIN | Réussi, API MySQL 8.4 | Trois lignes de quantité 1 avec trois VIN distincts. |
| T-MULTI-13 | Rejet d'un VIN incompatible avec la ligne commerciale | Réussi, API MySQL 8.4 | Conversion d’une pro forma 2+1 avec sélection 1+2 de modèles différents rejetée. |
| T-MULTI-14 | Rejet d'une affectation inter-agences | Réussi, API MySQL 8.4 | Affectation inter-agences rejetée à la création ; lecture de livraison hors agence refusée. |
| T-MULTI-15 | Prévention transactionnelle des doubles réservations | Réussi, API MySQL 8.4 | Deux requêtes simultanées sur le même VIN fictif : réponses 201/409, une seule réservation confirmée. |
| T-MULTI-16 | Libération correcte d'une réservation admissible | Réussi, API MySQL 8.4 | Annulation d’une vente individuelle puis nouvelle réservation ; remplacement libère le VIN retiré. |
| T-MULTI-17 | Respect des règles de disponibilité existantes | Réussi, API MySQL 8.4 ciblée | VIN vendu/indisponible refusé ; VIN libéré redevient sélectionnable ; états de stock vérifiés. |
| T-MULTI-18 | Génération d'une facture principale unique | Réussi, API MySQL 8.4 | Facture unique, seconde facture active rejetée. |
| T-MULTI-19 | Exactitude des quantités, remises, HT, TVA et TTC | Réussi, API MySQL 8.4 ciblée | Pro forma quantité 2, remise 0,03 et TVA 18 % : HT/remise/TVA/TTC de la vente et de la facture identiques au centime. |
| T-MULTI-20 | Facture mixte VN/VO et ventilation comptable | Réussi, API/MySQL ciblés | Une facture mixte émise : snapshots NEW/USED, écriture sur comptes VN et VO distincts, équilibrée ; schéma fictif du clone. |
| T-MULTI-21 | Absence de double créance et de double chiffre d'affaires | Réussi, API/MySQL ciblés | Facture principale unique et seconde refusée ; écriture de facture unique et idempotente ; reporting CA égal aux ventes sans multiplication par VIN. |
| T-MULTI-22 | Encaissements partiels sur la facture globale | Réussi, API MySQL 8.4 | Deux règlements fictifs sur facture unique ; solde partiel puis nul, sans seconde créance. |
| T-MULTI-23 | Conservation des règles d'autorisation du solde | Réussi, API/MySQL ciblés | Facture impayée bloquée ; autorisation de solde globale créée par permission dédiée, reconnue par la garde et rejouée sans doublon. |
| T-MULTI-24 | Livraison d'un seul véhicule parmi plusieurs | Réussi, API MySQL 8.4 | Première des trois livraisons signée seule, puis autres VIN conservés à livrer. |
| T-MULTI-25 | Livraison groupée de plusieurs véhicules | Réussi, API MySQL et UI automatisée | Trois fiches créées et signées individuellement ; orchestration de sélection groupée testée en frontend et garde backend exercée. |
| T-MULTI-26 | Livraison complète en plusieurs opérations | Réussi, API MySQL 8.4 | Trois signatures successives et une vente livrée après la dernière. |
| T-MULTI-27 | Calcul correct du statut Partiellement livrée | Réussi, API MySQL 8.4 | État global reste prêt avec 1/3 puis 2/3 VIN livrés, avant passage à livré à 3/3. |
| T-MULTI-28 | Refus d'une seconde livraison du même véhicule | Réussi, API MySQL 8.4 | Planification du même VIN refusée ; rejeu de signature sans nouvelle archive/PV. |
| T-MULTI-29 | Checklist individuelle par véhicule | Réussi, API MySQL 8.4 | Checklist individuelle requise pour chaque fiche ; signature prématurée refusée. |
| T-MULTI-30 | Respect des conditions financières lors d'une livraison partielle | Réussi, API/MySQL ciblés | Solde de la facture principale et de la facture complémentaire contrôlé globalement ; préparation/livraison bloquée avant paiement ou autorisation. |
| T-MULTI-31 | Conservation des factures complémentaires de livraison | Réussi, API/MySQL et vrai PDF | Service de livraison facturé à part : une facture véhicule, une facture autre ; PDF complémentaire relu, paiement et écritures distincts. |
| T-MULTI-32 | Document de livraison limité aux véhicules réellement livrés | Réussi, API et vrais PDF | Trois PV relus avec pdftotext : chacun contient son propre VIN et aucun des deux autres. |
| T-MULTI-33 | Association individuelle des véhicules au client | Réussi, API MySQL 8.4 | Client 360° renvoie séparément trois VIN de la vente et une seule transaction commerciale. |
| T-MULTI-34 | Distinction reporting entre ventes et véhicules vendus | Réussi, API MySQL 8.4 et CSV | Agrégats HTTP transactions/VIN/CA égaux à une requête SQL indépendante ; CSV français généré et relu. |
| T-MULTI-35 | Préservation des données et documents historiques | Réussi, MySQL 8.4 | 12 tables comparées avant/après migration sur copie historique. |
| T-MULTI-36 | Compatibilité des migrations sur base vierge et base existante | Réussi, MySQL 8.4 | Base vierge, montée 183→185, rejeu et reprise après interruption validés. |
| T-MULTI-37 | Respect des permissions OWN et AGENCY | Réussi, API MySQL 8.4 ciblée | OWN/AGENCY exercés sur la vente ; autre agence refusée sur vente, VIN, pro forma, facture, livraison et client 360° ; création hors agence rejetée. |
| T-MULTI-38 | Non-régression ciblée des circuits comptables concernés | Réussi, API/MySQL ciblés | Facture et paiements, avoir/remboursement à TVA 18 %, mixte VN/VO et service complémentaire : écritures équilibrées et uniques sur schémas fictifs ; aucun doublon de créance/CA observé. |

**Bilan : 37 scénarios réussis, 1 non applicable (T-MULTI-08), 0 scénario bloqué ou non exécuté compté comme réussi.**

## 10. Contrôles exécutés et preuves

| Contrôle | Résultat exact |
|---|---|
| Reprise ciblée | `git diff --check` sans erreur ; modification interrompue de `SaleWizardModal` complète. |
| MySQL 8.4.11 | Installation fraîche à 185 ; copie historique 183→185 ; comparaison 12 tables ; rejeu ; reprise d'une interruption DDL/journal ; tous réussis. Tests dédiés `multi-vehicle-migration-mysql` et `multi-vehicle-migration-recovery-mysql` : 1/1 chacun, sans SKIP. |
| Node 22.23.5 backend | `npm run lint`, `npm run build` et `db:migrations:verify` réussis ; suite ciblée finance/fiscalité/regroupement/prospection : 38 réussis, 1 SKIP conditionnel volontaire dans cette suite ; le même test MySQL a été exécuté séparément avec son indicateur et a réussi. |
| Node 22.23.5 frontend | Lint, build Vite dans `/tmp` et 10 tests ciblés prospect/devis, vente et livraison réussis. |
| API/MySQL fictifs | Vente HTTP de trois VIN et parcours monovéhicule ; annulation, libération puis ajustement avant facture ; deux réservations simultanées d’un VIN donnent 201/409 et une réservation ; quantités 0, −1 et 1,5 rejetées ; prospect sans client converti en vente 2+1 ; pro forma indépendante convertie, deuxième conversion et mauvais modèle refusés ; facture unique, paiements, avoir partiel sur un VIN et remboursement idempotent ; facture mixte VN/VO ; client 360°, reporting, export CSV et scopes OWN/AGENCY ; planification et signature de trois livraisons ; autorisation de solde et facture complémentaire de livraison. Chacun des tests dédiés exécutés a réussi 1/1 sans SKIP après correction de ses fixtures. Test fiscal 1/1 : quantité 2, remise 0,03, TVA 18 %, avoir 1 000 HT + 180 TVA sur un VIN et remboursement 1 180 ; totaux et écritures égaux au centime. |
| Comptabilité ciblée | Sur le clone, la configuration copiée ne possédait aucun schéma actif applicable à décembre 2026 : premier essai correctement classé `REGULARIZE`. Des schémas et une liaison de trésorerie fictifs, datés et limités à la qualification, ont été ajoutés dans ce clone. Les tests dédiés 1/1 sans SKIP ont alors contrôlé facture, règlements, avoir et remboursement à TVA 18 %, facture mixte ventilée VN/VO, facture complémentaire et son règlement : équilibre, unicité et rejeu idempotent là où exercé. Cela qualifie le mécanisme, pas le paramétrage métier d’un autre environnement. |
| Vrais PDF et CSV | Commande, facture, pro forma indépendante, trois PV, avoir, remboursement et facture complémentaire produits depuis les objets MySQL puis relus avec `pdftotext` ; VIN, regroupement, TVA 18 %, totaux et isolation de chaque PV contrôlés. CSV de reporting ventes généré et relu avec libellés français. Archives écrites uniquement dans `/tmp/lca-multi-ged-20261210` ; signataire/cachet fictifs configurés uniquement dans la copie de qualification. |
| Restrictions | Pas de commit, push, déploiement, recette manuelle, arrêt/recréation/suppression Docker ni modification de données réelles. |

Les tests conditionnels non exécutés dans d'autres suites ne sont pas comptés comme qualifiés.
## 11. Non-régression financière et comptable

La création HTTP prouve une vente, trois réservations, une facture principale, une créance unique et un second document principal refusé. Les montants de vente, facture et pro forma correspondent à TVA 18 % et remise de trois centimes. Deux règlements donnent un solde partiel puis nul ; un avoir de 100 000 FCFA alloué à un seul VIN et un remboursement identique préservent le solde nul. Sur la facture à TVA 18 %, l'avoir de 1 000 HT + 180 TVA et son remboursement de 1 180 produisent aussi des écritures équilibrées, uniques au rejeu. Trois livraisons sont finalisées sans créance supplémentaire. La facture mixte VN/VO produit des snapshots et des comptes de produit séparés. Une facture complémentaire de service est distincte de la facture véhicule : son solde bloque la livraison jusqu'au règlement ; une autorisation de solde propre à une autre vente est idempotente. La non-régression des circuits touchés est validée sur les schémas fictifs du clone. Le paramétrage comptable d'un environnement cible doit être actif pour les dates de recette.
## 12. Réserves RES-MULTI et verdict technique

| Réserve | État | Preuve et limite |
|---|---|---|
| RES-MULTI-01 | Levée ; API/PDF/CSV et tests de regroupement réussis | Groupes 2+1, snapshots persistés, conditions distinctes non fusionnées ; PDF commerciaux et CSV concernés relus. |
| RES-MULTI-02 | Levée ; intégration ciblée réussie | Besoins prospect 2+1 persistés et relus ; client créé et lié dans la transaction de vente ; trois VIN réservés, conversion idempotente ; présélection wizard testée. |
| RES-MULTI-03 | Levée ; intégration ciblée réussie | Pro forma indépendante émise, quantités 2+1 et prix repris dans une vente de trois VIN, montants préservés et deuxième conversion refusée. Lignes non automobiles non applicables au schéma existant. |
| RES-MULTI-04 | Levée ; API ciblée réussie | Liste HTTP des trois VIN, cloisonnement agence, planification puis états successifs de livraison vérifiés. |
| RES-MULTI-05 | Levée ; API et frontend automatisé réussis | Trois fiches signées avec checklist, états et PV propres, rejeu sans doublon ; sélection et orchestration groupées testées en frontend. |
| RES-MULTI-06 | Levée ; intégration fiscale ciblée réussie | Pro forma quantité 2, remise 0,03 et TVA 18 % : vente/facture égales, PDF relu ; avoir 1 000 HT + 180 TVA sur un VIN, remboursement 1 180, quatre écritures équilibrées ; mixte VN/VO qualifié séparément. |

**ÉVOLUTION VENTE MULTIVÉHICULE LCA — QUALIFICATION TECHNIQUE VALIDÉE SUR ENVIRONNEMENT ISOLÉ — PRÊTE POUR RECETTE FONCTIONNELLE ET VISUELLE PAR WORK.** Les 33 exigences sont traitées ; 37 scénarios ont réussi et T-MULTI-08 est non applicable ; les six réserves sont levées. La recette doit disposer des schémas comptables actifs requis pour ses dates, comme tout parcours comptable de l'ERP. Les 88 exigences antérieures et leurs preuves restent inchangées. Aucun commit, push, déploiement ou essai manuel n'a été effectué.
