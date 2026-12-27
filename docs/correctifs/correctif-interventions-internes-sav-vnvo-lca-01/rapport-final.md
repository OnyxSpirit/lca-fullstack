# CORRECTIF-INTERVENTIONS-INTERNES-SAV-VNVO-LCA-01 — rapport final consolidé

Date : 27 décembre 2026. Qualification finale effectuée sur plusieurs séquences automatisées ; le chronomètre de mission et la consommation exacte de tokens ne sont pas exposés par l'environnement.

## Verdict

**CORRECTIF-INTERVENTIONS-INTERNES-SAV-VNVO-LCA-01 — 16/16 RÉFÉRENCES VALIDÉES TECHNIQUEMENT — PRÊT POUR RECETTE FONCTIONNELLE CIBLÉE.**

Ce verdict concerne les preuves automatisées ci-dessous. Aucune recette visuelle ou fonctionnelle manuelle n'a été effectuée. Aucun commit, push ou déploiement.

## État des 16 références

| Référence | Statut | Preuve principale |
| --- | --- | --- |
| SAV-INT-01 | Validée | Catégories « Véhicule interne » et « Véhicule extérieur » conservées. |
| SAV-INT-02 | Validée | Sélecteur de propriétaire client/LCA et parcours frontend typé et construit. |
| SAV-INT-03 | Validée | A/B : diagnostics et OR LCA sans client ; C/D : client commercial obligatoire, contrainte SQL persistée. |
| SAV-INT-04 | Validée | Bouton VN/VO, préremplissage propriétaire, véhicule et kilométrage ; recherche et contrôle d'éligibilité/agence. |
| SAV-INT-05 | Validée | A/B : gratuité, zéro HT/TVA/TTC, autorisation D02, rapport officiel, aucune facture de diagnostic. |
| SAV-INT-06 | Validée | B : batterie 85 000 FCFA HT et main-d'œuvre 15 000 FCFA HT, total 100 000 FCFA HT ; TVA commerciale refusée au backend. |
| SAV-INT-07 | Validée | B : validation D05 ; contrôle distinct : refus D05, traçabilité et restitution sans OR. |
| SAV-INT-08 | Validée | B : création automatique unique de l'OR, deux acceptations simultanées renvoient le même OR. |
| SAV-INT-09 | Validée | B : travaux, pièces, contrôle qualité, clôture et restitution sans facture commerciale. |
| SAV-INT-10 | Validée | B : bon PDF réel de 5 433 octets, relu avec `pdftotext`, chiffrage 100 000 FCFA, coût réel 60 000 FCFA, signature/cachet et archive GED. |
| SAV-INT-11 | Validée | Vente ultérieure confirmée : diagnostic, OR, coût, consommation, lien 360 et empreinte SHA-256 du bon inchangés. |
| SAV-INT-12 | Validée | A/B/refus : aucun ajout de facture, paiement ou écriture ; coût réel CUMP 60 000 FCFA distinct du prix de vente. |
| SAV-INT-13 | Validée | État 360 « En atelier », vente et planification de livraison refusées pendant immobilisation ; disponibilité après restitution physique seulement, réservation fictive conservée. |
| VNVO-01 | Validée auparavant | Bandeau de commande et traçabilité corrigés lors de la première intervention, non retouchés. |
| VNVO-02 | Validée | « Envoyer à l'atelier » et préremplissage SAV ; le clic seul ne crée aucun diagnostic. |
| VNVO-03 | Validée | Affichage déjà corrigé ; test PATCH HTTP/MySQL : aucun événement pour prix identique, événements pour changements réels, un seul événement pour deux PATCH concurrents identiques, événements antérieurs conservés. |

## Huit contrôles de qualification

| Contrôle | Résultat |
| --- | --- |
| QUAL-INT-01 — Migration 209 | **Réussi.** Installation fraîche et montée 208→209 déjà réussies. Rejeu du runner : niveau 209, zéro avertissement, aucune nouvelle application. Client historique `HIST209`, diagnostic et OR historiques toujours présents avec `intervention_owner=CUSTOMER` et client 1. Journal 209 : trois étapes DDL `APPLIED`, checksum de migration `14e7fe5d…d23ccc`, date d'application initiale conservée. |
| QUAL-INT-02 — A/B | **Réussi.** Rejeu sur sources finales : A sans OR/facture ; B avec circuit SAV–Magasin, OR, contrôle qualité, restitution, PDF 5 433 octets, coût réel 60 000 FCFA. Le snapshot de valorisation est constaté après génération automatique du bon, avant tout appel explicite au rapport de valorisation dans le test. Aucune pièce inutilisée n'exigeait un retour physique dans ce jeu ; le mécanisme partagé de retour a été exercé par la suite commerciale ciblée. |
| QUAL-INT-03 — C/D | **Réussi.** C : véhicule client de concession vendu, devis taxable, OR, facture, encaissement et restitution. D : véhicule extérieur, parcours espèces et virement jusqu'à facture, encaissement et restitution. Suite commerciale payante : TVA, accord, refus, révision, facture et contrôles d'accès réussis. |
| QUAL-INT-04 — Refus D05 | **Réussi.** Acteur sans permission de décision refusé (403) ; restitution avant refus rejetée (409). Refus tracé, état `CLOSED`, aucun OR, véhicule encore « En atelier » jusqu'à confirmation physique de restitution ; aucun flux financier ajouté. |
| QUAL-INT-05 — Historique après vente | **Réussi.** Vente automobile confirmée après restitution, véhicule `sold`. Diagnostic toujours LCA sans client, OR et chiffrage inchangés, coût de 60 000 FCFA et nombre de mouvements inchangés, document GED et SHA-256 du PDF inchangés. |
| QUAL-INT-06 — Disponibilité, concurrence, RBAC | **Réussi.** Diagnostics internes et commerciaux concurrents refusés, OR unique sous deux décisions simultanées, vente et livraison refusées pendant immobilisation, réservation confirmée préservée, restitution obligatoire. Lecture étrangère AGENCY et lecture OWN d'un autre auteur refusées. Quantité physique et valorisation concordantes ; aucun double paiement, facture ou écriture. |
| QUAL-INT-07 — VNVO-03 | **Réussi.** Test `vehicle-price-history-mysql.integration.test.ts` en HTTP/MySQL, y compris deux PATCH simultanés identiques ; 1/1 réussi sans cas ignoré. |
| QUAL-INT-08 — Contrôles finaux | **Réussi.** Node.js 22.24.0 : `npm run lint` et `npm run build` backend ; `npm run lint` et `npm run build` frontend (Vite : 2 588 modules, build réussi). Lint backend relancé après les dernières assertions de test. `git diff --check` réussi. |

## Périmètre, fichiers et réserves

Laboratoire vérifié avant exécution : démon Docker Rootless `53cd447e-a901-4cd9-9172-be957e10831e`, stockage `/srv/lca-codex-lab/.local/share/docker`, MySQL 8.4 fictif. Les tests ont réutilisé les bases `lca_01b_fresh` et `lca_01b_upgrade`. Aucun conteneur existant n'a été arrêté, redémarré ou supprimé. Le Docker principal et la production n'ont pas été touchés.

Cette reprise a changé uniquement des suites de qualification : `backend-node/test/internal-lca-workshop-mysql.integration.test.ts`, `backend-node/test/internal-lca-history-after-sale-mysql.integration.test.ts` (nouveau), `backend-node/test/vehicle-price-history-mysql.integration.test.ts`, `backend-node/test/sav-internal-stock-return-mysql.integration.test.ts` et `backend-node/test/finalisation-diagnostic-quote-mysql.integration.test.ts`. Les deux dernières suites ont été autorisées explicitement pour le nom de la base fictive existante ; le fixture de diagnostic commercial a reçu `notifications.view`, nécessaire à son assertion de notification. Aucune correction applicative ou migration supplémentaire n'a été nécessaire.

Les permissions de production ne sont pas modifiées. Les acteurs fictifs utilisent uniquement les scopes `OWN` et `AGENCY`. Les qualifications GOAL-01 à GOAL-04B et SYSCOHADA n'ont pas été rouvertes.
