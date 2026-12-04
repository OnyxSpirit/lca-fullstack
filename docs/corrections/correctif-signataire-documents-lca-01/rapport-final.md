# CORRECTIF-SIGNATAIRE-DOCUMENTS-LCA-01 — Rapport final

## Cause et périmètre

Le formulaire `DocumentPolicyForm` affichait « Signataire officiel » uniquement lorsque `triggerStatus === 'generated'`. Son choix était envoyé comme `designatedSignerId`, enregistré dans `document_mark_policies.designated_signer_user_id`, puis utilisé par `resolveDocumentMarks` à la place de l'utilisateur réalisant l'action. Les quatre références — facture pro forma, bon de commande automobile, facture et reçu de paiement — ne présentaient pas ce champ.

Huit types exposaient ce sélecteur : `REPAIR_ORDER`, `PARTS_INTERNAL_REQUEST`, `PARTS_INTERNAL_DELIVERY`, `PARTS_INTERNAL_RETURN`, `PARTS_PURCHASE_ORDER`, `PARTS_MOVEMENT`, `WORKSHOP_DIAGNOSTIC_RECORD` et `PARTS_INVENTORY`. Les autres règles partagent désormais le même formulaire, sans choix de signataire.

## Corrections

- Le formulaire n'interroge plus la liste de signataires, n'affiche plus le sélecteur et n'envoie plus de `designatedSignerId`. Il conserve le déclenchement, les cases signature/cachet, le cachet par défaut, le comportement en cas de marque manquante, l'activation et l'enregistrement. Les champs gardent la grille responsive existante.
- L'API refuse une nouvelle désignation explicite de signataire. Elle ne renvoie plus l'ancienne valeur dans le contrat des politiques et ne la modifie pas lors d'une sauvegarde. La colonne reste en base pour préserver les données historiques ; aucune migration ni correction destructive n'a été effectuée.
- Le résolveur central prend systématiquement `actorId` comme signataire. Il vérifie ses permissions dynamiques pour l'agence du document, sa signature active, l'autorisation du cachet, le type documentaire et la politique de blocage. Une ancienne valeur `designated_signer_user_id` ne peut plus attribuer la signature d'un tiers.
- Les PDF déjà archivés continuent d'être lus depuis la GED avec leurs empreintes et snapshots de marques. Ils ne sont ni recalculés ni réécrits lors d'une consultation par un autre utilisateur.

L'API de lecture historique des candidats `/document-marks/policy-signers` existe encore pour compatibilité, mais le formulaire ne l'appelle plus et l'API d'enregistrement refuse toute désignation. Sa présence ne peut donc plus influer sur une émission.

## Validation technique

Node.js 22 et MySQL 8.4 sur le conteneur isolé `lca-sav-mag-02-qualification-20261203` (`environment=isolated`, montage `/tmp/lca-sav-mag-02-mysql-data`, IP bridge `172.17.0.3`). Aucune base persistante n'a été utilisée.

| Contrôle | Résultat |
|---|---|
| Formulaire des règles documentaires | 4/4 tests réussis, aucun ignoré ; absence du sélecteur et présence des commandes communes |
| Règles de marques backend | 11/11 tests réussis |
| Références pro forma, commande automobile, facture et reçu | 16/16 tests ciblés réussis |
| MySQL Magasin, ancienne désignation et signataire réel | 1/1 test réussi : valeur historique conservée mais ignorée, sélection manuelle rejetée, émission refusée sans permission puis PDF marqué par l'utilisateur habilité |
| MySQL politiques B3.2.1 | 1/1 test réussi, RBAC et cloisonnement agence vérifiés |
| MySQL SAV02, SAV–Magasin et SAV–stock | 4/4 scénarios réussis, sans test ignoré ; PDF réels, snapshots et archives relus |
| TypeScript/lint et builds backend/frontend | Réussis ; build frontend produit dans `/tmp/lca-sig-cor-01-frontend-dist` car le `dist` existant contient des fichiers non modifiables |
| `git diff --check` | Réussi |

Le premier passage B3.2.1 a rencontré une assertion devenue obsolète : `REPAIR_ORDER` était supposé incompatible avec les cachets. Le type a été pris en charge lors du correctif précédent. L'assertion utilise désormais `EMPLOYEE_RECORD`, réellement non compatible ; le rejeu B3.2.1 réussit. Le PDF SAV archivé et les factures/reçus sont relus par un autre utilisateur et comparés aux octets de l'archive ; les snapshots conservent l'émetteur initial. Aucun test ignoré n'est compté comme réussi.

## Réserves et mise en service

Les valeurs historiques du champ de désignation n'ont pas été inventoriées sur une base persistante, conformément à l'interdiction d'y intervenir. Elles restent stockées mais sont neutralisées par le code. Le responsable peut les consulter en lecture seule avant sa mise en service ; aucun effacement n'est requis. Il lui appartient de déployer le correctif selon sa procédure, de vérifier les politiques, signatures et cachets actifs pour chaque agence, puis de conduire sa contre-vérification fonctionnelle et visuelle. Codex n'a effectué ni commit, push, déploiement ni recette au navigateur.

**CORRECTIF-SIGNATAIRE-DOCUMENTS-LCA-01 — 3/3 EXIGENCES TRAITÉES — SÉLECTEUR SIGNATAIRE OFFICIEL SUPPRIMÉ — RÉSOLUTION AUTOMATIQUE DES SIGNATURES HARMONISÉE — RÈGLES D'ÉMISSION DOCUMENTAIRE UNIFORMISÉES — VALIDATION TECHNIQUE RÉUSSIE — EN ATTENTE DE CONTRE-VÉRIFICATION UTILISATEUR.**
