# Rapport final — CORRECTIF-DEFINITIF-SIGNATURES-CACHETS-LCA-01

11 décembre 2026. Périmètre : résolution des signatures/cachets et archivage documentaire lié. **Verdict : SIGNATURES ET CACHETS LCA — QUALIFICATION TECHNIQUE PARTIELLE — BLOCAGE RÉSIDUEL EXPLICITEMENT IDENTIFIÉ.** Le correctif local est exécuté et testé ; la condition exacte présente sur le VPS reste inconnue sans ses données de configuration et sa vérification après déploiement. Aucun accès ni changement au VPS.

## A. Cause racine accessible et limites

Le texte « cachet par défaut inactif, non applicable ou non autorisé… » provenait de `resolveDocumentMarks` **avant** `readDocumentFile`. Le candidat devait satisfaire simultanément : politique active, agence/concession, permission effective `stamp.use` de scope `AGENCY`, cachet actif non révoqué, agence autorisée, type documentaire, département compatible, version active et **au moins une ligne** `service_stamp_role_authorizations` correspondant à un rôle actif de l'émetteur. Le filtre initial ne pouvait retourner un cachet dont la table cachet–rôle était vide. Pourtant la création du cachet n'insère aucune ligne dans cette table et l'API de règle acceptait ce cachet comme défaut. L'interface affichait donc, à juste titre pour ses champs visibles, cachet, catégorie, image, agence et documents valides ; elle ne montrait pas cette restriction cachée sur la fiche du cachet. Les tests précédents inséraient manuellement une attribution au rôle avant l'émission, ce qui masquait le cas vide.

**Démontré dans l'isolat :** un cachet configuré comme sur les captures, avec rôle d'agence personnalisé, catégorie active, V1, agence, 18 documents et politiques bloquantes, fonctionne sans attribution cachet–rôle après correction. Si une attribution explicite cible un autre rôle, le refus demeure et indique précisément cette restriction. `resolveAgencyActorAuthority` fournit les rôles et permissions effectives ; `stamp.use` reste obligatoire. Le code de livraison avait le même test « au moins un rôle » et a reçu le même traitement. La catégorie inactive et la version révoquée n'étaient pas filtrées par le résolveur commun ; elles le sont désormais.

**Non démontré sur VPS :** on ne sait pas si `cachet LCA` a zéro attribution, une attribution historique incompatible, un autre défaut de métadonnées, une permission effective manquante ou un fichier indisponible. Le message ancien établit seulement que son premier refus était antérieur à la lecture physique. Le stockage peut être un second problème après ce refus, jamais une cause prouvée du message ancien. Le [guide VPS](guide-deploiement-verification-vps.md) donne un diagnostic consolidé sans secret ni écriture.

## B. Correction et protection

- Le résolveur commun autorise un cachet sans restriction cachet–rôle **uniquement** si la table d'attributions de ce cachet est vide. Dès qu'une attribution existe, un rôle actif correspondant est toujours requis. Permission `stamp.use`, agence, concession, département, type, catégorie, version, révocation et intégrité restent contrôlés. Aucun rôle ou utilisateur privilégié codé en dur ; scopes limités à `OWN`/`AGENCY`.
- La livraison, qui utilise sa route de signature explicite au lieu du résolveur de politique, applique la même règle pour le cas vide, tout en conservant ses permissions `delivery.*`, sa transaction et son archivage.
- Les refus distinguent cachet introuvable, désactivé, révoqué, catégorie inactive, version absente, agence/département, type, permission, restriction de rôles ; la signature absente ou inactive/révoquée ; fichier absent, stockage indisponible et empreinte invalide. Les erreurs restent en français. Le gestionnaire de journaux existant est conservé ; aucune image, empreinte ou jeton n'y est ajouté.
- L'API de liste des cachets renvoie l'état de catégorie et le nombre d'attributions de rôles ; l'écran les affiche avec l'état de version. Le statut « Actif » reste celui du cachet lui-même. Aucun sélecteur de rôles ajouté à la fiche cachet. Le panneau existant « Rôles et permissions » explique maintenant le sens des attributions explicites. La suppression de la **dernière** attribution est refusée : la suppression silencieuse aurait élargi l'accès à tous les titulaires de `stamp.use`. La désactivation du cachet reste l'action explicite pour cesser son usage.
- Aucune migration ni modification de données historiques. Les snapshots et PDF déjà archivés restent lus tels quels. Le mécanisme de reprise de facture est inchangé ; voir la réserve sur l'émetteur original.

### DOC-01 à DOC-10

| Exigence | Résultat / correction | Preuve | Réserve |
|---|---|---|---|
| DOC-01 | Prédicat bloquant isolé : `EXISTS` sur cachet–rôle, même si liste vide ; autres prédicats désormais diagnostiqués séparément. | Résolveur, test MySQL de liste vide puis rôle incompatible. | Valeurs VPS inconnues. |
| DOC-02 | Liste API enrichie : catégorie, version et nombre de restrictions ; associations agence/document et politique relues depuis MySQL. | Test API + relecture SQL dans `signatures-cachets-correctif-mysql.integration.test.ts`. | Pas de recette visuelle navigateur. |
| DOC-03 | Liste cachet–rôle vide = aucune restriction supplémentaire ; liste non vide = restriction conservée ; retrait de la dernière attribution refusé. | Test des deux modes, du refus de rôle non attribué et du refus HTTP 409 du dernier retrait. | La sémantique historique d'une liste vide ne porte pas de marqueur « interdire tous » ; désactiver le cachet reste le contrôle explicite. |
| DOC-04 | `resolveAgencyActorAuthority`, permissions `stamp.use`/`document.signature.apply`, agence effective ; aucun nom de rôle codé en dur. | Test rôle personnalisé, rôle système, permission absente, test LOT13. | Permission Hermes à lire sur VPS. |
| DOC-05 | Signature de l'acteur authentifié, V1 active non révoquée, fichier relu et vérifié ; versions historiques conservées. | Test MySQL, PDF et LOT13 (historique byte-identique). | Signature VPS non relue localement. |
| DOC-06 | Configurations existantes sans lignes cachet–rôle réutilisables ; aucune réimportation nécessaire. | Test MySQL sans attribution, 18 types, aucune migration. | Pas de copie historique réelle du VPS. |
| DOC-07 | Refus français ciblés, sans nouveau système de journalisation. | Assertions MySQL sur permission, rôle, cachet, catégorie, version, agence, document, signature, fichier et hash. | Génération/archivage conservent leurs messages existants. |
| DOC-08 | Résolution et PDF commun signés/cachetés pour 18 codes ; parcours réels pro forma, facture, reçu, livraison, SAV/Magasin et réception exercés. | `pdfimages`, `pdftotext`, tests HTTP/MySQL. | Cinq générateurs métier distincts restent sans exécution directe. |
| DOC-09 | Route existante de finalisation facture : création puis rejeu `created:false`, sans variation factures/paiements/trésorerie/écritures. | Test HTTP/MySQL et PDF archivé relu. | Émetteur original des deux factures VPS inconnu. |
| DOC-10 | Node 22.23.5, MySQL 8.4, bootstrap frais au niveau 185, builds de production ; base/stockage isolés. | Journaux de commandes et suites ci-dessous. | Aucun miroir du VPS ni de son volume GED. |

## C. Résultats des 45 scénarios

Légende : **R** = réussi avec preuve ; **P** = partiel ; **N** = non exécuté. Environnement `I` : Node 22.23.5, MySQL 8.4, base distincte `lca_doc_signatures_20261211` au niveau 185, GED temporaire ; `S` : inspection de code ; `F` : build frontend. Fichier `C` = `backend-node/test/signatures-cachets-correctif-mysql.integration.test.ts` ; `L` = `backend-node/test/document-marks-lot13-mysql.integration.test.ts` ; `RCP` = `backend-node/test/urgent-supplier-receipts-mysql.integration.test.ts` ; `SAV` = `backend-node/test/urgent-sav-three-vehicle-quote-mysql.integration.test.ts` ; `INT` = `backend-node/test/sav-internal-stock-return-mysql.integration.test.ts`. Pour les PDF de `C`, `pdfimages -list` compte au moins deux images et `pdftotext` relit le texte. Une ligne « PDF commun » n'est **pas** une preuve du générateur métier nommé.

| Scénario | Préconditions / environnement | Résultat | Fichier et preuve ; limite |
|---|---|---|---|
| T-DOC-01 | I, cachet sans attribution | R | C : ancien `EXISTS` rejette nécessairement cette fixture ; après correction, même fixture résolue. Refus VPS exact non reproduit. |
| T-DOC-02 | I, cachet actif/V1/agence/18 types | R | C : ID, version et buffers résolus. |
| T-DOC-03 | I, catégorie active puis inactive | R | C : succès puis 409 « catégorie inactive ». |
| T-DOC-04 | I, V1 active puis désactivée | R | C : version résolue puis 409 ciblé. |
| T-DOC-05 | I, rôle d'agence personnalisé | R | C : `stamp.use` effectif et PDF. |
| T-DOC-06 | I, rôle système | R | C : utilisateur système, signature propre et cachet. |
| T-DOC-07 | I, attribution explicite à autre rôle puis rôle acteur | R | C : refus puis succès ; retrait de la dernière attribution refusé en HTTP 409. |
| T-DOC-08 | I, aucune attribution | R | C : 18 résolutions et PDF. |
| T-DOC-09 | I, acteur sans `stamp.use` | R | C : 403 français. |
| T-DOC-10 | I, cachet désactivé/révoqué | R | C : deux refus distincts. |
| T-DOC-11 | I, catégorie inactive | R | C : refus ciblé. |
| T-DOC-12 | I, version désactivée/révoquée | R | C : refus ciblé. |
| T-DOC-13 | I, liaison PROFORMA retirée | R | C : refus documentaire ciblé. |
| T-DOC-14 | I, agence retirée | R | C : refus agence ciblé. |
| T-DOC-15 | I, autre agence/concession | P | L : accès image inter-agences/inter-concessions refusé ; le nouveau résolveur refuse une liaison agence absente dans C. Pas de parcours métier inter-agences complet. |
| T-DOC-16 | I, 18 liaisons et règle | R | C : API puis `SELECT COUNT(*)=18`. |
| T-DOC-17 | I, catégorie/V1/attributions | R | C : API retourne les mêmes indicateurs que la résolution et la relecture MySQL. |
| T-DOC-18 | I, signature personnelle V1 | R | C : version/buffer et PDF ; L : remplacement versionné. |
| T-DOC-19 | I, signature révoquée | R | C : 409 ciblé ; L : signature inactive non réutilisée. |
| T-DOC-20 | I, PDF signé archivé | R | L : archive historique byte-identique après remplacement et inactivation de l'émetteur. |
| T-DOC-21 | I, pro forma brouillon | R | C : POST `/proformas/:id/issue`, archive v1, PDF relu avec deux images. |
| T-DOC-22 | I, type SALE_ORDER | P | C : résolution et PDF commun ; générateur bon de commande non exécuté. |
| T-DOC-23 | I, facture déjà émise fictive et facture SAV | R | C : reprise/PDF ; INT : facture SAV émise, PDF signé/cacheté et archive. |
| T-DOC-24 | I, paiements SAV/Magasin | R | INT : reçus PDF relus, snapshots des deux marques et archives. |
| T-DOC-25 | I, livraison prête | R | L : signature, PDF/archives/snapshot et rejeu. |
| T-DOC-26 | I, ordre de réparation | R | INT : PDF OR réel avec marques ; ce point d'entrée sert un PDF à la demande. |
| T-DOC-27 | I, demande interne | R | INT : PDF réel, deux images, contrôle RBAC/agence ; PDF à la demande. |
| T-DOC-28 | I, livraison interne | R | INT : PDF réel, deux images, refus inter-agence ; PDF à la demande. |
| T-DOC-29 | I, retour interne | R | INT : PDF réel, deux images, refus inter-agence ; PDF à la demande. |
| T-DOC-30 | I, type PARTS_QUOTATION | P | C : résolution/PDF commun ; générateur Devis Magasin non exécuté. |
| T-DOC-31 | I, commande fournisseur fictive | R | RCP : trois réceptions réelles, PDF/archives et stock/rejeu. |
| T-DOC-32 | I, type PARTS_PURCHASE_ORDER | P | C : résolution/PDF commun ; générateur commande pièces non exécuté. |
| T-DOC-33 | I, type PARTS_MOVEMENT | P | C : résolution/PDF commun ; générateur mouvement non exécuté. |
| T-DOC-34 | I, restitution atelier | R | INT : archive/PDF réel, snapshots, rejeu et refus cachet inactif. |
| T-DOC-35 | I, contrôle qualité | R | INT : archive/PDF réel, snapshots et refus avant transition. |
| T-DOC-36 | I, groupe SAV de trois véhicules | R | SAV : émission devis groupé, PDF et archive, trois OR. |
| T-DOC-37 | I, fiche de diagnostic atelier | R | INT : PDF réel, cachet inactif refusé puis PDF marqué ; PDF à la demande. |
| T-DOC-38 | I, type PARTS_INVENTORY | P | C : résolution/PDF commun ; générateur inventaire non exécuté. |
| T-DOC-39 | I, facture émise sans archive | R | C : POST `/invoices/:id/archive`, nouvelle archive officielle et PDF relu. |
| T-DOC-40 | I, même facture et même URL | R | C : second POST `created:false`, archive unique. |
| T-DOC-41 | I, avant/après reprise | R | C : comptes factures, paiements, trésorerie, écritures identiques. |
| T-DOC-42 | I, GED absent/hash faux | R | C : 410 fichier absent, 409 intégrité ; PDF non généré. |
| T-DOC-43 | I, backend Node 22/MySQL 8.4/GED isolé | P | C + RCP + SAV + L + INT : vrais PDF et archives ; pas de proxy/volumes VPS équivalents. |
| T-DOC-44 | I, bootstrap frais puis rejeu 185, état avec attributions vides | P | Bootstrap et rejeu 185/0 avertissement, C ; pas de restauration d'une copie historique représentative du VPS. |
| T-DOC-45 | I, refus variés | P | C : messages français et ciblés du résolveur ; erreurs de tous les générateurs et de l'archivage non injectées. |

Aucun scénario P ou N n'est compté comme réussite intégrale. Les états `FILE_MISSING` et `INTEGRITY_ERROR` sont reconnus par la route de reprise existante, mais n'ont pas fait l'objet d'une injection sur une archive officielle dans cette mission. Les tests standards ignorés ne sont pas retenus comme preuve : les tests conditionnels cités ont été exécutés avec leurs drapeaux et se sont achevés sans SKIP.

## D. Matrice des 18 documents

Toutes les lignes ont une **résolution S/C** réelle et un **PDF commun** avec deux images relu dans C. « Métier » signifie que le PDF propre au document a été produit ; l'archive est indiquée séparément. « À la demande » signifie qu'aucune archive canonique n'a été vérifiée à ce point d'entrée. « — » signifie non exécuté ; ce n'est pas un succès implicite.

| Document | Signature | Cachet | PDF / marques effectives | Archive | Résultat |
|---|---|---|---|---|---|
| Facture pro forma | V1 | V1 | Métier, 2 images | v1 | R |
| Bon de commande automobile | V1 | V1 | Commun, 2 images ; métier — | — | P |
| Facture | V1 | V1 | Métier, 2 images ; SAV émise | v2 | R |
| Reçu de paiement | V1 | V1 | Métier, 2 images | v1 | R |
| Procès-verbal de livraison | V1 | V1 | Métier PDF et snapshot | v2 | R |
| Ordre de réparation | V1 | V1 | Métier, marques | À la demande | R |
| Bon de demande interne de pièces | V1 | V1 | Métier, 2 images | À la demande | R |
| Bon de livraison interne de pièces | V1 | V1 | Métier, 2 images | À la demande | R |
| Bon de retour de pièces atelier | V1 | V1 | Métier, 2 images | À la demande | R |
| Devis Magasin | V1 | V1 | Commun, 2 images ; métier — | — | P |
| Bon de réception de pièces | V1 | V1 | Métier, marques résolues avant stock | v1 | R |
| Bon de commande de pièces | V1 | V1 | Commun, 2 images ; métier — | — | P |
| Bon de mouvement de pièces | V1 | V1 | Commun, 2 images ; métier — | — | P |
| Bon de restitution du véhicule | V1 | V1 | Métier, marques | v1 | R |
| Contrôle qualité atelier | V1 | V1 | Métier, marques | v1 | R |
| Devis SAV global en flotte | V1 | V1 | Métier, archive ; marques résolues | v1 | R |
| Fiche de diagnostic atelier | V1 | V1 | Métier, marques | À la demande | R |
| Rapport d'inventaire des pièces | V1 | V1 | Commun, 2 images ; métier — | — | P |

## E. Contrôles et fichiers modifiés

Le test C a terminé **1/1, zéro échec, zéro SKIP** ; il regroupe 18 contextes, PDF générés/relus, refus, API et reprise. La suite L a passé ses **11 sous-tests** ; LOT2 a passé **11/11** ; SAV et RCP ont passé **2/2** ; INT a passé **2/2**, tous sans SKIP. Les premières exécutions de C ont révélé une conversion booléenne MySQL du diagnostic et deux erreurs de fixture/clé d'archive ; elles ont été corrigées puis la suite a été rejouée. La première tentative commune avait trois échecs de garde de nom de base et d'assertion obsolète, corrigés puis rejoués. Backend : `npm run lint` et `npm run build` réussis sous Node 22. Frontend : `npm run lint` et build Vite production réussis ; un premier build sur l'ancien `dist` a échoué sur permission de suppression d'un artefact préexistant, puis le build en `/tmp` a réussi. `git diff --check` sans erreur.

Liste exhaustive des modifications :

| Fichier | Justification |
|---|---|
| `backend-node/src/modules/document-marks/document-mark-policy.service.ts` | DOC-01/03/04/05/07 : filtre commun et erreurs précises. |
| `backend-node/src/modules/document-marks/document-mark.routes.ts` | DOC-02/03 : métadonnées réellement utilisées dans la liste API et protection de la dernière attribution. |
| `backend-node/src/modules/deliveries/delivery.routes.ts` | DOC-03/08 : exception documentaire de livraison alignée sur le cas sans attribution. |
| `frontend/src/api/documentMarkHooks.ts`, `frontend/src/modules/settings/DocumentMarksSettings.tsx`, `frontend/src/modules/users/RoleManagementPanel.tsx` | DOC-02/03 : visibilité des conditions et sens des attributions supplémentaires. |
| `backend-node/test/signatures-cachets-correctif-mysql.integration.test.ts` | DOC-01 à DOC-10 : fixture, 18 contextes, PDF et archive. |
| `backend-node/test/document-marks-lot2.test.ts` | DOC-07 : assertion statique du nouveau diagnostic. |
| `backend-node/test/urgent-supplier-receipts-mysql.integration.test.ts`, `backend-node/test/sav-internal-stock-return-mysql.integration.test.ts` | DOC-07/08 : message « désactivé » précis, PDF réception relus et parcours documentaire SAV/Magasin sur l'isolat. |
| `backend-node/test/urgent-sav-three-vehicle-quote-mysql.integration.test.ts`, `backend-node/test/urgent-supplier-receipts-mysql.integration.test.ts` | DOC-10 : garde autorisant le nom explicite de la nouvelle base isolée. |
| Ce rapport et `guide-deploiement-verification-vps.md` | DOC-01 à DOC-10 : preuves, réserves et procédure. |

Les notifications, calculs, workflows métier, règles financières/comptables, migrations historiques et données VPS n'ont pas été modifiés. Les seuls fichiers partagés avec d'autres modules sont le résolveur, l'API des marques et la route de livraison ; la pro forma, la facture, la réception, le SAV et LOT13 ont couvert leurs non-régressions ciblées. Aucun commit, push, déploiement, redémarrage ou suppression de conteneur ; les conteneurs existants ont seulement été inventoriés et utilisés pour exécuter des tests sur une **nouvelle base** et un GED temporaire.

## F. Réserves réelles et action restante

1. **Cause exacte du refus VPS inconnue.** Il manque les valeurs de règle/cachet/catégorie/version, la table cachet–rôle, les permissions effectives de Hermes et les états GED. Impact : l'émission peut encore être refusée légitimement. Les tests locaux démontrent et corrigent le défaut de liste vide ; appliquer les commandes en lecture seule du guide et vérifier après déploiement.
2. **Qualification métier des 18 générateurs incomplète.** Les 18 types sont passés par le résolveur et le PDF commun ; 13 types ont en plus un point d'entrée métier exécuté. Les cinq autres sont le bon de commande automobile, le devis Magasin, le bon de commande de pièces, le bon de mouvement de pièces et le rapport d'inventaire des pièces. Impact : une exception propre à l'un de ces générateurs reste possible. Leurs tests dédiés avec fixtures représentatives sont requis avant de déclarer les 18 parcours entièrement qualifiés.
3. **Deux factures VPS et émetteur historique.** Le mécanisme de reprise signe avec l'acteur courant si l'archive manque ; la base isolée prouve l'idempotence et l'absence d'effet financier, mais pas l'identité du signataire original des deux factures. Il manque leur audit `issued`, leur état d'archive et les métadonnées des marques. Ne lancer la reprise que pour `MISSING_RECORD` avec émetteur établi et compte correspondant ; sinon préserver l'état et instruire la preuve documentaire, sans signature rétroactive arbitraire.
4. **Parité du stockage et historique VPS.** Aucun volume ni dump réel n'a été fourni ; l'isolat frais est au niveau 185 mais n'est pas une copie de la base historique. Le guide vérifie fichiers et empreintes dans le conteneur de production sans exposer leur contenu. Aucun défaut de volume n'est affirmé.

La correction est prête pour déploiement contrôlé et vérification documentaire **locale au VPS** ; son succès VPS et la clôture complète des 45 scénarios ne sont pas déclarés.
