# Réserves de qualification globale

| Réserve | Preuve réunie | Qualification restante |
| --- | --- | --- |
| Pro forma sur véhicule sans version | Brouillon unique, émission, paiement, checklist et remise confirmés sur un véhicule sans version. [Journal](preuves/http-vente-remise.log) | Parcours HTTP/MySQL terminé. Rejeu final de non-régression à effectuer |
| Remises et facture | Rapprochement devis, réel facturable et PDF en SAV et Magasin. Déduction du diagnostic distincte | Contrôle des écritures et régularisations supplémentaires |
| Données historiques | Migration 143 fraîche et historique. Empreintes SQL conservées. Collision volontaire bloquée et reprise injectée réussie sur une copie 142 | Contrôles de permissions fonctionnelles complémentaires |
| Temps réel | CHR-19 réussi via WSS authentifié. Propagation en A2, cloisonnement B1, changement d’agence, reconnexion et révocation dans les deux sessions vérifiés | Parcours métier WSS supplémentaires du correctif Global 04 |
| Matrices de recette antérieures | Sources et traces historiques référencées | Réconciliation et validation des scénarios qui restent ouverts |
| Suites de qualification | Suites frontend et backend standard complètes réussies. Les 110 activations disposent de traces dédiées réussies | Rejeu ciblé des intégrations éventuellement affectées par une autre correction |

Les preuves ciblées figurent dans la [matrice de tests](28-matrice-tests-global-04.md). Le périmètre historique et son décompte figurent dans le [rapport de reprise](30-rapport-levee-reserves-sav-magasin-03.md).

La collision de catégorie a laissé la version 142 et les identifiants en place. Une interruption injectée après le DML de l’étape 2 a annulé cette étape, tandis que l’étape 1 est restée appliquée. Le runner a repris à l’étape 2, atteint le niveau 143 avec ses cinq étapes appliquées et réussi le rejeu. [Trace MySQL de collision et reprise](preuves/migration143-injection.log)

Dans le parcours CHR-19, l’administrateur a désactivé le rôle de recette depuis l’interface. A2 a perdu l’accès au SAV tout en gardant son rôle d’accueil. La session B1 a été fermée après la perte de son dernier rôle. Les deux sessions ont reçu l’événement WSS et appliqué l’effet sans rechargement manuel. [Journal Chromium](preuves/chromium-chr19-cloture/execution.log) · [Tests de rafraîchissement](preuves/frontend-bootstrap-rbac-cloture.tap)
