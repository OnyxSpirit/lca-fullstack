# STAB-LCA-04 — Rapport technique consolidé

Date : 29 décembre 2026. Qualification sur le laboratoire Docker Rootless autonome, avec Node.js 22 et MySQL 8.4, base fictive `lca_stab04`. Aucune recette manuelle au navigateur, intervention sur la base utilisateur, modification du Docker principal, suppression de ressource, migration, validation Git ou mise en production.

## Interventions

| Référence | Cause et correction | Statut |
| --- | --- | --- |
| ANO-PR-04 | Le PDF d'un mouvement non encore archivé résolvait les marques avec l'auteur historique du mouvement, qui peut ne pas être habilité à signer au moment de la consultation. La lecture de l'archive reste prioritaire ; une nouvelle émission résout la signature et le cachet avec l'utilisateur courant et son agence active. Un refus RBAC conserve un message français. | Corrigé et qualifié. |
| EVO-PR-06 | La fiche n'offrait que le PDF d'un mouvement. Deux actions, « Imprimer » et « Télécharger le PDF », produisent l'historique complet correspondant aux filtres, sans la pagination de l'écran. Le générateur LCA commun fournit en-tête, tableau, pagination, mentions et marques selon la politique documentaire. Les réservations sont désignées comme telles dans la colonne quantité. | Réalisé et qualifié. |
| ANO-PR-01 | Sans politique de valorisation et sans ouverture documentée, les stocks historiques étaient physiquement présents mais sans coût valorisable. De plus, l'indicateur « Entrées » additionnait les réservations aux mouvements physiques. Le panneau de valorisation oriente vers la politique et la régularisation documentée existantes ; le calcul d'inventaire exclut réservations et libérations des entrées et de la valeur des mouvements. Les retours SAV sont rattachés à la sortie source pour retrouver leur coût. Aucun prix de vente ne devient un coût d'acquisition. | Corrigé et qualifié sur données fictives. |
| ANO-UI-03 | Les tableaux multipièces dépassaient les anciennes modales. Les cinq modales concernées ont une largeur adaptée ; sous 900 px, les lignes deviennent des fiches avec libellés, champs et actions accessibles sans défilement horizontal. Les quantités disponibles et la TVA reprennent les formats français communs. | Corrigé techniquement ; contrôle visuel utilisateur attendu. |
| EVO-DOC-02 | Plusieurs devis plaçaient les prestations en texte continu et n'utilisaient pas l'encadré financier des factures. Les devis Magasin, de diagnostic et de réparation SAV emploient maintenant le tableau et le récapitulatif à droite du générateur officiel ; les montants, remises, signatures, cachets et archives GED sont préservés. Les factures pro forma VN/VO conservent leur rendu et leur circuit existants. La pagination des documents courts et longs a été ajustée. | Réalisé et qualifié. |
| EVO-DEV-01 | Les devis Magasin et SAV émis n'avaient pas de borne d'acceptation. La durée commune est de 30 jours calendaires à partir de l'émission, avec dernier jour inclus dans le fuseau métier de l'agence. Le backend bloque l'acceptation expirée avant toute commande ou création d'OR ; les listes et détails montrent « Expiré », les actions d'acceptation sont désactivées et les PDF neufs affichent émission, durée et date limite. Les révisions SAV existantes et la nouvelle copie en brouillon d'un devis Magasin expiré renouvellent la durée seulement à leur émission. Les archives antérieures restent inchangées. | Réalisé et qualifié. |

## Valorisation reproduite dans le laboratoire

| Étape | Filtres | Huiles | Total physique | Valeur connue | Entrées physiques |
| --- | ---: | ---: | ---: | ---: | ---: |
| Avant politique et ouverture documentée | 100 | 25 | 125 | 0 FCFA ; deux articles à coût inconnu | 125 |
| Après politique FIFO et régularisation des ouvertures justifiées | 100 | 25 | 125 | 2 000 000 FCFA | 125 |
| Après réservation 2, livraison atelier 2 et ajustement −2 | 96 | 25 | 121 | **1 940 000 FCFA** | **125** |
| Après retour SAV de 1 lié à la livraison source | 97 | 25 | 122 | 1 955 000 FCFA | Le retour est distinct de l'ouverture. |

Le filtre demeure valorisé à 15 000 FCFA par unité, soit 1 440 000 FCFA pour 96 unités ; les 25 huiles à 20 000 FCFA valent 500 000 FCFA. Le prix proposé au SAV, 20 000 FCFA pour un filtre, reste commercial et ne crée pas de chiffre d'affaires avant l'événement métier requis. La recette utilisateur initiale ne fournit pas de justificatifs historiques de coût : aucune écriture corrective n'a été appliquée à ses données. La régularisation proposée exige une référence documentaire et la permission existante.

## Validité des devis

La constante `QUOTE_VALIDITY_DAYS` vaut 30. Pour une émission le 29/12/2026, le devis est valable jusqu'au 28/01/2027 inclus et expiré à partir du 29/01/2027 dans le fuseau métier. Un brouillon n'a pas de date d'expiration. Le refus serveur renvoie : « Ce devis a expiré. Une nouvelle révision doit être émise avant son acceptation. » Les devis déjà acceptés restent consultables et leur acceptation répétée demeure idempotente. Les PDF archivés continuent à être servis sans recalcul ni réécriture.

## Fichiers, autorisations et migrations

Backend : `backend-node/src/modules/documents/business-document.service.ts`, `official-document.routes.ts`, `official-record-document.ts`, `backend-node/src/modules/parts/internal-logistics.routes.ts`, `part-sales.routes.ts`, `part.routes.ts`, `backend-node/src/modules/workshop/workshop.routes.ts`, `backend-node/src/shared/business-labels.ts` et `quote-validity.ts`.

Frontend : `frontend/src/index.css`, `frontend/src/modules/parts/DirectPurchasesPanel.tsx`, `PartQuotationsPanel.tsx`, `PartSalesPanel.tsx`, `PartsInventoryPanel.tsx`, `PartValuationPanel.tsx`, `SavPricingRequestsPanel.tsx`, `SparePartDetailPage.tsx`, `SparePartsPage.tsx`, `frontend/src/modules/service/DiagnosticsPanel.tsx` et `frontend/src/services/businessPdf.ts`.

Tests : `backend-node/test/stab-lca-04-valuation-mysql.integration.test.ts`, `evo-dev-01-quote-validity.test.ts`, `evo-pr-01-quotation-mysql.integration.test.ts`, `evolution-lca-sav-02-mysql.integration.test.ts`, `sav-internal-stock-return-mysql.integration.test.ts`, `sav-magasin-03-grouped-quote.integration.test.ts` et `frontend/test/stab-lca-04-parts-responsive.test.ts`.

Aucune permission ni migration ajoutée. Les scopes `OWN` et `AGENCY`, les politiques de marques et le cloisonnement par agence sont réutilisés. Les migrations 210, 211 et 212, le runner et les journaux restent intacts.

## Vérifications techniques

- Node.js 22 : compilation backend, build frontend Vite et vérification TypeScript frontend réussis ; trois vérifications statiques des modales, dont les règles de largeur à 360, 390, 768, 1 280 et 1 920 px, et test unitaire des limites calendaires réussis ; `git diff --check` réussi.
- MySQL 8.4 fictif : parcours de valorisation 100 filtres / 25 huiles, propagation des sorties, ajustements et retours, séparation du prix commercial et exclusion des réservations réussis. Refus inter-agences et refus de signature insuffisante, émission autorisée et lecture d'archive déjà signée vérifiés.
- Devis Magasin : émission, contenu PDF, refus d'acceptation expirée sans commande, révision en nouveau brouillon, nouvelle émission, acceptation le dernier jour et conservation de l'archive initiale vérifiés.
- Devis SAV individuel, global et de diagnostic : refus expiré sans OR ou décision tarifaire, acceptation le dernier jour, réémission, conservation des archives, signatures, cachets et factures associées vérifiés.
- PDF réels relus par extraction de texte et rendu A4 : devis Magasin, SAV global et SAV individuel courts sur une page ; historique filtré de 61 mouvements sur quatre pages sans perte de ligne ; historique signé paginé avec plusieurs mouvements sur la page de validation.

## Réserves de recette

La présentation finale des cinq modales aux largeurs 360–390, 768, 1 280 et 1 920 px, ainsi que l'impression et l'apparence des PDF, seront validées par le responsable du projet. Les coûts d'acquisition historiques de la base utilisateur doivent être confirmés par justificatifs avant toute régularisation ; le laboratoire n'a utilisé que des données fictives.

**STABILISATION TECHNIQUEMENT CONFORME — EN ATTENTE DE RECETTE UTILISATEUR CONSOLIDÉE.**
