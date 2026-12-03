# CORRECTIF-RECETTE-SAV-RH-LCA-01 — rapport technique

## A. Synthèse exécutive

Les six corrections sont implémentées. Les statuts de diagnostic, la qualification RH, les rattachements multi-agences, les sélecteurs SAV/Atelier, le libellé E-mail et les deux numérotations RH ont été raccordés. Les migrations 148 à 150 ont été appliquées et rejouées par le runner officiel sur MySQL 8.4 isolé, y compris une installation fraîche jusqu'à 150. Aucune ressource existante de recette ou de production n'a été modifiée. La contre-vérification visuelle et fonctionnelle appartient au responsable du projet.

## B. Matrice de traitement des exigences

| Référence | Exigence | Cause identifiée | Correction | Tests techniques | Verdict |
|---|---|---|---|---|---|
| SAV-REC-01 | Francisation du diagnostic | Les codes du statut étaient affichés directement dans la liste et la modale. | Formatage central des six états réellement utilisés, dont `RECEIVED` → « Reçu ». Les valeurs enregistrées et transitions restent identiques. | Test des six libellés ; suite frontend, TypeScript et build. | Traitée |
| SAV-REC-02 | Déclaration des techniciens RH | Le booléen existait en base, mais la création RH ne l'exposait pas ; les parcours Atelier historiques dépendaient des comptes ERP. | Case « Cet employé est un technicien » à la création et en modification, chargement de la valeur, badge de fiche, validation booléenne et permission `hr.employee.technician.manage`. Aucun compte ERP ni rôle n'est créé. | Test API/MySQL de création, modification, persistance et projection sans compte ; tests RH existants. | Traitée |
| SAV-REC-03 | Synchronisation RH–SAV/Atelier | Les affectations récentes lisaient les employés RH, mais des sélecteurs Atelier utilisaient `technicians.user_id` ; aucun rattachement RH multi-agences explicite n'existait. | Rattachements RH par agence ; sélection des employés actifs et qualifiés ; projection dans la table Atelier existante, avec compte facultatif ; conservation des identifiants historiques. Événements RH émis vers chaque agence active et invalidation TanStack Query des sélecteurs. | Intégration API/MySQL sans compte, seconde agence, déqualification et historique ; intégration SQL de cloisonnement ; suite backend. | Traitée |
| SAV-REC-04 | Libellé E-mail | « E-mail RH » figurait dans les formulaires et le PDF employé. | « E-mail » dans les champs et le document généré, sans changement des contrats. | Génération d'un PDF réel et relecture avec `pdftotext` : libellé `E-MAIL` et valeur présents ; tests RH existants. | Traitée |
| SAV-REC-05 | Matricules automatiques | Création exigeait une saisie manuelle. | Compteur transactionnel `EMPLOYEE` avec reprise du maximum historique, format `RH-000001` ; refus de la saisie à la création et de la modification ; champ retiré du formulaire. | Intégration MySQL de huit créations concurrentes, unicité et historique ; test API du refus ; migration. | Traitée |
| SAV-REC-06 | Références prestataires automatiques | Le backend produisait un code aléatoire `PRV-...`. | Compteur transactionnel partagé `PROVIDER`, format `RH-PRE-000001`, pour personnes physiques et morales. | Intégration MySQL de huit créations concurrentes et de l'historique ; test API des deux types et de leur succession ; migration. | Traitée |

## C. Modifications techniques

- Frontend : `DiagnosticsPanel.tsx`, nouveau `diagnosticStatus.ts`, `HrAdministrationPage.tsx`, `EmployeeRecordModal.tsx`, `AppBootstrap.tsx`, contrats et invalidations dans `hrHooks.ts`, `erpHooks.ts` et `types/index.ts`.
- Backend : `hr.routes.ts`, `hr-provider.routes.ts`, `hr-reference-sequence.ts`, `workshop.routes.ts`, `employee-document.ts`. Les routes RH créent et modifient la qualification ; `PUT /hr/employees/:id/agency-assignments` et `GET /hr/employees/:id/agency-candidates` encadrent les rattachements par la permission et le scope `AGENCY`. Les sélecteurs Atelier lisent l'éligibilité RH ; une projection technique dans la table `technicians` existante n'est matérialisée que pour les opérations qui exigent son identifiant numérique.
- Migrations additives : `148_hr_reference_sequences.sql`, `149_employee_agency_assignments.sql`, `150_workshop_employee_technician_projection.sql`. Les migrations 145 à 147, le runner, le bootstrap et les journaux n'ont pas été modifiés. La récupération exceptionnelle de l'étape DML 149 non exécutée sur l'instance isolée a été autorisée explicitement et documentée dans le README des migrations.
- Les scopes restent `OWN` et `AGENCY`. La sélection collective est restreinte aux agences autorisées ; les pointages personnels conservent les contrôles `OWN` existants. La déqualification retire les possibilités de nouvelle affectation et conserve les lignes historiques.

## D. Résultats des tests

- Runtime : Node.js 22.23.2.
- Frontend : TypeScript/lint réussi ; build de production réussi dans `/tmp/lca-sav-rh-frontend-build` ; suite standard `node --import tsx --test --test-concurrency=1 'test/**/*.test.ts'` : **237 réussis, 0 échec, 0 ignoré**.
- Backend : TypeScript/lint et build réussis. Suite standard `node --experimental-test-module-mocks --import tsx --test --test-concurrency=1 'test/**/*.test.ts'` : **2 313 réussis, 0 échec, 120 ignorés**. Les tests conditionnels ignorés sont distincts des trois intégrations ciblées exécutées avec leurs indicateurs dédiés.
- Intégrations conditionnelles directement affectées : test API RH/SAV/MySQL **1 réussi, 0 échec, 0 ignoré** ; tests MySQL de concurrence des références et de rattachement des techniciens **2 réussis, 0 échec, 0 ignoré**. Ils ont été exécutés avec leurs indicateurs dédiés sur l'instance isolée ; leur simple omission dans la suite standard n'est pas comptée comme une qualification.
- MySQL 8.4.11 : installation fraîche jusqu'à 150, montée sur la base de qualification versionnée, reprise autorisée de l'étape DML 149 et rejeu des deux bases **réussis**. Journaux : 148 (1 étape), 149 (2 étapes), 150 (3 étapes) tous `APPLIED`, aucun `FAILED_PARTIAL`, aucun avertissement de checksum. La migration 149 avait repris les neuf employés historiques de l'instance avant les fixtures de tests ultérieures. La migration 150 a conservé la ligne technicien historique vérifiée.
- Immuabilité : vérification officielle des 117 migrations réussie ; aucun doublon de numéro. `git diff --check` : réussi.
- Aucun Chromium, Playwright, parcours fonctionnel complet ou test visuel n'a été lancé.

## E. Mise en service

Le responsable du projet devra reconstruire frontend et backend, puis appliquer les migrations 148 à 150 avec le bootstrap officiel sur l'environnement concerné après sauvegarde et vérification du plan habituel. Vérifier que les gestionnaires RH possèdent déjà `hr.employees.manage` et `hr.employee.technician.manage` dans les agences appropriées. Aucune nouvelle permission ou configuration n'est nécessaire. Aucune de ces opérations n'a été exécutée sur les environnements existants.

## F. Contre-vérifications réservées au responsable du projet

- SAV → Diagnostics → Ouverture d'un diagnostic et affectation d'un technicien.
- RH → Personnel → Création, modification et consultation du matricule d'un employé.
- RH → Prestataires → Création d'un prestataire physique puis moral.

## Verdict

**CORRECTIF-RECETTE-SAV-RH-LCA-01 — 6/6 EXIGENCES CORRECTIVES ET ÉVOLUTIVES TRAITÉES — VALIDATION TECHNIQUE RÉUSSIE — CORRECTIONS DISPONIBLES POUR LA CONTRE-VÉRIFICATION FONCTIONNELLE DU RESPONSABLE DU PROJET.**
