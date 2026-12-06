# CORRECTIF-RECETTE-RH-ADMINISTRATION-LCA-05 — Rapport final

Date : 6 décembre 2026. Périmètre : RH & Administration, contrats salariés et prestataires, référentiel « Paramètres Concession → Contrats ». Aucun commit, push, déploiement ou recette au navigateur.

## Causes constatées et corrections

| Exigence | État | Cause et correction |
| --- | --- | --- |
| RH-REC-41 | Terminée | Le bouton de la fiche prestataire créait une ancre avec `download`. Il utilise désormais `openOfficialPdf` pour ouvrir le PDF dans un nouvel onglet. Le générateur et l'autorisation backend sont conservés. |
| RH-REC-42 | Terminée | Le référentiel `employee_contract_types` portait déjà l'applicabilité salarié/prestataire, mais les conditions prestataires restaient saisies à l'attribution. Le même référentiel porte maintenant leurs paramètres ; les tables des contrats individuels restent distinctes. |
| RH-REC-43 | Terminée | Le formulaire exposait encore « les deux catégories » et la durée prestataire en mois salariés. Il propose « Salarié » ou « Prestataire », des champs adaptés et une durée prestataire en jours, mois ou années. Les modèles historiques mixtes sont conservés, sans nouvelle création mixte. Les attributions filtrent les modèles actifs compatibles. |
| RH-REC-44 | Terminée | Modalité, périodicité, montant, échéancier et conditions étaient définis dans la fenêtre d'attribution. Ils sont configurés dans le modèle prestataire, avec distinction visible du montant par période et du forfait global en FCFA. Les trois modalités existantes et les moteurs financiers restent inchangés. |
| RH-REC-45 | Terminée | La sélection documentaire individuelle acceptait tout type GED actif, y compris des documents véhicules et SAV. Le modèle porte les exigences « à l'activation » et « avant paiement ». L'API et le formulaire sélectionnent les types actifs compatibles du référentiel GED francisé, en excluant notamment les types propres aux salariés. Les exigences individuelles nouvelles figent également le nom du type documentaire. |
| RH-REC-46 | Terminée | La fenêtre réunissait des paramètres de modèle et d'attribution. Elle présente l'agence, le modèle, les dates, l'objet, le montant et un résumé ; les conditions, modalités et pièces sont dans trois sections repliées. La date initiale est locale, le calendrier est natif et les dates civiles sont rappelées en JJ/MM/AAAA. La création reste un brouillon. |
| RH-REC-47 | Terminée | Le choix d'un modèle ne préremplissait pas les conditions. L'API charge maintenant ses paramètres, calcule la date de fin et génère l'échéancier. L'objet et le montant restent ajustables au contrat individuel sous `hr.provider.contract.manage` ; un écart entre forfait et échéances est signalé. |
| RH-REC-48 | Terminée | Les brouillons pouvaient relire des conditions modifiées dans le modèle. La création fige la durée, le montant, la modalité, les conditions et les exigences. Une modification du même brouillon conserve ses snapshots ; un changement explicite de modèle charge le nouveau modèle. La désactivation bloque les nouvelles attributions sans bloquer l'activation d'un brouillon déjà attribué. Les contrats historiques sans modèle sont conservés. |

## Réutilisation et migration

Le développement réutilise le référentiel contractuel de la concession, les contrats salariés et prestataires existants, les tables GED, `openOfficialPdf`, le calendrier HTML, le runner MySQL, les permissions dynamiques `OWN`/`AGENCY`, le workflow brouillon/activation, les échéanciers et les snapshots individuels.

La migration additive `167_provider_contract_model_settings.sql` ajoute des champs facultatifs aux modèles communs, une table d'exigences documentaires par modèle, le nom documentaire figé pour les nouvelles exigences individuelles et la valeur/unité de durée figées. Aucune correspondance ni valeur financière n'est inventée pour les données historiques. Le fichier exécuté garde le checksum `611b7f9180f6ec01f70f7513989d5cb4c627e2ac43ef8d6c0cdcd8ee9917a7b0`.

## Contrôles techniques

- MySQL 8.4 isolé : migration 167 appliquée par le bootstrap officiel sur une installation entièrement fraîche et sur deux bases fictives préexistantes, dont une copie de montée de version. Quatre étapes DDL `APPLIED`, zéro avertissement ; rejeu du bootstrap sans nouvelle étape. Une ligne historique sans modèle reste présente dans la copie fictive.
- Tests automatisés ciblés : **16/16 backend unitaires et contrats de non-régression**, **1/1 intégration HTTP/MySQL** et **7/7 frontend**, soit **24/24 tests réussis**. L'intégration couvre notamment salariés/prestataires, les trois modalités, dates, snapshots, désactivation, PDF `inline`, catalogue GED filtré, rejet documentaire, agences, scope `OWN` et absence de création de rémunération, dépense ou mouvement Treasury.
- `npm run lint` backend et frontend (TypeScript `--noEmit`) : réussis sous Node.js 22.
- Build frontend : réussi sous Node.js 22 dans `/tmp/lca05-frontend-build-final`. Le premier essai sur `frontend/dist` a rencontré des fichiers préexistants non inscriptibles ; ils ont été préservés.
- `git diff --check` : réussi. Aucune recette fonctionnelle ou visuelle au navigateur.

## Fichiers modifiés

- Migration et documentation : `backend-node/database/migrations/167_provider_contract_model_settings.sql`, `backend-node/database/migrations/README.md`.
- Backend : `backend-node/src/modules/hr/hr-contract-date.ts`, `hr-contract.routes.ts`, `hr-provider-contract.routes.ts`, `hr-provider-contract-documents.ts`, `hr-provider-contract-model.ts`.
- Frontend : `frontend/src/api/hrHooks.ts`, `frontend/src/modules/hr/ContractTypesManager.tsx`, `ProviderContractsSection.tsx`, `ProviderProfileModal.tsx`, `contractDate.ts`, `frontend/src/modules/settings/SettingsPage.tsx`.
- Tests : `backend-node/test/hr-contract-model-lca05-mysql.integration.test.ts`, `hr-contract-model-lca05.test.ts`, `provider-contracts-b3423-lot4-1.test.ts`, `frontend/test/provider-contracts-b3423-lot4.test.ts`, `provider-contracts-b3423-lot4-1.test.ts`.

## Réserves et intervention utilisateur

Les contrats prestataires historiques sans référence de modèle restent consultables et conservent leurs conditions. Si leur rattachement à un nouveau modèle est souhaité, il doit être décidé explicitement par un utilisateur habilité ; aucune correspondance automatique n'est déduite. Les anciens modèles mixtes restent protégés : un nouveau modèle par catégorie est requis pour une configuration distincte. Les anciennes exigences documentaires sans nom figé continuent d'afficher le nom courant du référentiel GED. La recette fonctionnelle et visuelle reste à effectuer par le responsable du projet.

**CORRECTIF RH & ADMINISTRATION LCA-05 — 8/8 EXIGENCES TERMINÉES — PRÊT POUR RECETTE UTILISATEUR.**
