# Plan final de complétion Comptabilité & Trésorerie LCA

Ce plan prépare **une mission consolidée de correction, développement et qualification** après décision du responsable. Il distingue le minimum pour un cycle comptable cohérent des fonctions optionnelles. Aucun changement de code métier n'a été réalisé pendant l'audit. Les références renvoient au `registre-anomalies-et-lacunes.md`.

## Périmètre minimal avant exploitation comptable complète

1. Garantir la cohérence et le cloisonnement du grand livre, de la balance et de leurs exports (`AUD-CPT-01`).
2. Garantir que la clôture périodique contrôle le bon périmètre et reste valide jusqu'à l'acte de fermeture (`AUD-CLO-01`).
3. Arrêter les règles professionnelles de comptes, schémas, exercices, clôture annuelle, résultat et report à nouveau (`AUD-CLO-02` et paramétrages CPT/TRS/RH).
4. Finaliser le cycle annuel et les états effectivement requis par LCA (`AUD-CLO-02`, `AUD-ETA-01`).
5. Qualifier un exercice fictif complet, multi-agences, avec zéro scénario conditionnel applicable ignoré (`AUD-TST-01`).

Un adaptateur Sage ou un moteur de change ne font **pas** partie du minimum sans besoin et spécification validés. La liaison individuelle d'une immobilisation à l'affectation RH dépend du niveau de suivi patrimonial choisi.

| Lot | Objectif et références | Travaux et dépendances | Priorité / complexité relative | Critères d'acceptation et qualification | Arbitrage préalable |
|---|---|---|---|---|---|
| **A1 — Corrections techniques indispensables** | Solde du grand livre correctement borné, `AUD-CPT-01` | Corriger formule de cumul et exports ; définir solde initial et filtres ; dépend de la sémantique comptable des vues | P1 / moyenne | Deux agences sur un compte, plusieurs dates, devises et journaux ; concordance API, balance, CSV/XLSX/PDF ; aucun montant inter-agences divulgué | Sémantique du filtre journal et du solde d'ouverture |
| **A2 — Corrections techniques indispensables** | Clôture périodique sûre, `AUD-CLO-01` | Aligner modèle de période et périmètre des contrôles ; verrouiller ou versionner le résultat ; vérifier à la fermeture ; dépend A1 pour la réconciliation | P1 / élevée | Deux agences, périodes N et N+1, anomalies dans et hors période, événement tardif, concurrence ; fermeture refusée ou autorisée selon règles écrites | Clôture globale ou par agence, familles bloquantes |
| **B1 — Intégrations manquantes** | Patrimoine RH et immobilisation, `AUD-IMM-01` | Si suivi individuel requis, relier unité d'actif, article, mouvement d'acquisition et historique d'affectation sans réécrire les données ; dépend E3 | P2 / élevée si retenu | Deux unités et deux employés, retour partiel, concordance quantitative et comptable | Niveau unitaire/lot, biens concernés |
| **C1 — Compléments fonctionnels** | Clôture annuelle et report à nouveau, `AUD-CLO-02` | Après arbitrage, créer écritures d'affectation et d'ouverture, contrôles, numérotation, reprise et traçabilité ; migration additive si nécessaire ; dépend A2, D1 et E1 | P1 / élevée | Exercice N/N+1 fictif complet, débits = crédits, soldes d'ouverture, résultat affecté, idempotence et réouverture contrôlée | Règles du comptable LCA, comptes et journaux |
| **C2 — Compléments fonctionnels** | États financiers requis, `AUD-ETA-01` | Définir mappings bilan/résultat/flux/annexes nécessaires, générer PDF/CSV/XLSX et contrôle avec balance ; dépend C1 et D1 | P1 / élevée | États de l'exercice fictif réconciliés à la balance et validés professionnellement ; fichiers réels relus | Périmètre SYSCOHADA applicable et modèles |
| **C3 — Complément conditionnel** | Échange externe, `AUD-ETA-01` | Développer seulement après spécification du système cible, format, encodage, version et procédure de rapprochement | P2 / variable | Import test chez la cible, retour d'erreurs et absence de doublons | Besoin et format cible ; aucun Sage présumé |
| **C4 — Complément conditionnel** | Multidevise, `AUD-INT-01` | Développer taux datés, conversion, écarts et contrepassations seulement si opérations réelles non XAF | P2 / élevée | Taux fictifs, arrondis, équilibrage et rapprochement | Politique de change et matérialité |
| **D1 — Paramétrages** | Plan, journaux, liaisons et schémas, matrice CPT-01 à CPT-07 | Définir versions de comptes SYSCOHADA LCA, journaux, mappings Treasury/caisses, schémas ventes, achats, RH/social, stocks et immobilisations ; ouvrir exercices et périodes | P1 / moyenne à élevée | Prévisualisations et écritures fictives équilibrées, aucun schéma ambigu, aucune source sans traitement ; habilitations adéquates | Plan, méthodes et politiques fiscales validés |
| **D2 — Paramétrages** | Caisses, moyens et destinations, matrice TRS-03 à TRS-06 | Configurer indépendance SAV/Magasin, moyens, transferts, comptes et réservations ; dépend D1 | P1 / moyenne | Conservation des fonds au départ, transit, réception, refus et restitution ; aucune double sortie | Schéma de caisses LCA |
| **D3 — Paramétrages** | Rémunérations, cotisations, actifs, matrice RH/IMM | Valider taux, bases, organismes, comptes, durées, méthodes, valeurs résiduelles et date de mise en service ; dépend D1 | P1 / moyenne | Charges/dettes/paiements cohérents, amortissements cumulés plafonnés, historique immuable | Comptable et RH habilités |
| **E1 — Arbitrages professionnels** | Résultat, clôture, états, `AUD-CLO-01/02`, `AUD-ETA-01` | Décision écrite sur séquence de clôture, sévérités bloquantes, affectation, report, état réglementaire | P1 / décision | Règles approuvées et exemples chiffrés fictifs | Comptable LCA |
| **E2 — Arbitrages professionnels** | Devise et échange, `AUD-INT-01`, `AUD-ETA-01` | Confirmer applicabilité et cible avant lancement C3/C4 | P2 / décision | Décision « nécessaire / non applicable » documentée | Responsable et comptable |
| **E3 — Arbitrages professionnels** | Patrimoine RH, `AUD-IMM-01` | Définir suivi individuel ou par lot, rapprochement physique et valeur comptable | P2 / décision | Politique approuvée et cas à couvrir | RH, patrimoine, comptable |
| **F — Qualification finale** | Cycle complet, `AUD-TST-01` | Construire base fictive représentative ; exécuter tests MySQL/API/RBAC/concurrence/calcul et exports réels ; résoudre ou classer les 30/25 échecs historiques pertinents et 73 skips conditionnels ; ne pas réutiliser un succès ciblé comme verdict global | P1 / élevée | Matrice cas par cas, zéro ignore applicable, intégrité débit/crédit, grand livre = balance = journaux, trésorerie conservée, clôture et états relus ; sauvegarde historique si un jour disponible | E1–E3 et travaux A–D |

## Séquence proposée

E1 et D1 peuvent être préparés conjointement ; A1 et A2 doivent être corrigés avant toute certification des soldes ou clôtures. Exécuter D2/D3 et les intégrations B1 retenues, puis C1/C2. C3/C4 ne démarrent que si E2 les rend nécessaires. F termine la mission consolidée. Toute migration future doit être additive, numérotée après 191 et qualifiée selon `AGENTS.md`, sans modifier les migrations persistantes.

## Limites et risques

- L'absence actuelle de sauvegarde historique empêche la preuve de montée 186–191 sur un jeu réel ; elle n'empêche pas l'audit statique ni les scénarios fictifs. Ne pas inventer cette preuve.
- Les précédents tests conditionnels ignorés ne sont pas des réussites. Chaque cas applicable doit être exécuté dans son mode et ses prérequis propres.
- La recette fonctionnelle et visuelle relève ultérieurement de Work et du responsable ; ce plan ne la remplace pas.
