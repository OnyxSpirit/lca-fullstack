# Résultats des suites

| Exécution Node.js 22 | Réussis | Échecs | Ignorés |
| --- | ---: | ---: | ---: |
| Frontend standard après les corrections RBAC, Magasin, affectation et synchronisation d’essai | 1 113 | 0 | 0 |
| Backend standard avant la correction de la vente directe | 2 308 | 0 | 110 |
| Backend standard après les corrections OR01, PDF véhicule et affectation commerciale | 2 310 | 0 | 110 |
| Backend standard après correction de l’horloge des essais | 2 310 | 0 | 110 |

Les deux contrôles TypeScript et le build frontend sont passés. Les 110 intégrations ignorées par la suite standard disposent chacune d’une réussite TAP dans un passage conditionnel dédié. Le rejeu standard sur les sources courantes est en cours. [Rapprochement des 110 intégrations](preuves/integrations-node22-final-1796100416/rapprochement-provisoire.tsv) La qualification globale reste ouverte.

Le rejeu frontend standard a terminé avec un code de sortie 0 après la correction de l’affectation des commerciaux et de la synchronisation d’essai. Le lint et le build ont réussi. [Suite frontend standard](preuves/frontend-suite-essais-final.tap) · [Lint](preuves/frontend-lint-essais-final.log) · [Build](preuves/frontend-build-essais-final.log)

Le runner standard backend a terminé avec un code de sortie 0 après les corrections OR01, de pagination de la fiche véhicule et de liste des commerciaux affectables. Le lint et la compilation TypeScript backend ont aussi réussi. [Suite backend standard](preuves/backend-suite-affectation.tap) · [Lint backend](preuves/backend-lint-affectation.log) · [Compilation backend](preuves/backend-build-affectation.log)

Le passage courant a constaté une ambiguïté entre l’action de vente directe et la conversion d’un devis. Le libellé de vente directe a été distingué et le contrat de test du bouton historique a été préservé. Les traces des passages interrompus restent dans les preuves à titre de diagnostic. Leur absence de récapitulatif TAP interdit de les comptabiliser comme des suites réussies. [Scénarios CRM ciblés](preuves/crm-vente-directe-contrat.tap) · [Retour Showroom ciblé](preuves/backend-retour-cible-courant.tap)

Le rejeu complet sous Node.js 22 a terminé avec le code 0 après correction de l’assertion d’horloge. Les 110 scénarios ignorés relèvent du passage conditionnel dédié. [Suite backend](preuves/backend-suite-node22-horloge.tap)

Le rejeu standard frontend sous Node.js 22.23.5 a terminé avec 1 113 réussites, zéro échec et zéro test ignoré. [TAP](preuves/frontend-standard-reprise-finale-sockets.tap) · [Code de sortie](preuves/frontend-standard-reprise-finale-sockets.code)

Les deux contrôles TypeScript sur les sources courantes ont terminé avec le code 0. [Frontend](preuves/frontend-lint-reprise-verifiee.log) · [Code frontend](preuves/frontend-lint-reprise-verifiee.code) · [Backend](preuves/backend-node-lint-reprise-courante.log) · [Code backend](preuves/backend-node-lint-reprise-courante.code)

Le rapprochement par intitulé exact et multiplicité confirme que les 110 tests ignorés du dernier passage standard backend terminé avec succès correspondent à l’inventaire des 110 intégrations qui disposent de TAP dédiés réussis. Ce contrôle sera à refaire sur le bilan final du nouveau passage après isolation PDF. [Inventaire](preuves/inventaire-conditionnel-rejeu.json) · [Passage standard vérifié](preuves/backend-suite-node22-horloge.tap)

Le build Vite frontend sur les sources courantes a terminé avec le code 0 sous Node.js 22. Son point d’entrée a été vérifié dans le répertoire temporaire de sortie. [Journal](preuves/frontend-build-reprise-verifiee.log) · [Code de sortie](preuves/frontend-build-reprise-verifiee.code)

Le nouveau passage standard backend sous Node.js 22.23.5 a terminé avec le code 0, 2 310 réussites, zéro échec et 110 tests conditionnels ignorés. Leur intitulé et leur multiplicité correspondent exactement aux 110 cas ayant réussi en exécution dédiée. [TAP backend](preuves/backend-standard-apres-isolation-pdf.tap) · [Code de sortie](preuves/backend-standard-apres-isolation-pdf.code)
