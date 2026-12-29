# STAB-LCA-03 — Rapport technique final

Date : 29 décembre 2026. Périmètre : SAV, Magasin, interfaces et notifications. Vérifications effectuées dans le laboratoire Docker Rootless, avec Node.js 22 et MySQL 8.4. Aucune recette manuelle au navigateur, intervention en production, suppression de ressource Docker, validation Git ou déploiement.

## Interventions

| Référence | Cause constatée | Correction et statut |
| --- | --- | --- |
| ANO-UI-01 | Le journal exposait certains codes d'événements bruts. | Libellés métier français dans l'affichage, les filtres et le CSV, sans changer les codes stockés. Corrigé. |
| ANO-UI-02 | Plusieurs vues et documents affichaient la précision technique des nombres. | Formatage français commun des quantités, montants, durées et pourcentages ; champ TVA limité à deux décimales ; colonnes de la modale Magasin espacées. Corrigé sur les surfaces concernées. |
| ANO-CPT-01 | Une expression React affichait le booléen numérique après « Actif ». | Statut limité à « Actif » ou « Inactif » et moyens de paiement traduits. Corrigé. |
| ANO-SAV-01 | La fin des travaux ne rapprochait pas tous les besoins, livraisons, consommations, retours et annulations. | Tableau de rapprochement et actions métier existantes complétés par une annulation justifiée et tracée ; garde serveur avant contrôle qualité ; réservations et mouvements physiques conservés. Corrigé. |
| ANO-SAV-02 | La sélection locale d'une équipe pouvait être confondue avec son enregistrement. | Comparaison avec l'équipe persistée et vérification serveur au diagnostic et à l'OR. Corrigé. |
| ANO-SAV-03 | Les étapes de chiffrage ne rendaient pas assez explicites les lignes manquantes. | Boutons et messages de précondition, contrôle des lignes et de la révision côté serveur ; devis sans pièce conservé. Corrigé. |
| ANO-SAV-04 | Les consignes de préparation étaient réutilisées comme notes d'étapes et la durée réelle peu lisible. | Consignes sauvegardées et affichées en lecture seule, champ « Durée réelle (h) » rapproché de la validation de tâche. Corrigé. |
| ANO-SAV-05 | La durée réelle supérieure à la durée acceptée était refusée. | Durée opérationnelle conservée intégralement et durée facturable plafonnée à l'autorisation existante. Corrigé. |
| ANO-SAV-06 | La checklist qualité n'était plus présentée de façon opérationnelle. | Cases à cocher, garde des contrôles obligatoires et conservation dans l'historique ; absence de configuration non assimilée à une validation. Corrigé. |
| ANO-SAV-07 | La fiche OR officielle n'était plus accessible après le contrôle qualité. | Modèle PDF LCA existant enrichi et archivé dans la GED ; actions « Consulter » et « Télécharger » ; clé documentaire idempotente. Corrigé. |
| ANO-NOTIF-01 | L'armement du contexte Web Audio était installé après une attente de connexion Socket.IO : le geste utilisateur pouvait être perdu. | Armement dès le geste de connexion ou 2FA et avant la connexion temps réel ; lecture uniquement à `notifications:created`, déduplication par identifiant ; le chargement initial et la reconnexion ne jouent aucun son. Corrigé techniquement. |

Le signal initial est une tonalité Web Audio sinusoïdale de 660 Hz durant 800 ms. Le projet ne contient pas de fichier audio de notification à charger : sa ressource est le contexte et l'oscillateur Web Audio existants. Aucune préférence sonore utilisateur explicite n'a été trouvée dans les notifications ; la politique de lecture automatique du navigateur reste prioritaire. Un blocage de `resume()` est absorbé et un nouveau geste peut réarmer le contexte.

## Fichiers et données

Les principaux fichiers modifiés sont `backend-node/src/modules/workshop/workshop.routes.ts`, `backend-node/src/modules/workshop/sav-operations.routes.ts`, `backend-node/src/modules/parts/internal-logistics.routes.ts`, `backend-node/src/modules/parts/internal-request-status.ts`, `backend-node/src/modules/documents/commercial-document.ts`, `backend-node/src/shared/business-labels.ts`, `frontend/src/modules/service/DiagnosticsPanel.tsx`, `frontend/src/modules/service/RepairOrderDetailPage.tsx`, `frontend/src/modules/parts/SavPricingRequestsPanel.tsx`, `frontend/src/modules/treasury/TreasuryFlowMappingsTable.tsx`, `frontend/src/lib/utils.ts`, `frontend/src/lib/userFacingLabels.ts`, `frontend/src/components/AppBootstrap.tsx` et `frontend/src/modules/auth/LoginPage.tsx`. Les types, hooks, pages de stock et tests ciblés associés ont aussi été adaptés.

Migration additive unique `212_sav_part_need_cancellation.sql` : quantité annulée et journal justifié, contraintes de quantité positive, clé d'idempotence et relations vers la ligne de besoin et l'utilisateur. Le runner, les migrations 210 et 211 et les journaux n'ont pas été modifiés. Installation fraîche, mise à niveau depuis 211 et rejeu vérifiés sur les bases fictives `lca_stab03` et `lca_stab03_upgrade`, toutes deux au numéro 212. Le parcours HTTP/MySQL vérifie aussi le rejet de la contrainte et l'idempotence.

## Autorisations

Permissions existantes réutilisées : `service.diagnostic.prepare`, `service.diagnostic.decide`, `service.order.assign_technician`, `service.order.advance`, `service.order.ready`, `service.order.quality_control`, `service.order.view`, `service.documents.view`, `parts.sav_pricing.view`, `parts.sav_pricing.price`, `parts.reservation.consume`, `parts.reservation.release`, `service.parts.receive` et `service.parts.return`. Elles couvrent respectivement la préparation et la décision de diagnostic, l'équipe et le déroulement OR, le contrôle qualité et les documents, le chiffrage Magasin, ainsi que la consommation et le retour des pièces. L'annulation justifiée des besoins utilise `service.order.quality_control` dans l'étape de rapprochement. Aucune nouvelle permission ni scope n'a été créé ; les contrôles dynamiques et le cloisonnement par agence restent appliqués côté serveur.

## Vérifications automatisées

- Node.js 22 : lint TypeScript frontend, build Vite, build TypeScript backend et `git diff --check` réussis.
- MySQL 8.4 : deux parcours SAV complets réussis, dont consommation et retour partiels, annulation justifiée, contrôle des réservations, autorisations, durée réelle supérieure au prévu sans surfacturation et PDF GED réel.
- PDF : document court sur une page et document long paginé sans perte de dernière ligne ; extraction du contenu, signatures et cachets dans les parcours réels.
- Diagnostic et chiffrage : suite HTTP/MySQL SAV exécutée, y compris rejet de lancement sans équipe enregistrée ; tests de francisation documentaire et CSV exécutés.
- Notifications : huit tests frontend ciblés réussis ; intégrations Socket.IO avec RBAC et WSS/TLS exécutées sur Node 22 et MySQL 8.4.

## Réserves de recette

L'audibilité réelle et le déblocage audio selon le navigateur, le périphérique et le volume seront vérifiés par le responsable du projet, conformément à la demande. La présentation visuelle des vues et des PDF reste également soumise à la recette utilisateur. La réserve distincte ANO-PR-01 sur la valorisation des 25 huiles et 100 filtres demeure ouverte faute d'export historique anonymisé ; elle ne modifie pas les résultats techniques de STAB-LCA-03.

**STABILISATION TECHNIQUEMENT CONFORME — EN ATTENTE DE RECETTE UTILISATEUR CONSOLIDÉE.**
