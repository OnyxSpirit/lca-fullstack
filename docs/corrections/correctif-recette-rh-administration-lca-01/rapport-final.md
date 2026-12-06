# Correctif recette RH & Administration LCA-01 — rapport final

Date : 6 décembre 2026. Périmètre : développements ciblés RH, contrats, congés, primes et cotisations. Aucune recette fonctionnelle ou visuelle au navigateur n'a été réalisée.

## Causes et corrections

- Les statuts techniques provenaient de plusieurs composants et mappings distincts. Le tableau Personnel et la fiche prestataire utilisent désormais le même badge, avec des libellés français ; les statuts contractuels restent distincts.
- Le routeur des contrats prestataires était importé, mais absent du montage `/api` de l'application. Il est maintenant monté ; l'API renvoie une liste vide quand aucun contrat n'est présent.
- Le formulaire de modification prestataire utilisait le type d'identité local initial, toujours « personne physique », même pour une société. Il utilise maintenant le type du dossier chargé. Le bouton du tableau ouvre et cible ce formulaire existant ; la liste est invalidée après enregistrement.
- Les modèles contractuels salariés ne servaient pas aux prestataires. Le catalogue existant possède maintenant une applicabilité `EMPLOYEE`, `PROVIDER` ou `BOTH`. Les anciens modèles restent affectés aux salariés, leur destination historiquement connue. Les anciens contrats prestataires restent sans modèle attribué par supposition.
- Les références et échéances de contrats étaient saisies manuellement. Le serveur produit les références via la séquence RH transactionnelle et calcule la fin depuis le modèle ; le formulaire affiche les caractéristiques en lecture seule.
- Les codes de congés et de primes étaient saisis. Le mécanisme commun de normalisation et de collision les génère désormais côté serveur avec des tirets. Les codes enregistrés demeurent immuables.
- Le référentiel des cotisations mélangeait définition et partie supportant la charge. Cette partie est maintenant fixée sur l'affectation individuelle ; le calcul de paie ventile la part salariale et la part patronale, et en conserve les snapshots.

## Résultat des 27 exigences

| Exigence | État | Résultat |
|---|---|---|
| RH-REC-01 | Terminé | Statuts des salariés et prestataires en français sans changement des valeurs en base. |
| RH-REC-02 | Terminé | Badge commun pour les statuts individuels équivalents ; contrats traités séparément. |
| RH-REC-03 | Terminé | Action « Modifier prestataire » visible sous permission `hr.providers.manage`. |
| RH-REC-04 | Terminé | Réutilisation du formulaire du dossier ; identité physique ou morale correctement préremplie. |
| RH-REC-05 | Terminé | Mise à jour ciblée des champs modifiables, sans recréer le profil ; actualisation de la liste. |
| RH-REC-06 | Terminé | Fiche prestataire PDF A4 via la mise en page documentaire existante, photo ou logo si disponible, accès `hr.providers.view` et périmètre agence. |
| RH-REC-07 | Terminé | Routeur manquant monté ; liste vide conservée en absence de contrat. |
| RH-REC-08 | Terminé | Référentiel de contrats partagé et applicabilité explicite ; historique prestataire non reclassé. |
| RH-REC-09 | Terminé | Attribution depuis les modèles actifs compatibles ; anciens contrats consultables. |
| RH-REC-10 | Terminé | Formulaires « Attribuer un contrat » ; nom, durée, nature et description issus du modèle. |
| RH-REC-11 | Terminé | Références individuelles générées côté serveur par les séquences verrouillées, sans modifier les références anciennes. |
| RH-REC-12 | Terminé | Échéance calculée et vérifiée côté serveur, affichée en lecture seule ; fin de mois et année bissextile prises en charge. |
| RH-REC-13 | Terminé | Modèle à durée indéterminée sans durée ni date de fin fictive. |
| RH-REC-14 | Terminé | Snapshots de type, nom, description et durée des nouveaux contrats ; anciens contrats prestataires sans modèle présumé. |
| RH-REC-15 | Terminé | Code de congé/absence dérivé du libellé, accents normalisés, collision résolue sous unicité SQL. |
| RH-REC-16 | Terminé | Même génération pour les primes ; codes historiques stables. |
| RH-REC-17 | Terminé | Statuts des congés et filtres présentés en français. |
| RH-REC-18 | Terminé | Vérification ciblée des écrans RH concernés ; corrections de libellés Personnel, contrats, congés, primes, cotisations, rémunérations, fiscalité et budgets. |
| RH-REC-19 | Terminé | Chaque champ du formulaire d'attribution de prime a un libellé visible et les champs requis sont signalés. |
| RH-REC-20 | Terminé | Montant, date de référence métier, période et motif explicités sans changer la sémantique persistée. |
| RH-REC-21 | Terminé | Section Cotisations repliée par défaut via `<details>`, sans réinitialisation des champs ; tableau salarial immédiatement accessible. |
| RH-REC-22 | Terminé | Codes `COT-000001` générés par la séquence RH transactionnelle. |
| RH-REC-23 | Terminé | Catalogue simplifié ; la partie supportant la charge est choisie à l'affectation. |
| RH-REC-24 | Terminé | Champs fixes/pourcentages conditionnels et validation serveur ; montant fixe à deux décimales, taux à quatre. |
| RH-REC-25 | Terminé | Assiettes disponibles dans le moteur : salaire de base ou rémunération brute. |
| RH-REC-26 | Terminé | Affectations datées, sans chevauchement d'un même type, avec historique, désactivation non rétroactive et pagination. |
| RH-REC-27 | Partiel | La paie calcule et historise les parts salariale et patronale, y compris les partages et arrondis. La comptabilisation distincte des cotisations dues et de leur règlement reste à relier à une imputation configurée ; voir réserve ci-dessous. |

## Choix techniques et circuit des cotisations

Le calcul d'une échéance contractuelle est **inclusif** : la veille de l'anniversaire mensuel. Une date placée en fin de mois conserve la fin du mois cible ; un jour absent du mois cible est ramené au dernier jour. Ainsi, un début le 01/01/2027 avec 12 mois donne le 31/12/2027, et le 31/01/2027 avec un mois donne le 28/02/2027. Il s'agit d'une convention technique, sans qualification juridique.

La cotisation est définie une fois pour une concession, avec calcul fixe ou proportionnel, assiette, périodicité et statut. Une affectation d'employé indique les dates et la modalité `EMPLOYEE`, `EMPLOYER` ou `SHARED`. Une part partagée impose un pourcentage salarié strictement compris entre 0 et 100, à deux décimales ; le solde revient à l'employeur. Le montant global est arrondi au centime, la part salariale aussi, et la part patronale reçoit le reste exact. Les anciennes affectations sans modalité continuent de suivre `contribution_side` ; les anciennes paies gardent leurs colonnes et snapshots historiques. Une cotisation ponctuelle n'est appliquée qu'une fois par affectation.

La préparation de paie utilise les affectations actives pendant la période, même si leur type a été désactivé après l'affectation. La part salariale réduit le net ; la part patronale augmente le coût employeur sans réduire le net. Le montant, le taux, l'assiette, le mode de répartition et les deux parts sont figés dans `hr_remuneration_contributions`. Le changement futur d'un type ou d'une affectation n'altère donc pas les paies déjà enregistrées. Aucun mouvement de trésorerie n'est créé lors de la configuration ou de l'affectation.

### Réserve comptable

Le circuit actuel `hr-remuneration.routes.ts` crée une dépense budgétaire pour le **net à payer** et utilise son décaissement pour le paiement salarié. Il ne possède pas de liaison configurée vers un compte de dette de cotisations, ni de circuit de règlement de cette dette par organisme. Imputer automatiquement la part patronale sur la dépense de net ferait confluer net, charges et paiements et risquerait un doublon. La configuration comptable à définir est : comptes ou catégories de charges et de dettes par cotisation/organisme, événement de constatation après validation de paie, puis événement de règlement distinct et idempotent. Aucun compte ou mouvement n'a été inventé. RH-REC-27 reste donc partiel ; le module n'est pas déclaré prêt pour recette complète de cette exigence.

L'ancien endpoint global `PUT /hr/employees/:id/contributions` reste disponible : il conserve les affectations identiques et clôture les autres à la veille de la date courante avant d'ajouter les nouvelles. Il refuse explicitement les remplacements qui exigeraient de supprimer une affectation débutant aujourd'hui ou à venir, ou de créer une période chevauchante. Le nouveau circuit utilise `POST` pour chaque affectation et `PATCH` pour en fixer la fin. Les anciens clients doivent gérer ces conflits au lieu de compter sur une clôture silencieuse des historiques.

## Migrations et contrôles techniques

- `162_hr_contract_contribution_assignment.sql` ajoute l'applicabilité des modèles, le lien et les snapshots des contrats prestataires, la modalité des affectations et les snapshots ventilés de paie. Les colonnes historiques inconnues restent `NULL`.
- `163_employee_contract_description_snapshot.sql` ajoute la description figée des nouveaux contrats salariés, sans inventer celle des anciens. La migration 162 déjà appliquée n'a pas été réécrite.
- MySQL 8.4 isolé : installation fraîche jusqu'à 163, rejeu du runner sans nouvelle étape ni avertissement ; montée 161 → 163 avec salarié, contrat, prestataire, contrat prestataire et cotisation fictifs préexistants. Les lignes et références fictives sont conservées ; anciens `contract_type_id` prestataires et `allocation_mode` restent `NULL` ; anciennes cotisations patronales gardent `contribution_side=EMPLOYER`. Aucun état de migration autre que `APPLIED` pour 162–163.
- Node 22 : compilations TypeScript backend et frontend réussies. Test ciblé des échéances, codes et partages : 3/3. Suites existantes ciblées contrats, contrats prestataires, congés et primes : 26/26 après conservation du message d'immutabilité attendu.
- PDF fictif généré puis relu : une page A4, référence, statut français, identité morale et contrat extraits correctement. Aucun PDF historique n'a été réécrit.
- `git diff --check` : réussi. Aucun test au navigateur, aucune recette fonctionnelle ou visuelle, aucune campagne exhaustive.

Les contrôles HTTP authentifiés, la validation visuelle du PDF et le démarrage complet de l'ERP sur cette base fictive n'ont pas été effectués dans cette mission de correction ciblée. Ils ne doivent pas être présentés comme qualifiés.

## Fichiers principaux et préservation

Backend : `src/app.ts`, routes RH des contrats, prestataires, congés, primes, cotisations et rémunérations, `employee-document.ts`, `hr-reference-sequence.ts`, `hr-contract-date.ts`, `hr-contribution-calculation.ts`, `stable-code.ts`. Frontend : tableau Personnel, fiche prestataire, sections contrats, référentiel des contrats, congés, primes, cotisations, rémunérations et fiscalité, `hrHooks.ts`. Migrations 162–163 et test RH ciblé. Les composants RBAC, le moteur salarial, le générateur PDF, le runner de migrations, le mécanisme de séquence et les mécanismes de pagination ont été réutilisés.

Aucun commit, push ou déploiement n'a été effectué. Aucune donnée métier existante ni ressource Docker existante n'a été supprimée, réinitialisée, arrêtée ou recréée. Seules des bases fictives isolées ont servi aux contrôles SQL.
