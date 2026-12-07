# Cahier de recette fonctionnelle de l’ERP LCA

**Objet :** permettre au responsable du projet de contrôler personnellement l’ERP avec des données fictives. Aucun scénario ci-dessous n’a été exécuté. Tous portent le statut initial **À tester**. Le cahier couvre les modules recensés ainsi que les circuits transversaux ; le responsable du projet renseignera les résultats lors de sa recette.

**Statuts autorisés :** À tester · Conforme · Non conforme · Bloqué · Non applicable.

Pour chaque scénario, compléter après réalisation : **résultat constaté**, **statut de recette** et **observations**. Ne renseigner aucune donnée réelle dans ce cahier.

## 1. Accès et périmètre

### REC-ACC-001 — Connexion et deuxième facteur

| Champ | Valeur |
| --- | --- |
| Module et fonction | Accès ; connexion et authentification à deux facteurs |
| Objectif | Vérifier qu’un utilisateur habilité ouvre une session dans son agence autorisée. |
| Permissions | Compte actif et rôles attribués ; les permissions de navigation dépendent du profil. |
| Préconditions | Compte fictif, mot de passe de recette, dispositif TOTP configuré si exigé. |
| Données fictives | `utilisateur.recette@example.invalid` ; code temporaire du compte de recette. |
| Chemin | Page **Connexion**, puis éventuelle étape 2FA. |
| Étapes | 1. Saisir l’adresse et le mot de passe. 2. Cliquer sur **Se connecter**. 3. Si demandé, saisir le code 2FA. 4. Vérifier l’agence active et les menus autorisés. |
| Résultat attendu | Tableau de bord ouvert ; aucune ressource d’une autre agence affichée. |
| Conséquences dans les autres modules | Les menus et actions visibles reflètent les permissions de la session. |
| Points à contrôler | Identité, agence active, présence du tableau de bord, absence de menus non autorisés. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

### REC-ACC-002 — Changement d’agence active

| Champ | Valeur |
| --- | --- |
| Module et fonction | Navigation ; sélection de l’agence active |
| Objectif | Vérifier que données et permissions suivent l’agence choisie. |
| Permissions | Compte fictif affecté à deux agences, avec des permissions distinctes. |
| Préconditions | REC-ACC-001 réussi ; deux agences de recette disponibles. |
| Données fictives | Agences fictives A et B ; une fiche propre à chaque agence. |
| Chemin | Sélecteur d’agence dans l’en-tête. |
| Étapes | 1. Noter l’agence et les menus visibles. 2. Choisir l’autre agence autorisée. 3. Rechercher la fiche de chaque agence. 4. Revenir à la première agence. |
| Résultat attendu | Le contexte actif change ; les listes et actions suivent les habilitations de chaque agence. |
| Conséquences dans les autres modules | Les écrans commerciaux, RH, financiers et documentaires utilisent le nouveau contexte. |
| Points à contrôler | Nom d’agence, absence de fuite inter-agences, visibilité des actions selon OWN ou AGENCY. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

## 2. Cotisations et rémunérations

### REC-RH-001 — Créer une cotisation patronale fixe

| Champ | Valeur |
| --- | --- |
| Module et fonction | RH & Administration ; Configuration salariale → Cotisations |
| Objectif | Vérifier la séparation du montant calculé et de sa répartition. |
| Permissions | `hr.contribution.manage` avec périmètre AGENCY. |
| Préconditions | Agence active et concession de recette configurées. |
| Données fictives | « Cotisation recette employeur », montant fixe 25 000 FCFA, mensuelle, employeur 100 %. |
| Chemin | RH & Administration → Configuration salariale → Cotisations. |
| Étapes | 1. Renseigner l’intitulé. 2. Choisir **Montant fixe** et 25 000 FCFA. 3. Choisir **Mensuelle**. 4. Choisir **À la charge de l’employeur**. 5. Contrôler l’aperçu. 6. Cliquer sur **Ajouter la cotisation**. |
| Résultat attendu | Référentiel actif, part salariale 0 %, part patronale 100 %. |
| Conséquences dans les autres modules | Le référentiel peut être affecté à un employé de la concession. |
| Points à contrôler | Code généré, montant, périodicité, parts et absence de rémunération créée par cette seule étape. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

### REC-RH-002 — Affecter la cotisation en utilisant le défaut

| Champ | Valeur |
| --- | --- |
| Module et fonction | RH & Administration ; Personnel → Dossier employé → Cotisations affectées |
| Objectif | Vérifier qu’une affectation par défaut reprend le référentiel. |
| Permissions | `hr.contribution.view` et `hr.contribution.assign` ; écriture AGENCY. |
| Préconditions | REC-RH-001 ; employé fictif actif de l’agence. |
| Données fictives | Employé « Employé Recette A » ; date de début applicable au mois testé. |
| Chemin | RH & Administration → Personnel → dossier de l’employé → Cotisations affectées. |
| Étapes | 1. Sélectionner la cotisation. 2. Contrôler l’aperçu et la mention du défaut. 3. Renseigner le début d’application. 4. Cliquer sur **Affecter la cotisation**. |
| Résultat attendu | Affectation en cours, configuration par défaut, 0 % salarié et 100 % employeur. |
| Conséquences dans les autres modules | La prochaine préparation salariale peut calculer la charge patronale. |
| Points à contrôler | Présence dans la liste, période d’application, badge, absence de doublon actif. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

### REC-RH-003 — Préparer la rémunération avec cotisation patronale

| Champ | Valeur |
| --- | --- |
| Module et fonction | RH & Administration ; Salaires et rémunérations → Salaires des employés → Rémunérations par période |
| Objectif | Vérifier que la part patronale n’est pas déduite du net. |
| Permissions | `hr.salary.view`, `hr.remuneration.prepare` et droit de consultation correspondant. |
| Préconditions | REC-RH-002 ; contrat actif et salaire applicable ; aucune autre retenue ; prime fictive de 50 000 FCFA approuvée. |
| Données fictives | Salaire de base 400 000 FCFA ; prime 50 000 FCFA ; cotisation patronale 25 000 FCFA. |
| Chemin | RH & Administration → Salaires et rémunérations → Salaires des employés → Rémunérations par période. |
| Étapes | 1. Sélectionner une date du mois voulu dans **Période**. 2. Sélectionner l’employé. 3. Cliquer sur **Préparer la période**. 4. Rechercher la rémunération préparée. |
| Résultat attendu | Brut 450 000 FCFA, cotisations salariales 0 FCFA, charges patronales 25 000 FCFA, net 450 000 FCFA. |
| Conséquences dans les autres modules | Un instantané de rémunération est créé ; les étapes de validation et financement restent distinctes. |
| Points à contrôler | Période mensuelle, montants, signe de chaque colonne, absence de `−0 FCFA`, historique. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

### REC-RH-004 — Annuler puis supprimer une affectation

| Champ | Valeur |
| --- | --- |
| Module et fonction | RH & Administration ; dossier employé → Cotisations affectées |
| Objectif | Vérifier le cycle **En cours → Annulée → supprimée de la liste**. |
| Permissions | `hr.contribution.assign` avec périmètre AGENCY. |
| Préconditions | REC-RH-002 ; conserver la rémunération de REC-RH-003 comme référence historique. |
| Données fictives | Affectation de l’employé Recette A. |
| Chemin | RH & Administration → Personnel → dossier employé → Cotisations affectées. |
| Étapes | 1. Vérifier que **Annuler** est visible à côté de **Répartition** et que **Supprimer** ne l’est pas. 2. Cliquer sur **Annuler** et confirmer. 3. Vérifier le badge **Annulée**. 4. Cliquer sur **Supprimer** et confirmer. 5. Actualiser la liste. |
| Résultat attendu | L’affectation disparaît de la liste opérationnelle ; elle ne participe plus aux nouvelles préparations. |
| Conséquences dans les autres modules | La rémunération déjà préparée et son instantané restent conservés ; le référentiel général demeure actif. |
| Points à contrôler | Actions selon statut, confirmation, disparition de la liste, pagination et rémunération historique intacte. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

### REC-RH-005 — Réaffecter après annulation

| Champ | Valeur |
| --- | --- |
| Module et fonction | RH & Administration ; dossier employé → Cotisations affectées |
| Objectif | Vérifier qu’une ancienne affectation annulée ou supprimée ne bloque pas la nouvelle. |
| Permissions | `hr.contribution.assign` avec périmètre AGENCY. |
| Préconditions | REC-RH-004 ; référentiel encore actif. |
| Données fictives | Même employé, même cotisation, nouvelle affectation avec paramètres actuels. |
| Chemin | RH & Administration → Personnel → dossier employé → Cotisations affectées. |
| Étapes | 1. Sélectionner la cotisation. 2. Vérifier sa répartition actuelle. 3. Renseigner une date d’effet admissible. 4. Cliquer sur **Affecter la cotisation**. |
| Résultat attendu | Nouvelle affectation en cours ; une seconde affectation active chevauchante est refusée. |
| Conséquences dans les autres modules | Seules les futures préparations admissibles utilisent la nouvelle affectation. |
| Points à contrôler | Nouvelle ligne, parts actuelles, blocage du doublon et ancien instantané inchangé. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

## 3. Rapprochement bancaire

Les montants et références ci-dessous sont fictifs. Préparer un compte bancaire actif, des mouvements de trésorerie de même compte et des fichiers de recette ne contenant aucune donnée réelle. Les opérations de cette section ne créent pas les mouvements ERP à rapprocher.

### REC-BAN-001 — Profil d’import et aperçu d’un relevé

| Champ | Valeur |
| --- | --- |
| Module et fonction | Comptabilité & Trésorerie ; Rapprochement bancaire → Profils d’import et Importer |
| Objectif | Vérifier qu’un profil validé et l’ordre des dates approprié produisent un aperçu exploitable sans créer encore de relevé. |
| Permissions | `treasury.reconciliation.view`, `treasury.reconciliation.profile.manage`, `treasury.reconciliation.import` ; agence habilitée. |
| Préconditions | Compte de type Banque actif ; fichier CSV fictif avec dates, références, libellés, crédits et débits. |
| Données fictives | Compte « Banque Recette A » ; CSV de 100 000 FCFA au crédit et 30 000 FCFA au débit ; dates au format JJ/MM/AAAA. |
| Chemin | Comptabilité & Trésorerie → Rapprochement bancaire → **Profils d’import**, puis **Importer**. |
| Étapes | 1. Créer un profil adapté au CSV et le valider. 2. Ouvrir **Importer**, choisir le compte et le profil. 3. Choisir **Jour / mois / année** si l’ordre est ambigu. 4. Sélectionner le fichier et cliquer sur **Analyser et prévisualiser**. 5. Comparer chaque colonne et total au fichier source. |
| Résultat attendu | Aperçu cohérent ; aucun nouveau relevé dans la liste avant confirmation ; les anomalies bloquantes sont visibles. |
| Conséquences dans les autres modules | Aucun mouvement de trésorerie ni écriture comptable créé par la seule prévisualisation. |
| Points à contrôler | Compte choisi, devise, période, date d’opération, signe débit/crédit, référence, totaux et absence de relevé métier. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

### REC-BAN-002 — Reconnaissance OCR, correction et refus

| Champ | Valeur |
| --- | --- |
| Module et fonction | Comptabilité & Trésorerie ; import PDF numérisé ou image et décision sur le relevé |
| Objectif | Vérifier que l’utilisateur contrôle les données reconnues avant confirmation, puis peut refuser un relevé en brouillon avec motif. |
| Permissions | `treasury.reconciliation.import`, `treasury.reconciliation.validate_import`, consultation du compte dans l’agence. |
| Préconditions | Composants OCR disponibles selon le diagnostic affiché ; compte bancaire actif ; document fictif lisible. |
| Données fictives | PDF numérisé ou image de recette : crédit 80 000 FCFA, débit 20 000 FCFA ; une date volontairement ambiguë. |
| Chemin | Comptabilité & Trésorerie → Rapprochement bancaire → **Importer** ; puis **Relevés**. |
| Étapes | 1. Importer le document fictif et analyser l’aperçu. 2. Contrôler les candidats OCR, dates, montants et totaux contre l’original. 3. Corriger les champs proposés par l’écran, puis confirmer le relevé si toutes les anomalies bloquantes sont levées. 4. Ouvrir le brouillon et cliquer sur **Rejeter** avec un motif de recette. |
| Résultat attendu | Le brouillon reflète les données corrigées ; le refus et son motif apparaissent dans l’historique ; aucune opération bancaire incertaine n’est acceptée silencieusement. |
| Conséquences dans les autres modules | Aucun mouvement de trésorerie ni écriture comptable créé automatiquement. |
| Points à contrôler | Document source, corrections OCR, statut, motif, historique et absence de rapprochement sur un relevé refusé. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

### REC-BAN-003 — Rapprochement simple et annulation

| Champ | Valeur |
| --- | --- |
| Module et fonction | Comptabilité & Trésorerie ; opération bancaire → Candidats → Rapprocher |
| Objectif | Lier explicitement une ligne bancaire à un mouvement de trésorerie compatible, puis annuler ce lien sans modifier le mouvement. |
| Permissions | `treasury.reconciliation.view`, `treasury.reconciliation.reconcile`, `treasury.reconciliation.cancel`. |
| Préconditions | Relevé fictif validé ; mouvement bancaire ERP non rapproché sur le même compte et dans l’agence autorisée. |
| Données fictives | Crédit bancaire 100 000 FCFA ; encaissement ERP 100 000 FCFA. |
| Chemin | Comptabilité & Trésorerie → Rapprochement bancaire → **Relevés et opérations** → **Opérations et écarts** → **Candidats**. |
| Étapes | 1. Sélectionner le relevé validé. 2. Sur la ligne de 100 000 FCFA, ouvrir **Candidats**. 3. Vérifier compte, sens, montant, date et référence ; cliquer sur **Rapprocher**. 4. Contrôler l’état de la ligne. 5. Cliquer sur **Annuler** et renseigner le motif demandé. |
| Résultat attendu | Ligne rapprochée après validation ; lien libéré après annulation ; mouvement ERP toujours présent et de nouveau disponible. |
| Conséquences dans les autres modules | Le mouvement de trésorerie conserve son montant et son historique ; aucune écriture inverse n’est créée par cette annulation du lien. |
| Points à contrôler | Identité du mouvement, état et reste avant/après annulation, motif et historique ; recherche en cours, liste de candidats, message sans candidat et erreur distincte. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

**Contrôle documentaire associé :** depuis **Relevés et opérations**, ouvrir **Rapprochement PDF** sur le relevé validé. Contrôler les huit colonnes, les totaux, les états et les dates au format français, la date de valeur absente, les en-têtes répétés sur plusieurs pages et l’absence de solde interne historique inventé.

### REC-BAN-004 — Groupe de deux lignes bancaires

| Champ | Valeur |
| --- | --- |
| Module et fonction | Comptabilité & Trésorerie ; Rapprochements groupés et allocations partielles |
| Objectif | Répartir deux crédits bancaires sur un encaissement ERP commun sans surallocation. |
| Permissions | `treasury.reconciliation.view`, `treasury.reconciliation.reconcile`. |
| Préconditions | Relevé validé et encaissement ERP non rapproché du même compte. |
| Données fictives | Lignes bancaires de 60 000 et 40 000 FCFA ; encaissement ERP de 100 000 FCFA. |
| Chemin | Comptabilité & Trésorerie → Rapprochement bancaire → **Rapprochements groupés** → **Préparer**. |
| Étapes | 1. Ajouter une allocation de 60 000 FCFA entre la première ligne et le mouvement. 2. Ajouter une allocation de 40 000 FCFA entre la seconde ligne et le même mouvement. 3. Cliquer sur **Valider le groupe**. 4. Ouvrir **Historique des rapprochements groupés**. |
| Résultat attendu | Total alloué 100 000 FCFA ; reste nul sur chaque ligne et sur le mouvement ; groupe traçable. |
| Conséquences dans les autres modules | Le mouvement de trésorerie reste unique ; le groupe ne duplique ni l’encaissement ni la pièce comptable. |
| Points à contrôler | Identifiants des deux lignes, montants alloués, total et refus d’une tentative dépassant le montant disponible. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

### REC-BAN-005 — Allocation partielle et montant restant

| Champ | Valeur |
| --- | --- |
| Module et fonction | Comptabilité & Trésorerie ; allocation partielle d’une ligne bancaire |
| Objectif | Vérifier qu’une allocation inférieure au montant bancaire laisse un reste visible et réutilisable. |
| Permissions | `treasury.reconciliation.view`, `treasury.reconciliation.reconcile`. |
| Préconditions | Relevé validé ; mouvement ERP compatible et non rapproché. |
| Données fictives | Crédit bancaire 100 000 FCFA ; encaissement ERP 40 000 FCFA. |
| Chemin | Comptabilité & Trésorerie → Rapprochement bancaire → **Rapprochements groupés** → **Préparer**. |
| Étapes | 1. Saisir l’identifiant de la ligne bancaire et sélectionner le mouvement de 40 000 FCFA. 2. Renseigner **Montant alloué** à 40 000 FCFA. 3. Cliquer sur **Valider le groupe**. 4. Relire l’état de la ligne et la liste des mouvements non rapprochés. |
| Résultat attendu | Ligne indiquée comme affectée pour 40 000 FCFA, avec 60 000 FCFA restant ; aucun dépassement autorisé. |
| Conséquences dans les autres modules | Le mouvement ERP existant reste inchangé en montant ; son solde à rapprocher est diminué. |
| Points à contrôler | Alloué 40 000 FCFA, reste 60 000 FCFA, absence de mouvement supplémentaire. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

### REC-BAN-006 — Annulation, suppression éligible et réimportation

| Champ | Valeur |
| --- | --- |
| Module et fonction | Comptabilité & Trésorerie ; cycle d’un relevé et consultation de son archive |
| Objectif | Vérifier le retrait opérationnel d’un relevé éligible et la possibilité de réimporter le même fichier sans perdre l’audit. |
| Permissions | `treasury.reconciliation.view`, `treasury.reconciliation.import`, `treasury.reconciliation.validate_import`. |
| Préconditions | Relevé fictif en brouillon ou validé, sans rapprochement ni allocation actif ; fichier source conservé. |
| Données fictives | Fichier `releve-recette-banque-a.csv` sans données réelles ; motif « Correction du relevé de recette ». |
| Chemin | Comptabilité & Trésorerie → Rapprochement bancaire → **Relevés et opérations** → **Relevés** puis **Opérations et écarts**. |
| Étapes | 1. Sélectionner le relevé et ouvrir **Historique du relevé**. 2. Cliquer sur **Annuler le relevé** et saisir le motif. 3. Vérifier que **Supprimer** n’apparaît que si le relevé est éligible. 4. Confirmer la suppression, puis réimporter le même fichier. |
| Résultat attendu | Ancien relevé absent de la liste opérationnelle ; archive et audit conservés ; nouveau relevé distinct après réimportation admissible. |
| Conséquences dans les autres modules | Les mouvements de trésorerie et écritures comptables antérieurs ne sont pas supprimés. |
| Points à contrôler | Motif, statut, absence de liens actifs, confirmation, liste, historique et nouvel identifiant. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

## 4. Paramètres de trésorerie

### REC-TRE-001 — Créer et désactiver un compte financier

| Champ | Valeur |
| --- | --- |
| Module et fonction | Comptabilité & Trésorerie ; Paramétrage de la trésorerie → Comptes financiers |
| Objectif | Vérifier la création d’un compte sans solde d’ouverture, puis sa désactivation sans perte de l’historique. |
| Permissions | `treasury.account.manage` avec périmètre AGENCY. |
| Préconditions | Agence fictive autorisée ; aucun compte de même nom dans l’agence. |
| Données fictives | Nom « Banque Recette A », type Banque, agence A, description « Compte de qualification ». |
| Chemin | Comptabilité & Trésorerie → Paramétrage de la trésorerie → **Comptes financiers**. |
| Étapes | 1. Cliquer sur **Configurer**. 2. Renseigner nom, type, agence et description. 3. Cliquer sur **Créer**. 4. Repérer le code et le solde indicatif. 5. Cliquer sur **Désactiver**, lire les conséquences et confirmer. |
| Résultat attendu | Compte créé puis marqué **Inactif** ; aucun solde d’ouverture créé ; l’historique reste visible. |
| Conséquences dans les autres modules | Le compte inactif n’est plus proposé pour de nouvelles opérations ; les mouvements antérieurs ne sont pas annulés. |
| Points à contrôler | Code généré, rattachement, devise, solde initial, état et absence de bouton de modification d’une caisse opérationnelle. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

### REC-TRE-002 — Créer une catégorie de trésorerie

| Champ | Valeur |
| --- | --- |
| Module et fonction | Comptabilité & Trésorerie ; Paramétrage de la trésorerie → Catégories |
| Objectif | Vérifier qu’une catégorie classe les futures opérations selon un sens autorisé. |
| Permissions | `treasury.category.manage` avec périmètre AGENCY. |
| Préconditions | Agence active autorisée ; catégorie fictive non encore enregistrée. |
| Données fictives | « Encaissement de recette », sens Entrées, description « Qualification fonctionnelle ». |
| Chemin | Comptabilité & Trésorerie → Paramétrage de la trésorerie → **Catégories**. |
| Étapes | 1. Cliquer sur **Ajouter**. 2. Renseigner nom, sens et description. 3. Enregistrer. 4. Rechercher la catégorie, consulter son code, son état et son nombre d’utilisations. 5. Vérifier sa disponibilité pour une entrée de trésorerie fictive. |
| Résultat attendu | Catégorie active proposée pour une entrée compatible ; aucune opération financière créée par sa seule configuration. |
| Conséquences dans les autres modules | La catégorie peut classer les futures entrées ; un sens incompatible ne doit pas être proposé pour une sortie. |
| Points à contrôler | Code, nom, sens, état, compteur et absence de mouvement créé. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

### REC-TRE-003 — Associer et activer un flux automatique

| Champ | Valeur |
| --- | --- |
| Module et fonction | Comptabilité & Trésorerie ; Paramétrage de la trésorerie → Flux automatiques |
| Objectif | Vérifier la correspondance agence, moyen de paiement et compte compatible, puis l’activation explicite de l’intégration. |
| Permissions | `treasury.account.manage` avec périmètre AGENCY. |
| Préconditions | Compte financier fictif actif dans l’agence, moyen de paiement déjà configuré et autorisé. |
| Données fictives | Agence A ; moyen de paiement bancaire de recette ; compte Banque Recette A. |
| Chemin | Comptabilité & Trésorerie → Paramétrage de la trésorerie → **Flux automatiques**. |
| Étapes | 1. Noter l’état initial de l’intégration. 2. Choisir l’agence, le moyen de paiement et le compte compatible. 3. Cliquer sur **Enregistrer**. 4. Contrôler la ligne de correspondance. 5. Cliquer sur **Activer explicitement** si l’intégration était inactive. |
| Résultat attendu | Correspondance enregistrée, état **Intégration active** après activation et aucune entrée financière créée par le paramétrage. |
| Conséquences dans les autres modules | Les paiements futurs admissibles peuvent utiliser le compte configuré ; les mouvements antérieurs restent intacts. |
| Points à contrôler | Agence, type de compte compatible, compte actif, état de l’intégration et absence de doublon de mouvement. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

## 5. Showroom et essais routiers

### REC-SHO-001 — Accueillir et affecter un visiteur

| Champ | Valeur |
| --- | --- |
| Module et fonction | Showroom & Réception ; file d’accueil, création et affectation |
| Objectif | Vérifier l’accueil d’une visite distincte, son affichage dans la file et la notification du conseiller affecté. |
| Permissions | `showroom.view`, `showroom.visitor.create`, `showroom.assign` dans l’agence de recette. |
| Préconditions | Agence fictive, conseiller commercial actif et véhicule disponible. |
| Données fictives | « Visiteur Recette A », téléphone fictif, motif de visite et véhicule de recette. |
| Chemin | Showroom & Réception → **Enregistrer un visiteur**. |
| Étapes | 1. Choisir l’agence et saisir le nom, téléphone, motif et véhicule. 2. Examiner les correspondances clients, prospects et visites du jour ; rattacher une fiche existante si approprié. 3. Cliquer sur **Ajouter à la file**. 4. Dans **Tableau**, sélectionner le conseiller avec **Affecter le conseiller**. 5. Rechercher la visite en vue **Liste**. |
| Résultat attendu | Nouvelle visite **En Attente**, puis **Affecté** ; conseiller affiché et notification émise. |
| Conséquences dans les autres modules | Aucune vente ni facture créée ; une fiche client ou prospect préexistante reste liée si sélectionnée. |
| Points à contrôler | Agence, doublon éventuel, numéro de file, statut, conseiller, notification et recherche par nom ou téléphone. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

### REC-SHO-002 — Prendre en charge puis créer un prospect

| Champ | Valeur |
| --- | --- |
| Module et fonction | Showroom & Réception ; prise en charge et transfert CRM |
| Objectif | Vérifier le passage en entretien, la clôture, puis la création explicite d’un prospect sans créer de vente. |
| Permissions | `showroom.status.update`, `showroom.visitor.update` et consultation de la visite. |
| Préconditions | REC-SHO-001 ; véhicule de recette disponible ; visite sans prospect déjà lié. |
| Données fictives | Visiteur Recette A, véhicule de recette, projet « Modèle Recette ». |
| Chemin | Showroom & Réception → visite affectée → **Prendre en charge** → **Clôturer** → **Créer le prospect CRM**. |
| Étapes | 1. Ouvrir **Prendre en charge** et choisir un véhicule disponible dans l’agence. 2. Cliquer sur **Enregistrer** et vérifier le statut **En Entretien**. 3. Dans les actions secondaires, cliquer sur **Clôturer**, choisir le résultat commercial et confirmer. 4. Sur la visite **Terminée** sans prospect lié, cliquer sur **Créer le prospect CRM**. 5. Rechercher le numéro obtenu dans le CRM. |
| Résultat attendu | Visite **Terminée** ; prospect et opportunité CRM créés une seule fois et liés ; aucune vente implicite. |
| Conséquences dans les autres modules | Le CRM reçoit le prospect ; les devis et ventes restent à effectuer dans leurs circuits. |
| Points à contrôler | Agence, véhicule, statut, numéro de prospect, absence de doublon et absence de facture. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

### REC-SHO-003 — Planifier, lancer et clôturer un essai

| Champ | Valeur |
| --- | --- |
| Module et fonction | Showroom & Réception ; essai routier et retour du véhicule |
| Objectif | Vérifier la réservation, le départ, le retour kilométrique et les documents de visite. |
| Permissions | `showroom.visitor.update`, `showroom.status.update`, `showroom.view` dans l’agence autorisée. |
| Préconditions | Visite **En Entretien**, véhicule disponible non réservé et conducteur fictif autorisé. |
| Données fictives | Durée 30 minutes, permis fictif, kilométrage de départ 12 000 km, retour 12 015 km. |
| Chemin | Showroom & Réception → visite → **Planifier un essai** → **Lancer l’essai** → **Clôturer**. |
| Étapes | 1. Choisir véhicule, conseiller, date et heure, durée et permis. 2. Cliquer sur **Réserver l’essai**. 3. Ouvrir **Voir le détail** et vérifier le créneau ; reprogrammer si nécessaire. 4. Cliquer sur **Lancer l’essai** au départ. 5. Au retour, cliquer sur **Clôturer**, saisir 12 015 km et confirmer. 6. Ouvrir les PDF de visite et d’essai. |
| Résultat attendu | Essai planifié, puis en cours, puis terminé ; kilométrage et durée réels enregistrés ; visite terminée. |
| Conséquences dans les autres modules | Véhicule réservé pendant l’essai, puis libéré conformément au circuit ; aucune vente ou livraison créée automatiquement. |
| Points à contrôler | Indisponibilité pour un second essai, heures prévues et réelles, kilométrage cohérent, statut et contenu des PDF. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

## 6. Prestataires et contrats

### REC-RH-006 — Créer un prestataire et contrôler les doublons

| Champ | Valeur |
| --- | --- |
| Module et fonction | RH & Administration ; Personnel → Dossier prestataire |
| Objectif | Vérifier l’identité, le rattachement initial, la recherche de doublons et l’absence de création implicite d’une rémunération. |
| Permissions | Permissions de consultation et de gestion des prestataires dans l’agence de recette. |
| Préconditions | Agence fictive active ; aucune rémunération préparée pour l’identité de recette. |
| Données fictives | Personne physique « Prestataire Recette A », service « Transport de recette », téléphone fictif. |
| Chemin | RH & Administration → Personnel → **Nouveau prestataire**. |
| Étapes | 1. Choisir personne physique et agence initiale. 2. Renseigner prénom, nom et nature des services. 3. Cliquer sur **Rechercher** dans **Contrôle des doublons** et examiner les identités proposées. 4. Si aucune identité identique n’existe, cliquer sur **Créer le prestataire**. 5. Ouvrir le dossier et imprimer la fiche si autorisé. |
| Résultat attendu | Prestataire identifié par un code, rattaché à l’agence, sans contrat salarié ni rémunération créée automatiquement. |
| Conséquences dans les autres modules | Le prestataire devient sélectionnable pour les contrats de prestation admissibles ; aucune écriture comptable créée. |
| Points à contrôler | Nom, service, agence, statut, code, résultat du contrôle des doublons et liste des rémunérations. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

### REC-RH-007 — Attribuer et activer un contrat prestataire

| Champ | Valeur |
| --- | --- |
| Module et fonction | RH & Administration ; Personnel → Dossier prestataire → Contrats prestataires |
| Objectif | Vérifier qu’un modèle actif produit un contrat individuel en brouillon, avec durée et exigences documentaires, puis une activation contrôlée. |
| Permissions | `hr.provider.contract.view`, `hr.provider.contract.manage` ; permissions GED si des pièces sont exigées. |
| Préconditions | REC-RH-006 ; rattachement agence actif ; modèle de contrat prestataire configuré dans Paramètres Concession. |
| Données fictives | Service « Transport de recette », début 06/12/2026, montant fictif 100 000 FCFA par période ; pièces fictives si le modèle en exige. |
| Chemin | RH & Administration → Personnel → dossier du prestataire → **Contrats prestataires** → **Attribuer un contrat**. |
| Étapes | 1. Choisir agence contractante et modèle actif. 2. Renseigner date de début, objet et montant. 3. Lire la fin calculée, les modalités et les exigences documentaires. 4. Cliquer sur **Créer le brouillon**. 5. Déposer les documents exigés si nécessaire. 6. Cliquer sur **Activer**, puis ouvrir **Détails et historique**. |
| Résultat attendu | Contrat créé en **Brouillon**, puis **Actif** si toutes les conditions sont satisfaites ; paramètres du modèle conservés dans l’instantané du contrat. |
| Conséquences dans les autres modules | Le contrat devient une source admissible pour les prestations futures ; aucun paiement n’est créé par l’activation. |
| Points à contrôler | Agence, référence, dates, mode de rémunération, montant, échéancier, pièces, statut et historique. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

## 7. Personnel salarié

### REC-RH-008 — Créer un dossier employé et contrôler la confidentialité de sa fiche

| Champ | Valeur |
| --- | --- |
| Module et fonction | RH & Administration ; Personnel → Nouvel employé et Dossier employé |
| Objectif | Vérifier la création d’un dossier RH sans compte ERP implicite, puis les modes de fiche PDF selon les permissions. |
| Permissions | `hr.employees.manage`, `hr.employees.view` ; `hr.salary.view` seulement pour la fiche complète confidentielle. |
| Préconditions | Agence fictive active et identité de recette non encore enregistrée. |
| Données fictives | « Employé Recette B », embauche le 06/12/2026, fonction « Conseiller de recette ». |
| Chemin | RH & Administration → Personnel → **Nouvel employé** ; puis **Dossier employé**. |
| Étapes | 1. Renseigner prénom, nom, date d’embauche, agence et fonction. 2. Enregistrer. 3. Ouvrir le dossier et noter le matricule et le statut. 4. Prévisualiser **Fiche standard**. 5. Avec un compte habilité `hr.salary.view`, choisir **Fiche complète (confidentielle)** et vérifier que ce choix est absent d’un compte non habilité. |
| Résultat attendu | Dossier actif avec matricule ; aucun compte ERP créé ; fiche standard disponible et fiche complète réservée aux droits salariaux. |
| Conséquences dans les autres modules | Le dossier peut recevoir contrat, salaire, primes et cotisations selon droits ; aucune paie préparée par la création seule. |
| Points à contrôler | Identité, agence, matricule, absence de compte ERP, droits du PDF et contenu de la fiche. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

### REC-RH-009 — Attribuer et activer un contrat salarié

| Champ | Valeur |
| --- | --- |
| Module et fonction | RH & Administration ; Personnel → Dossier employé → Contrats |
| Objectif | Vérifier la distinction entre type de contrat, brouillon individuel, activation et salaire applicable. |
| Permissions | `hr.contract.view`, `hr.contract.manage`, `ged.upload` si pièces à joindre. |
| Préconditions | REC-RH-008 ; type de contrat actif dans Paramètres Concession → Contrats. |
| Données fictives | Type de contrat fictif « CDI Recette », début le 06/12/2026 ; document justificatif fictif si demandé. |
| Chemin | RH & Administration → Personnel → dossier de l’employé → **Contrats** → **Attribuer un contrat**. |
| Étapes | 1. Choisir le type actif et la date de début. 2. Lire la date de fin calculée. 3. Cliquer sur **Créer**. 4. Vérifier le statut **Brouillon**. 5. Joindre les pièces applicables dans **GED contrat**, puis cliquer sur **Activer**. 6. Vérifier le statut et l’historique du dossier. |
| Résultat attendu | Contrat individuel **Actif** après activation ; le référentiel reste inchangé ; aucun salaire créé dans le formulaire de contrat. |
| Conséquences dans les autres modules | Le contrat actif peut satisfaire un prérequis de préparation salariale ; le salaire se gère séparément dans l’historique salarial. |
| Points à contrôler | Référence, modèle, dates, statut, documents et absence de rémunération préparée automatiquement. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

## 8. Rémunérations et budgets

### REC-RH-010 — Constater, valider et financer une prestation

| Champ | Valeur |
| --- | --- |
| Module et fonction | RH & Administration ; Salaires et rémunérations → Rémunérations des prestataires |
| Objectif | Vérifier la distinction entre constatation, validation, demande financière et décaissement. |
| Permissions | `hr.provider.remuneration.view`, `hr.provider.remuneration.prepare`, `hr.provider.remuneration.submit`, `hr.provider.remuneration.validate`, `hr.provider.remuneration.finance.request`, `hr.provider.remuneration.disburse` et droits financiers associés. |
| Préconditions | Prestataire et contrat actifs ; échéance ou période admissible ; budget disponible ; compte et catégorie de sortie compatibles ; moyen de règlement prestataire autorisé ; pièces exigées avant paiement et facture typée si personne morale. |
| Données fictives | Prestation de recette de 100 000 FCFA ; retenue nulle ; budget de recette de 500 000 FCFA. |
| Chemin | RH & Administration → Salaires et rémunérations → **Rémunérations des prestataires**. |
| Étapes | 1. Cliquer sur **Nouvelle constatation** et choisir le contrat. 2. Renseigner la période, le forfait ou l’échéance selon le modèle, puis cliquer sur **Créer la préparation**. 3. Soumettre puis valider la constatation avec les comptes habilités. 4. Dans **Traitement financier des prestations**, créer la demande financière sur le budget compatible. 5. Dans **Budgets & Dépenses**, soumettre puis faire approuver la dépense créée en brouillon. 6. Choisir moyen de règlement, compte, catégorie, moyen de paiement, montant, date, bénéficiaire et référence ; confirmer le décaissement. |
| Résultat attendu | Préparation, soumission et validation traçables ; demande financière puis mouvement de décaissement distincts ; aucun paiement avant l’étape finale. |
| Conséquences dans les autres modules | Budget et trésorerie reflètent respectivement la demande et le décaissement ; l’historique contractuel reste inchangé. |
| Points à contrôler | Contrat, agence, montants brut/retenue/net, statuts, budget, moyen de règlement, mouvement et absence de double paiement. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

### REC-RH-011 — Créer et approuver un budget

| Champ | Valeur |
| --- | --- |
| Module et fonction | RH & Administration ; Budgets & Dépenses → Budgets et Approbations |
| Objectif | Vérifier le cycle de décision du budget sans confondre dotation et trésorerie disponible. |
| Permissions | `hr.budget.manage`, `hr.budget.submit`, `hr.budget.approve`, `hr.budget.view` selon les étapes. |
| Préconditions | Périmètre agence ou concession autorisé ; catégorie budgétaire si la procédure la requiert. |
| Données fictives | « Budget Recette A », dotation initiale 1 000 000 FCFA, période du 01/01/2027 au 31/12/2027. |
| Chemin | RH & Administration → **Budgets & Dépenses** → **Budgets**. |
| Étapes | 1. Cliquer sur **Nouveau budget** et renseigner libellé, périmètre, dotation et dates. 2. Enregistrer, puis rechercher le budget **Brouillon**. 3. Cliquer sur **Soumettre**. 4. Avec la permission de décision, cliquer sur **Approuver**. 5. Ouvrir **Historique des décisions** et **Historique des fonds**. |
| Résultat attendu | Budget **Actif** après approbation, dotation et disponible affichés ; aucune entrée de trésorerie créée par la seule approbation. |
| Conséquences dans les autres modules | Les dépenses admissibles peuvent utiliser le budget ; les paiements nécessitent un compte financier et un décaissement distinct. |
| Points à contrôler | Périmètre, catégorie, dates, dotation, statut, disponible, auteurs et historique. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

### REC-RH-012 — Dépense, approbation et paiement partiel

| Champ | Valeur |
| --- | --- |
| Module et fonction | RH & Administration ; Budgets & Dépenses → Dépenses et Approbations |
| Objectif | Vérifier que la décision sur une dépense et son paiement restent deux opérations distinctes. |
| Permissions | `hr.expense.create`, `hr.expense.submit`, `hr.expense.approve`, `hr.expense.disburse`, `treasury.disbursement.create` et consultation correspondante. |
| Préconditions | REC-RH-011 ; budget actif et disponible ; compte financier actif et catégorie de sortie compatible. |
| Données fictives | Dépense de 400 000 FCFA ; premier paiement de 150 000 FCFA. |
| Chemin | RH & Administration → **Budgets & Dépenses** → budget → **Ajouter une dépense**, puis **Dépenses** et **Approbations**. |
| Étapes | 1. Créer la dépense fictive. 2. Vérifier son état **Brouillon**. 3. Cliquer sur **Soumettre**, puis **Approuver** avec le compte habilité. 4. Ouvrir **Décaisser / Historique** et saisir un paiement de 150 000 FCFA. 5. Contrôler budget, dépense et journal financier. |
| Résultat attendu | Dépense approuvée avant paiement ; 150 000 FCFA décaissés et 250 000 FCFA restant à payer ; mouvement de trésorerie traçable. |
| Conséquences dans les autres modules | Le disponible budgétaire et le solde financier suivent leurs règles propres ; aucune seconde dépense créée par le paiement. |
| Points à contrôler | Statuts, montants, compte, catégorie, historique, reste et absence de doublon. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

## 9. Stocks internes RH

### REC-RH-013 — Entrée, affectation et retour partiel de matériel

| Champ | Valeur |
| --- | --- |
| Module et fonction | RH & Administration ; Stocks internes → Articles et stocks → Valorisation patrimoniale |
| Objectif | Vérifier les quantités acquises, disponibles, affectées et retournées sans confondre affectation et sortie définitive. |
| Permissions | `hr.stock.view`, `hr.stock.manage`, `hr.stock.entry`, `hr.stock.acquisition.view`, `hr.stock.assignment.manage` selon chaque action. |
| Préconditions | Catégorie active, agence et employé fictifs autorisés. |
| Données fictives | « Ordinateur de recette », unité pièce, entrée de deux unités à 300 000 FCFA chacune ; affectation de deux unités puis retour d’une unité. |
| Chemin | RH & Administration → **Stocks internes** → **Articles et stocks**, puis **Valorisation patrimoniale** → **Affectations**. |
| Étapes | 1. Créer l’article dans l’agence de recette. 2. Enregistrer une **Entrée** de deux unités avec prix unitaire et justificatif fictif. 3. Dans **Valorisation patrimoniale**, ouvrir **Affectations** et affecter deux unités à l’employé. 4. Contrôler le disponible et l’affecté. 5. Cliquer sur **Retourner** et enregistrer le retour d’une unité. |
| Résultat attendu | Deux unités acquises ; après affectation, aucune disponible et deux affectées ; après retour partiel, une disponible et une encore affectée, avec historique de retour. |
| Conséquences dans les autres modules | Aucune vente de pièce, rémunération ou écriture comptable créée par la seule affectation. |
| Points à contrôler | Agence, quantité, coût historique, état de l’affectation, retour et absence de mouvement commercial. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

### REC-RH-014 — Consulter une acquisition et associer sa référence comptable

| Champ | Valeur |
| --- | --- |
| Module et fonction | RH & Administration ; Stocks internes → Acquisitions historiques |
| Objectif | Vérifier l’export et l’association documentaire à une pièce comptable existante, sans écriture automatique. |
| Permissions | `hr.stock.acquisition.view`, `hr.stock.acquisition.manage` pour l’association. |
| Préconditions | Acquisition fictive valorisée issue d’une entrée de stock ; référence comptable fictive déjà créée dans le circuit comptable de recette. |
| Données fictives | Acquisition de deux unités à 300 000 FCFA ; référence « PIECE-RECETTE-001 ». |
| Chemin | RH & Administration → **Stocks internes** → **Acquisitions historiques**. |
| Étapes | 1. Rechercher l’acquisition par article ou référence. 2. Vérifier quantité, prix unitaire, total, justificatif et état **À traiter**. 3. Cliquer sur **CSV** et ouvrir le fichier exporté. 4. Cliquer sur **Associer**, renseigner la référence de pièce puis enregistrer. 5. Vérifier l’état **Associée** et contrôler séparément la pièce en Comptabilité. |
| Résultat attendu | Acquisition de 600 000 FCFA et référence affichée ; export en français ; aucune nouvelle écriture comptable générée par l’association. |
| Conséquences dans les autres modules | La comptabilité conserve sa pièce préexistante ; aucune immobilisation automatique créée. |
| Points à contrôler | Quantités, coût, encodage CSV, référence, état, absence de nouvelle pièce et périmètre agence. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

## 10. CRM, devis existants et pro forma

### REC-CRM-001 — Créer et affecter un prospect

| Champ | Valeur |
| --- | --- |
| Module et fonction | CRM & Prospects ; nouveau prospect, doublons et affectation commerciale |
| Objectif | Vérifier la création d’une opportunité dans l’agence autorisée et l’affectation explicite d’un conseiller. |
| Permissions | `crm.prospect.create`, `crm.prospect.assign`, consultation CRM dans le périmètre d’agence. |
| Préconditions | Agence et conseiller commercial fictifs actifs ; aucune identité identique déjà créée. |
| Données fictives | « Prospect Recette B », téléphone fictif, modèle recherché et budget cible de 12 000 000 FCFA TTC. |
| Chemin | CRM & Prospects (`/crm`) → **Nouveau Prospect**. |
| Étapes | 1. Choisir la catégorie **Particulier**. 2. Renseigner prénom, nom et téléphone, puis source, priorité, véhicule et budget. 3. Examiner les doublons proposés. 4. Enregistrer le prospect. 5. Ouvrir sa fiche et affecter un conseiller autorisé si la création l’a laissé non affecté. |
| Résultat attendu | Prospect et opportunité visibles dans **Nouveaux** ; conseiller affiché après affectation ; aucun client ou vente créée par supposition. |
| Conséquences dans les autres modules | Le prospect peut ensuite être utilisé pour une pro forma ou une vente admissible ; aucune facture ni encaissement créé. |
| Points à contrôler | Identité, agence, contact, source, priorité, budget, conseiller, numéro et absence de doublon. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

### REC-CRM-002 — Rendez-vous, journal et archivage d’un prospect

| Champ | Valeur |
| --- | --- |
| Module et fonction | CRM & Prospects ; suivi de l’opportunité et historique |
| Objectif | Vérifier que les échanges, le rendez-vous et l’archivage motivé restent traçables. |
| Permissions | `crm.activity.create`, `crm.appointment.create`, `crm.prospect.update` et droits de consultation applicables. |
| Préconditions | REC-CRM-001 ; prospect actif et non lié à une vente. |
| Données fictives | Note « Appel de recette » ; rendez-vous de recette à une date future ; motif « Fin de la recette ». |
| Chemin | CRM & Prospects → **Fiche Prospect**. |
| Étapes | 1. Dans **Journal des Échanges & Historique**, ajouter un **Appel téléphonique** avec note. 2. Cliquer sur **Planifier un RDV** et renseigner date et durée. 3. Reporter le rendez-vous, puis vérifier son état. 4. Archiver le prospect avec un motif. 5. Filtrer **Prospects archivés**, ouvrir la fiche et la réactiver si l’action est disponible. |
| Résultat attendu | Journal, rendez-vous, motif d’archivage et réactivation consultables ; le prospect n’est pas supprimé. |
| Conséquences dans les autres modules | Aucune vente, pro forma ou facture créée par ces actions de suivi. |
| Points à contrôler | Statut, historique, filtre actif/archivé, conseiller et absence de doublon. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

### REC-CRM-003 — Consulter et traiter un devis véhicule déjà présent

| Champ | Valeur |
| --- | --- |
| Module et fonction | Ventes & Devis ; propositions et devis ; suivi depuis une opportunité CRM |
| Objectif | Vérifier les états et documents d’un devis existant sans présumer une création de devis depuis l’interface courante. |
| Permissions | `quotations.view`, puis `quotations.update`, `quotations.validate`, `quotations.cancel` ou `quotations.convert` selon le scénario choisi. |
| Préconditions | Devis fictif déjà présent dans l’environnement de recette, lié à une opportunité autorisée ; source de ce devis documentée. |
| Données fictives | Devis existant de 10 000 000 FCFA, avec validité future et véhicule de recette. |
| Chemin | Ventes & Devis → **Devis** (`/sales/quotations`) ; CRM & Prospects → fiche de l’opportunité → **Devis liés à l’opportunité**. |
| Étapes | 1. Rechercher et trier le devis dans **Propositions et devis**. 2. Ouvrir l’opportunité et vérifier le même devis, son statut et son archive. 3. Si le devis est brouillon et admissible, l’émettre avec le compte habilité. 4. Ouvrir le **PDF** ; si l’archive manque, utiliser **Finaliser l’archivage** lorsque proposé. 5. Vérifier les actions de transformation proposées selon le statut. |
| Résultat attendu | Devis visible dans les deux espaces, état cohérent et document officiel consultable après émission et archivage. |
| Conséquences dans les autres modules | Une transformation explicite peut créer une pro forma ou une vente ; la simple consultation ou émission ne crée aucun paiement. |
| Points à contrôler | Numéro, client, véhicule, montant, statut, validité, archive et absence de double conversion. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | La création de nouveaux devis véhicules n’est actuellement pas exposée par un écran ; ce scénario suppose un devis fictif déjà disponible. |

### REC-COM-001 — Créer et émettre une pro forma

| Champ | Valeur |
| --- | --- |
| Module et fonction | Factures pro forma ; création, émission et PDF |
| Objectif | Vérifier la proposition commerciale issue d’un prospect, distincte d’une facture définitive. |
| Permissions | `proformas.view`, `proformas.create`, `proformas.update`, `proformas.issue`, `proformas.export` selon les étapes. |
| Préconditions | Prospect fictif admissible ou client existant ; véhicule disponible ou modèle du catalogue ; configuration fiscale applicable. |
| Données fictives | Prospect Recette B, véhicule de recette à 12 000 000 FCFA, validité future. |
| Chemin | Factures pro forma (`/proformas`) → **Nouvelle pro forma** ou CRM → **Créer une pro forma**. |
| Étapes | 1. Choisir **Prospect CRM** ou **Client existant**. 2. Ajouter le véhicule ou modèle, quantité, prix HT et remise éventuelle. 3. Renseigner **Valide jusqu’au** et les modalités utiles. 4. Enregistrer le brouillon, puis le rechercher dans la liste. 5. Cliquer sur **Émettre** et ouvrir le **PDF**. |
| Résultat attendu | Brouillon puis pro forma **Émise**, numérotée et archivée ; total et destinataire corrects. |
| Conséquences dans les autres modules | Le rapprochement client depuis un prospect suit le circuit CRM ; aucune facture définitive, vente ou trésorerie créée par la pro forma seule. |
| Points à contrôler | Client, agence, lignes, quantité, HT, remise, TVA, total, validité, statut et document. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

## 11. Fiches Clients 360°

### REC-CLI-001 — Création, doublon et correction d’un client

| Champ | Valeur |
| --- | --- |
| Module et fonction | Fiches Clients 360° ; création et modification |
| Objectif | Vérifier les champs obligatoires, l’unicité des coordonnées dans l’agence et la correction de la fiche. |
| Permissions | `customers.view`, `customers.create`, `customers.update` dans le périmètre applicable. |
| Préconditions | Deux agences fictives autorisées ; compte de recette habilité ; aucune coordonnée identique dans l’agence A. |
| Données fictives | Entreprise « Transport Recette A », téléphone fictif distinct, ville « Brazzaville » ; tentative de doublon avec le même téléphone. |
| Chemin | Commercial & Ventes → **Fiches Clients 360°** → **Nouveau Client**, puis **Vue 360°**. |
| Étapes | 1. Vérifier l’agence A. 2. Créer une entreprise avec raison sociale et téléphone. 3. Rechercher son code client. 4. Tenter une seconde création avec le même téléphone dans l’agence A. 5. Vérifier le refus de doublon. 6. Ouvrir la première fiche, corriger l’adresse avec **Modifier le client** et enregistrer. 7. Rechercher dans l’agence B pour contrôler le cloisonnement. |
| Résultat attendu | Une seule fiche créée dans l’agence A ; code attribué automatiquement ; adresse corrigée ; doublon refusé ; aucune donnée de l’agence A exposée dans B sans droit. |
| Conséquences dans les autres modules | La fiche devient sélectionnable par les parcours commerciaux et SAV autorisés ; aucune vente ou facture créée par sa seule création. |
| Points à contrôler | Type, raison sociale, coordonnées, agence, code, message de doublon, mise à jour et confidentialité. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

### REC-CLI-002 — Contacts et onglets de la fiche 360°

| Champ | Valeur |
| --- | --- |
| Module et fonction | Fiche Client 360° ; contacts, historique, relations et PDF |
| Objectif | Vérifier la gestion logique des contacts et la visibilité des relations selon les permissions. |
| Permissions | `customers.view`, `customers.update` et permissions de lecture des modules liés selon les onglets testés. |
| Préconditions | REC-CLI-001 ; client fictif de l’agence active ; vente ou OR fictif préexistant si l’onglet correspondant doit être vérifié. |
| Données fictives | Contact « Marie Recette », fonction « Responsable flotte », téléphone fictif. |
| Chemin | **Fiches Clients 360°** → client de recette → **Contacts**, puis onglets autorisés. |
| Étapes | 1. Ajouter un contact avec prénom, nom, fonction et téléphone. 2. Le définir principal, enregistrer, puis ouvrir **Historique**. 3. **Désactiver** avec confirmation ; vérifier qu’il n’est plus actif. 4. **Réactiver**, puis modifier son téléphone. 5. Ouvrir les onglets **Véhicules Rattachés**, **Ventes & Devis**, **Atelier SAV & OR**, **Facturation** et **Documents** lorsqu’ils sont autorisés. 6. Ouvrir **Fiche PDF** et, si un document client actif existe, **Télécharger**. |
| Résultat attendu | Contact créé, désactivé puis réactivé sans suppression physique ; historique conservé ; relations et documents limités aux permissions et à l’agence ; PDF de la fiche cohérent. |
| Conséquences dans les autres modules | Les opérations commerciales, SAV et financières restent à effectuer dans leurs propres écrans ; cette consultation n’en crée aucune. |
| Points à contrôler | Champs obligatoires, état du contact, auteur et date des événements, onglets autorisés, pagination 7/15/30, contenu du PDF et téléchargement. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

## 12. Stock Véhicules et commandes de modèles

### REC-VEH-001 — Entrée et consultation d’un véhicule VN/VO

| Champ | Valeur |
| --- | --- |
| Module et fonction | Stock Véhicules ; entrée d’une unité et fiche véhicule |
| Objectif | Vérifier l’identité physique, les filtres et la traçabilité du véhicule. |
| Permissions | `vehicles.view`, `vehicles.create` ; `vehicles.financials.view` uniquement pour les coûts. |
| Préconditions | Agence fictive active ; référentiels de marque et modèle disponibles ; VIN fictif de 17 caractères valides et absent du stock. |
| Données fictives | VO de recette, VIN conforme distinct, marque et modèle de recette, statut « Réceptionné ». |
| Chemin | Commercial & Ventes → **Stock Véhicules (VN/VO)** → **Véhicules en stock** → **Entrer en stock**. |
| Étapes | 1. Rechercher le VIN. 2. Ouvrir **Entrer en stock** et choisir agence, VO et statut initial. 3. Saisir marque, modèle et VIN ; compléter les autres champs disponibles. 4. Enregistrer. 5. Rechercher la nouvelle unité, ouvrir sa fiche et consulter caractéristiques et traçabilité. 6. Filtrer le stock par type et statut, puis ouvrir **Inventaire PDF**. |
| Résultat attendu | Une seule unité créée avec numéro de stock, VIN, agence et statut exacts ; fiche et inventaire cohérents ; aucun document de vente créé. |
| Conséquences dans les autres modules | Le véhicule devient sélectionnable dans les parcours commerciaux admissibles selon son état ; aucune vente ni livraison automatique. |
| Points à contrôler | Unicité et longueur du VIN, agence, statut, champs financiers selon permission, filtres, pagination et PDF. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

### REC-VEH-002 — Commande de modèle et réceptions partielles

| Champ | Valeur |
| --- | --- |
| Module et fonction | Stock Véhicules ; Modèles sur commande |
| Objectif | Vérifier la commande quantitative, le reliquat et l’historique de réception. |
| Permissions | `vehicles.catalog.view` et `vehicles.catalog.manage` pour créer et réceptionner. |
| Préconditions | Agence fictive active ; marque et modèle de recette existants ou nouvel ajout explicitement confirmé. |
| Données fictives | Commande fictive de trois véhicules ; première réception d’une unité, seconde réception de deux unités. |
| Chemin | **Stock Véhicules (VN/VO)** → **Modèles sur commande**. |
| Étapes | 1. Cliquer sur **Nouvelle commande**. 2. Choisir marque et modèle, saisir quantité 3, puis **Créer la commande**. 3. Ouvrir **Consulter** et noter référence et état. 4. **Réceptionner** une unité, puis contrôler le reliquat. 5. Réceptionner les deux restantes. 6. Ouvrir l’historique et **Voir les véhicules**. |
| Résultat attendu | États successifs **En commande**, **Partiellement réceptionnée**, **Réceptionnée** ; quantités 0/3, 1/2 puis 3/0 ; unités liées et responsables des réceptions visibles. |
| Conséquences dans les autres modules | Les unités réceptionnées apparaissent dans le stock véhicule ; aucun encaissement ou vente créé par la commande. |
| Points à contrôler | Agence, référence, quantité entière, impossibilité de dépasser le reliquat, historique et unités liées. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

### REC-VEH-003 — Emplacement et transfert entre agences

| Champ | Valeur |
| --- | --- |
| Module et fonction | Fiche véhicule ; mouvement local et transfert inter-agences |
| Objectif | Vérifier la distinction entre déplacement local, expédition et réception dans l’autre agence. |
| Permissions | `vehicles.view`, `vehicles.assign_agency` dans les deux agences pour le transfert. |
| Préconditions | Un véhicule fictif non réservé, vendu, livré ou en transit ; deux agences fictives actives avec emplacements actifs et droits requis. |
| Données fictives | Véhicule REC-VEH-001 ; motif « Déplacement de recette » ; agences A et B. |
| Chemin | **Véhicules en stock** → fiche du véhicule → **Changer d’emplacement** puis **Transférer vers une agence**. |
| Étapes | 1. Déplacer le véhicule vers un emplacement de l’agence A avec motif et contrôler l’historique. 2. Initier le transfert vers B avec motif. 3. Vérifier **En attente d’expédition** et agence source inchangée. 4. Confirmer l’expédition depuis A et vérifier **En transit**. 5. Basculer vers B, confirmer la réception dans un emplacement actif. 6. Vérifier la nouvelle agence, la localisation et l’historique. |
| Résultat attendu | Chaque transition et mouvement est enregistré ; le véhicule ne change d’agence qu’à la réception ; aucune vente ni livraison déclenchée. |
| Conséquences dans les autres modules | La visibilité commerciale et les permissions suivent l’agence destinataire après réception. |
| Points à contrôler | Motifs, statuts, source/destination, emplacement final, traçabilité et refus d’un transfert non autorisé. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

## 13. Vente et dossier commercial

### REC-VEN-001 — Vente directe d’un véhicule disponible

| Champ | Valeur |
| --- | --- |
| Module et fonction | Ventes & Devis ; assistant Nouvelle Vente |
| Objectif | Vérifier la sélection d’un client et d’un véhicule disponibles, le prix et la garantie. |
| Permissions | `sales.view`, `sales.create` ; droits supplémentaires pour affectation, remise et fiscalité si ces variantes sont testées. |
| Préconditions | Client et véhicule fictifs dans la même agence ; véhicule au statut Disponible ; paramètres fiscaux et de garantie applicables. |
| Données fictives | Client REC-CLI-001, véhicule REC-VEH-001 rendu disponible, prix de recette connu, sans acompte initial. |
| Chemin | **Ventes & Devis** → **Ventes** → **Nouvelle Vente**. |
| Étapes | 1. Sélectionner le client. 2. Sélectionner le véhicule disponible. 3. Contrôler le commercial, la remise autorisée, la TVA et le total. 4. Prendre une décision de garantie applicable ou non applicable. 5. Relire la validation et **Enregistrer la vente**. 6. Ouvrir le dossier et la fiche véhicule. |
| Résultat attendu | Vente numérotée ; véhicule réservé ; total et garantie conformes ; acompte nul et aucun règlement créé. |
| Conséquences dans les autres modules | La facture doit être créée ou ouverte séparément pour tout encaissement ; la livraison reste distincte. |
| Points à contrôler | Agence, client, VIN, conseiller, plafond de remise, fiscalité, décision de garantie, statut véhicule et absence de paiement automatique. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

### REC-VEN-002 — Confirmation, facture et préparation de livraison

| Champ | Valeur |
| --- | --- |
| Module et fonction | Dossier de vente ; transitions, facture et autorisation financière |
| Objectif | Vérifier qu’une vente n’avance vers la préparation et la livraison que lorsque les conditions financières sont satisfaites. |
| Permissions | `sales.view`, `sales.confirm`, `billing.invoice.create` ou `billing.invoice.view`, et permissions financières selon les étapes. |
| Préconditions | REC-VEN-001 ; facture fictive de vente créée dans le circuit Facturation ; paiement fictif ou autorisation de livraison valide pour le solde. |
| Données fictives | Vente fictive et facture du même montant ; solde initial non réglé. |
| Chemin | **Ventes & Devis** → dossier de vente ; **Facturation & Règlements** ; **Livraisons Véhicules**. |
| Étapes | 1. Dans le dossier, cliquer sur **Confirmer la vente**. 2. Contrôler le bon de commande et son archivage. 3. Tenter **Lancer la préparation** avec facture non soldée et sans autorisation. 4. Régler la facture dans Facturation ou établir une autorisation financière admissible. 5. Revenir au dossier, lancer la préparation, puis **Déclarer prêt à livrer**. 6. Ouvrir **Planifier la livraison**. |
| Résultat attendu | Progression bloquée tant que les préconditions financières manquent ; après régularisation, statuts et documents conformes ; livraison encore à planifier. |
| Conséquences dans les autres modules | Facture et règlement portent les effets financiers ; la vente réunit les références, la livraison contrôle la remise physique. |
| Points à contrôler | Solde, autorisation, archive du bon de commande, transitions, permission et absence de livraison implicite. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

### REC-VEN-003 — Annulation admissible et régularisation

| Champ | Valeur |
| --- | --- |
| Module et fonction | Dossier de vente ; annulation motivée |
| Objectif | Vérifier le refus d’annuler une vente encaissée sans régularisation et la traçabilité d’une annulation admissible. |
| Permissions | `sales.view`, `sales.cancel`, droits d’avoir et de remboursement sur la facture pour la variante encaissée. |
| Préconditions | Deux ventes fictives non livrées : l’une sans encaissement, l’autre avec paiement fictif. |
| Données fictives | Motif « Annulation de recette » ; montant encaissé fictif à rembourser dans le circuit financier. |
| Chemin | **Ventes & Devis** → dossier de vente → **Annuler la vente** ; **Facturation & Règlements** pour l’avoir et le remboursement. |
| Étapes | 1. Annuler la vente non encaissée avec motif et ouvrir le **Justificatif d’annulation**. 2. Ouvrir la vente encaissée, constater le blocage. 3. Créer l’avoir et rembourser selon le circuit Facturation. 4. Revenir au dossier et annuler avec motif si toutes les conditions sont remplies. |
| Résultat attendu | Annulation de la première vente et justificatif ; refus avant régularisation de la seconde ; remboursement et annulation traçables après traitement. |
| Conséquences dans les autres modules | La facture, l’avoir, le remboursement et le véhicule suivent leurs règles propres ; aucune somme encaissée ne disparaît de l’historique. |
| Points à contrôler | Motif, solde net, remboursement, statut, justificatif, historique et impossibilité d’annuler une vente livrée. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

## 14. Rapports et indicateurs

### REC-RAP-001 — Période, agence et indicateurs autorisés

| Champ | Valeur |
| --- | --- |
| Module et fonction | Rapports & BI ; synthèse et sections métier |
| Objectif | Vérifier les périodes civiles, le périmètre de l’agence active et les sections selon permission. |
| Permissions | `reporting.view` en scope AGENCY, plus les permissions métier de chaque carte examinée. |
| Préconditions | Deux agences fictives avec opérations distinctes ; compte de recette habilité dans l’agence A. |
| Données fictives | Une vente et une facture fictives dans A ; une opération distincte dans B ; période de recette connue. |
| Chemin | **Rapports & BI** → **Rapports et indicateurs**. |
| Étapes | 1. Vérifier l’agence active A. 2. Choisir **Mensuel**, **Trimestre**, puis **Annuel** et noter les bornes affichées. 3. Lire les cartes autorisées et distinguer facturation, encaissements et stock actuel. 4. Filtrer l’Atelier par origine si disponible. 5. Changer d’agence active vers B et comparer les données visibles. |
| Résultat attendu | Dates correspondant aux périodes civiles ; aucun sélecteur de consolidation inter-agences dans l’écran courant ; données et cartes conformes aux permissions et à l’agence active. |
| Conséquences dans les autres modules | Consultation seule ; aucune écriture, facture ou mouvement créé. |
| Points à contrôler | Bornes de période, droits, agence, distinction flux/stock, mentions de marge historique et messages d’erreur versus état vide. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

### REC-RAP-002 — Reporting financier et exports CSV

| Champ | Valeur |
| --- | --- |
| Module et fonction | Rapports & BI ; reporting financier consolidé et exports |
| Objectif | Vérifier le choix de section, la date de référence, les devises séparées et le contenu du CSV. |
| Permissions | `reporting.view`, `reporting.export` et droits métier de la section choisie. |
| Préconditions | Comptes et opérations fictifs dans l’agence active ; au moins un rapport financier accessible. |
| Données fictives | Deux opérations fictives en XAF et, si disponible, une autre devise de recette ; dates de période et de référence connues. |
| Chemin | **Rapports et indicateurs** → **Reporting financier consolidé** → **Exporter en CSV**. |
| Étapes | 1. Choisir une période. 2. Sélectionner **Trésorerie** ou une autre section autorisée. 3. Renseigner **Date de référence** et éventuellement **Devise**. 4. Lire soldes, flux et limites historiques. 5. Exporter en CSV et l’ouvrir en UTF-8. 6. Si autorisé, exporter également la synthèse et l’Atelier. |
| Résultat attendu | Sections limitées aux droits accordés ; montants séparés par devise ; CSV lisible avec période, périmètre et libellés français ; aucun effet métier. |
| Conséquences dans les autres modules | Aucune modification des opérations sources. |
| Points à contrôler | Permission d’export, date de référence, somme par devise, nom de fichier, encodage et cohérence avec l’écran. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

## 15. Notifications et activité utilisateurs

### REC-NOT-001 — Portée, lecture, archivage et accès à une ressource

| Champ | Valeur |
| --- | --- |
| Module et fonction | Centre de notifications ; filtres, lecture et archivage |
| Objectif | Vérifier les notifications personnelles et d’agence sans agir sur la ressource depuis la notification. |
| Permissions | `notifications.view` ; `notifications.update` et `notifications.archive` pour les actions personnelles ; permission du module lié pour la navigation. |
| Préconditions | Deux comptes fictifs dans la même agence ; notification de transfert ou de vente liée à une ressource fictive ; un compte avec scope OWN et un autre avec AGENCY. |
| Données fictives | Notification « Transfert de recette » liée à REC-VEH-003. |
| Chemin | **Centre de notifications** (`/notifications`). |
| Étapes | 1. Ouvrir **Mes notifications**, puis **Agence** avec le compte AGENCY. 2. Filtrer **Non lues** et la catégorie adaptée. 3. Ouvrir **Consulter les détails**. 4. Ouvrir la ressource liée si autorisé. 5. Sur sa notification personnelle, **Marquer comme lue**, puis **Archiver**. 6. Vérifier qu’aucune action individuelle n’est offerte sur une notification d’autrui. |
| Résultat attendu | Portées et catégories conformes aux droits ; lecture et archivage personnels visibles ; ressource métier inchangée par ces actions. |
| Conséquences dans les autres modules | La navigation ouvre la ressource, sans confirmer sa vente, réception ou paiement. |
| Points à contrôler | Agence, auteur, référence, compteur non lu, état archivé, permission de navigation et pagination 10/20. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

### REC-ACT-001 — Consultation et impression de la piste d’activité

| Champ | Valeur |
| --- | --- |
| Module et fonction | Activité utilisateurs ; filtres, détail et PDF |
| Objectif | Vérifier le périmètre OWN/AGENCY, le contexte et la confidentialité des détails d’audit. |
| Permissions | `activity.view` en OWN ou AGENCY ; permissions métier complémentaires pour les détails sensibles. |
| Préconditions | Une action fictive tracée dans l’agence A, une autre dans B ; comptes de recette aux scopes distincts. |
| Données fictives | Transfert REC-VEH-003 ; période de l’action ; auteur de recette. |
| Chemin | **Activité utilisateurs** (`/activity`). |
| Étapes | 1. Filtrer par module, auteur, agence et dates. 2. Ouvrir **Voir** et relever titre, contexte et modifications autorisées. 3. **Imprimer cette activité**. 4. **Imprimer les activités filtrées**. 5. Comparer les résultats des comptes OWN et AGENCY, puis **Réinitialiser**. |
| Résultat attendu | Seules les actions du périmètre sont visibles ; détails sensibles restreints sans permission ; PDF conformes aux filtres et à la limite de 1 000 événements. |
| Conséquences dans les autres modules | Consultation et impression seules ; aucune mutation métier. |
| Points à contrôler | Auteur, date locale, contexte, restriction des détails, borne de pagination et fichiers PDF. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

## 16. Livraisons et retours post-livraison

### REC-LIV-001 — Planification et contrôle d’une livraison

| Champ | Valeur |
| --- | --- |
| Module et fonction | Livraisons véhicules ; planning et création |
| Objectif | Vérifier qu’une vente prête et financièrement admissible peut être planifiée une seule fois dans son agence. |
| Permissions | `delivery.view`, `delivery.schedule`, accès à la vente concernée. |
| Préconditions | Vente fictive prête à livrer, facture émise soldée ou autorisation valide ; responsable livraison actif dans l’agence. |
| Données fictives | Vente de recette de 12 000 000 FCFA ; rendez-vous au 12/12/2026 à 10 h ; notes de recette. |
| Chemin | **Livraisons véhicules** → **Planifier** (`/deliveries`). |
| Étapes | 1. Rechercher la vente dans **Ventes à planifier**. 2. Cliquer sur **Planifier**. 3. Choisir la vente, le responsable, la date et l’heure ; ajouter une note. 4. Confirmer, ouvrir le dossier et tenter de planifier une seconde fois la même vente. 5. Choisir une date et ouvrir **Planning PDF**. |
| Résultat attendu | Dossier numéroté avec rendez-vous, responsable et checklist ; vente déjà planifiée absente des candidats ; planning PDF limité à la date choisie. |
| Conséquences dans les autres modules | Vente liée au dossier ; aucune livraison physique, signature ou encaissement implicite. |
| Points à contrôler | Agence, droits, statut de vente, couverture financière, date locale, responsable, absence de doublon et document PDF. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

### REC-LIV-002 — Préparation, checklist et remise

| Champ | Valeur |
| --- | --- |
| Module et fonction | Dossier de livraison ; préparation, contrôle qualité, documents et PV |
| Objectif | Vérifier les préconditions de la remise physique et l’archivage du PV sans signature numérique du client. |
| Permissions | `delivery.view`, `delivery.prepare`, `delivery.checklist.manage`, `delivery.documents.view`, `delivery.signature.capture`, `delivery.complete` ; `billing.payment.view` pour lire le solde. |
| Préconditions | REC-LIV-001 ; décision de garantie renseignée dans la vente ; facture réglée ou autorisation couvrant le solde. |
| Données fictives | Checklist de recette avec un élément obligatoire ; carte grise fictive ; kilométrage supérieur au kilométrage de la fiche véhicule. |
| Chemin | **Livraisons véhicules** → dossier (`/deliveries/:id`). |
| Étapes | 1. Sélectionner les catégories applicables et **Démarrer la préparation**. 2. Marquer les contrôles, puis **Contrôle opérationnel**. 3. Vérifier le blocage de **Valider pour livraison** tant qu’un contrôle obligatoire manque. 4. Terminer les contrôles et valider. 5. Ajouter un document et constater que son archivage GED ne le marque pas reçu physiquement. 6. Marquer les documents obligatoires remis. 7. Renseigner réceptionnaire et kilométrage, cocher l’attestation, puis **Finaliser et générer le PV**. 8. Imprimer et contrôler le PV ; archiver le scan signé selon le circuit GED. |
| Résultat attendu | Transitions successives, refus avant complétude, puis statut livré et PV officiel ; aucune signature client capturée électroniquement. |
| Conséquences dans les autres modules | Vente et véhicule actualisés ; garantie applicable activée ; facture et historique conservés. |
| Points à contrôler | Instantané de checklist, contrôles obligatoires, documents physiques, solde ou dérogation, garantie, kilométrage et archive. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

### REC-LIV-003 — Autorisation financière et service complémentaire

| Champ | Valeur |
| --- | --- |
| Module et fonction | Livraison ; dérogation financière et services additionnels |
| Objectif | Vérifier qu’une dérogation n’encaisse rien et qu’un service ajouté produit une facture distincte. |
| Permissions | `delivery.view`, `delivery.financial_override.authorize` en périmètre d’agence, `delivery.service.view`, `delivery.service.add`, accès aux factures. |
| Préconditions | Vente fictive avec facture partiellement réglée ; service du catalogue actif en XAF. |
| Données fictives | Total 12 000 000 FCFA ; payé 10 000 000 FCFA ; solde 2 000 000 FCFA ; prestation fictive de 50 000 FCFA. |
| Chemin | Dossier de livraison → **Autorisation financière de livraison** et **Services additionnels**. |
| Étapes | 1. Constater le blocage financier. 2. Autoriser la livraison avec solde en indiquant un motif et contrôler le solde de facture. 3. Ajouter un service et une quantité par **Ajouter et facturer**. 4. Ouvrir la facture complémentaire. 5. Contrôler si le nouveau solde exige une autorisation actualisée. 6. Dans une variante non consommée, **Révoquer l’autorisation** avec motif. |
| Résultat attendu | Dérogation tracée sans paiement ; facture complémentaire officielle distincte sans paiement ; couverture financière recalculée ; révocation tracée. |
| Conséquences dans les autres modules | Créance et facture restent visibles dans Facturation ; justificatifs accessibles dans la GED. |
| Points à contrôler | Périmètre agence, motif, plafond du solde autorisé, absence de règlement, montant et devise du catalogue, factures et historique. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

### REC-RET-001 — Retour après livraison, résolution et stock

| Champ | Valeur |
| --- | --- |
| Module et fonction | Retour post-livraison ; décision, avoirs, réception et clôture |
| Objectif | Vérifier le dossier séparé, les remboursements bornés et la décision de stock avant clôture. |
| Permissions | `vehicle.return.create`, `vehicle.return.view`, `vehicle.return.inspect`, `vehicle.return.approve`, `vehicle.return.financial.resolve`, `vehicle.return.stock.receive`, selon chaque acteur. |
| Préconditions | REC-LIV-002 terminé avec vente et facture fictives ; emplacement véhicule autorisé. |
| Données fictives | Motif « Retour de recette » ; kilométrage fictif ; retenue justifiée de 25 000 FCFA ; facture de véhicule sélectionnée. |
| Chemin | Livraison livrée → **Initier un retour post-livraison** → `/vehicle-returns/:id`. |
| Étapes | 1. Décrire le motif et ouvrir le retour. 2. Enregistrer l’inspection contradictoire. 3. Approuver avec justification. 4. Ajouter la retenue et sélectionner les factures à créditer ; résoudre financièrement. 5. Contrôler avoirs et remboursements. 6. Réceptionner physiquement dans un emplacement, choisir **Remettre en vente comme occasion**, **Reconditionnement** ou **Maintenir hors vente**, puis clôturer. 7. Télécharger le **PV officiel**. Effectuer la variante rejetée sur un autre dossier fictif. |
| Résultat attendu | Étapes ordonnées et tracées ; remboursement borné ; stock décidé avant PV ; retour rejeté sans résolution ni remise en stock. |
| Conséquences dans les autres modules | Vente, facture et PV de livraison historiques préservés ; avoirs et remboursements visibles dans Facturation ; véhicule orienté selon la décision de stock. |
| Points à contrôler | Agence, permissions, justifications, montants, archive des avoirs et du PV, piste d’audit. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

## 17. SAV et diagnostic

### REC-SAV-001 — Réception interne et extérieure

| Champ | Valeur |
| --- | --- |
| Module et fonction | SAV / Atelier ; accueil et ouverture d’un diagnostic |
| Objectif | Vérifier la distinction entre véhicule de concession et véhicule extérieur, avec contrôle des doublons. |
| Permissions | `service.diagnostic.create`, accès client et véhicule ; droits de création correspondants pour la variante extérieure. |
| Préconditions | Client fictif et véhicule de concession associé ; client extérieur fictif avec VIN valide ; conseiller SAV éligible dans l’agence. |
| Données fictives | VIN extérieur fictif de 17 caractères conformes ; kilométrage de 1 250 km ; symptômes de recette. |
| Chemin | **SAV / Atelier** (`/service`) → **Nouveau diagnostic**. |
| Étapes | 1. Choisir **Véhicule interne**, sélectionner client et véhicule associés, conseiller, kilométrage et motif, puis ouvrir. 2. Choisir **Véhicule extérieur** sur un autre dossier, rechercher les correspondances client et véhicule, confirmer leur réutilisation ou créer des fiches distinctes selon les droits. 3. Ajouter éventuellement un deuxième véhicule, puis ouvrir et consulter chaque diagnostic. |
| Résultat attendu | Fiches créées dans la bonne agence et avec la bonne origine ; doublon de VIN évité ; diagnostics individualisés par véhicule. |
| Conséquences dans les autres modules | Client et véhicule extérieur éventuellement créés et associés ; aucune vente ni facture créée par l’accueil seul. |
| Points à contrôler | VIN, immatriculation, relation client, conseiller, origine, kilométrage, symptômes et autorisations. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

### REC-SAV-002 — Conditions et compte rendu du diagnostic

| Champ | Valeur |
| --- | --- |
| Module et fonction | SAV / Atelier ; étapes D02 et D03 d’un diagnostic |
| Objectif | Vérifier le prix accepté, l’équipe, les constats et la facturation séparée d’un diagnostic payant. |
| Permissions | `service.diagnostic.view`, `service.diagnostic.prepare`, `billing.diagnostic.invoice` pour la facture ; `service.tax.override` seulement pour la variante exonérée. |
| Préconditions | REC-SAV-001 ; technicien fictif éligible ; barème et fiscalité configurés. |
| Données fictives | Diagnostic payant à 25 000 FCFA HT ; cause suspectée et constats de recette ; variante gratuite distincte. |
| Chemin | **SAV / Atelier** → **Diagnostics SAV** → **Ouvrir** (`/service/diagnostics/:id`). |
| Étapes | 1. Choisir le technicien, **Payant**, le tarif et l’option de déduction ; enregistrer l’acceptation tarifaire. 2. **Ouvrir le diagnostic**, renseigner contrôles, constats, cause et conclusion ; enregistrer un brouillon, puis finaliser. 3. Ajouter une préconisation structurée. 4. **Facturer le diagnostic** et ouvrir la facture. 5. Vérifier sur le second dossier la variante gratuite et la clôture sans réparation avec motif. |
| Résultat attendu | Impossible d’ouvrir sans équipe ni prix accepté ; compte rendu complet ; facture de diagnostic distincte seulement pour le parcours payant, sans paiement implicite. |
| Conséquences dans les autres modules | Facture et solde visibles dans Facturation ; préconisations disponibles pour le chiffrage ultérieur. |
| Points à contrôler | Agence, permissions, assiette HT/TVA/TTC, déduction conditionnelle, statut, facturation et absence de double facturation. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

### REC-SAV-003 — Devis de réparation et décision client

| Champ | Valeur |
| --- | --- |
| Module et fonction | SAV / Atelier ; chiffrage D04 et devis D05 |
| Objectif | Vérifier les lignes de main-d’œuvre et pièces, l’émission du PDF et les décisions client. |
| Permissions | `service.diagnostic.view`, `service.diagnostic.prepare`, `service.diagnostic.decide`, droits de pièces ; `service.tax.override` pour la variante sans TVA. |
| Préconditions | REC-SAV-002 à D04 ; barème horaire et pièce fictive disponibles. |
| Données fictives | Deux heures à 20 000 FCFA HT ; pièce à 15 000 FCFA HT ; motif de remise fictif. |
| Chemin | **SAV / Atelier** → **Devis SAV** → **Ouvrir** le diagnostic. |
| Étapes | 1. Reprendre une préconisation ou ajouter prestation et pièce. 2. Contrôler quantités, prix, remise, TVA et sous-total. 3. **Valider le chiffrage** et émettre le devis avec TVA. 4. Voir et télécharger le PDF. 5. Sur un dossier fictif, enregistrer l’acceptation et **Ouvrir l’OR** ; sur un autre, enregistrer le refus. |
| Résultat attendu | Devis numéroté et PDF cohérent ; OR accessible seulement dans le parcours accepté ; refus conservé sans travaux. |
| Conséquences dans les autres modules | OR alimenté par le devis accepté ; aucune facture ou caisse créée par le devis seul. |
| Points à contrôler | Prix de barème, justification des dérogations, groupe éventuel, fiscalité, statuts et archive PDF. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

### REC-SAV-004 — Ordre de réparation et restitution

| Champ | Valeur |
| --- | --- |
| Module et fonction | SAV / Atelier ; OR, travaux, qualité, facture et remise |
| Objectif | Vérifier la succession des étapes et la séparation entre fin des travaux, facturation et restitution. |
| Permissions | `service.order.view`, droits de préparation et d’affectation, contrôle qualité, facturation, `service.order.handover` ; droit financier de dispense pour la variante autorisée. |
| Préconditions | REC-SAV-003 accepté ; techniciens RH et pièces fictives ; facture atelier de recette dans le parcours. |
| Données fictives | Deux tâches ; heures prévues et réalisées ; kilométrage de sortie supérieur à celui d’entrée. |
| Chemin | **SAV / Atelier** → **Ordres de réparation** → **Détail**. |
| Étapes | 1. Enregistrer l’équipe et lancer les travaux. 2. Terminer les tâches avec leurs heures réelles et les travaux. 3. Comparer pièces et travaux, puis valider le rapprochement. 4. Refuser une fois le contrôle qualité avec motif, corriger, puis valider. 5. Vérifier le récapitulatif et finaliser l’OR. 6. Facturer et tenter la remise avant règlement ; régler la facture, puis **Remettre le véhicule** avec kilométrage et observations. |
| Résultat attendu | Étapes, motifs et heures tracés ; remise bloquée sans règlement ou permission de dispense ; statut final et kilométrage corrects. |
| Conséquences dans les autres modules | Pièces consommées selon opérations réalisées ; facture et encaissement dans Facturation ; historique OR préservé. |
| Points à contrôler | Agence, droits, quantité réelle, contrôle qualité, totaux, facture, solde, kilométrage et historique. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

### REC-SAV-005 — Prise en charge constructeur et créance

| Champ | Valeur |
| --- | --- |
| Module et fonction | SAV / Atelier ; décision et répartition de garantie sur l’OR |
| Objectif | Vérifier la séparation entre contrat du véhicule, décision du constructeur, part client et créance. |
| Permissions | `service.order.view`, `service.warranty.approve`, `service.warranty.manage`, `billing.payment.collect` pour le règlement constructeur. |
| Préconditions | OR fictif avec demande de prise en charge, constructeur renseigné et lignes de travaux réelles. |
| Données fictives | Travaux de 100 000 FCFA HT ; part constructeur de 70 000 FCFA HT ; référence d’autorisation fictive. |
| Chemin | **SAV / Atelier** → dossier d’OR → **Prise en charge de cet OR**. |
| Étapes | 1. Consulter le contrat et la demande ; approuver une prise en charge partielle avec référence. 2. Répartir 70 000 FCFA HT au constructeur et 30 000 FCFA HT au client, puis confirmer. 3. Vérifier le blocage du contrôle qualité avant confirmation. 4. Après facturation, consulter la créance et enregistrer un règlement constructeur fictif avec moyen et référence. 5. Sur un second dossier, refuser la demande avec motif. |
| Résultat attendu | Décision et allocation distinctes, parts cohérentes, créance et solde mis à jour uniquement par le règlement ; refus motivé. |
| Conséquences dans les autres modules | Facturation selon la part prise en charge ; mouvement financier du constructeur distinct des paiements client. |
| Points à contrôler | Constructeur, permission, référence, motif, lignes HT, fiscalité, montant maximal de règlement et piste d’audit. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

### REC-SAV-006 — Caisse SAV, facture interne et transfert

| Champ | Valeur |
| --- | --- |
| Module et fonction | SAV / Atelier ; caisse opérationnelle et factures SAV–Magasin |
| Objectif | Vérifier la configuration des moyens, les flux internes, la dépense et le transfert vers la comptabilité. |
| Permissions | `service.transit.view`, `service.transit.configure`, `service.transit.expense`, `service.transit.internal_pay`, `service.transit.initiate`, droits de confirmation ou de résolution selon l’acteur. |
| Préconditions | Agence de recette, caisses SAV et Magasin actives, moyens compatibles et destination comptable configurée ; facture interne fictive issue de pièces consommées. |
| Données fictives | Caisse de recette en XAF ; facture interne de 30 000 FCFA ; transfert de 20 000 FCFA ; justificatif PDF fictif. |
| Chemin | **SAV / Atelier** → **Caisse de transit** → onglets des caisses, factures internes, nouvelle dépense et transfert. |
| Étapes | 1. Vérifier le solde et les moyens de la caisse, puis créer ou modifier une caisse de recette. 2. Ouvrir **Factures internes SAV–Magasin**, consulter les pièces et régler depuis la caisse SAV vers la caisse Magasin. 3. Enregistrer une dépense justifiée avec les droits requis. 4. Initier un transfert vers une destination comptable compatible, puis faire confirmer ou refuser par l’acteur autorisé. 5. Lire **Historique des opérations** et **Historique des transferts** ; consulter le journal SAV. |
| Résultat attendu | Facture interne et reçu traçables ; dépenses et transferts bornés par le solde ; statut d’attente distinct de la confirmation ; caisses mises à jour selon le résultat. |
| Conséquences dans les autres modules | Magasin reçoit le règlement interne ; trésorerie/comptabilité reçoit le transfert confirmé ; aucun règlement client créé par la facture interne. |
| Points à contrôler | Agence, moyens, destination, solde, justificatif, TVA exclue de la facture interne, acteur et dates. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

## 18. Magasin de pièces

### REC-PR-001 — Catalogue, stock et inventaire

| Champ | Valeur |
| --- | --- |
| Module et fonction | Magasin PR & Stocks ; référence, catégorie, emplacement et inventaire |
| Objectif | Vérifier la traçabilité du stock physique, réservé et disponible par agence et emplacement. |
| Permissions | `parts.catalog.view`, droits de gestion du catalogue et des emplacements, `parts.stock.view`, `parts.inventory.manage` selon l’étape. |
| Préconditions | Agence de recette et emplacement actif ; catégorie fictive et fournisseur de recette. |
| Données fictives | Référence PR-REC-001 ; 10 unités initiales ; seuil minimum 3 ; prix fictifs HT. |
| Chemin | **Magasin PR & Stocks** (`/parts`) → **Catalogue**, **Catégories**, **Emplacements**, **Inventaire**. |
| Étapes | 1. Créer catégorie et emplacement, puis **Nouvelle référence** avec quantité initiale. 2. Rechercher et ouvrir la pièce ; comparer stock physique, réservé et disponible. 3. Réaliser un inventaire compté sur l’emplacement avec motif. 4. Filtrer les mouvements et ouvrir leur PDF. 5. Exporter l’inventaire filtré en CSV et Excel, puis **Imprimer** avec cachet si demandé. |
| Résultat attendu | Référence unique, stock et historique cohérents ; inventaire et exports limités au filtre et au droit financier. |
| Conséquences dans les autres modules | Le catalogue est utilisable par devis, vente et approvisionnement ; aucun paiement créé par l’inventaire. |
| Points à contrôler | Agence, emplacement, seuil, avant/après, motif, documents, prix HT et distinction entre valeur de stock et flux de période. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

### REC-PR-002 — Devis avec pièces indisponibles

| Champ | Valeur |
| --- | --- |
| Module et fonction | Magasin PR & Stocks ; Devis Magasin et commande client |
| Objectif | Vérifier qu’un devis chiffré ne réserve pas le stock avant acceptation et que les reliquats restent visibles. |
| Permissions | `parts.quotation.view`, `parts.quotation.create`, `parts.quotation.decide`, `parts.customer_order.fulfill` pour l’exécution. |
| Préconditions | Client fictif ; pièce avec 2 unités disponibles ; possibilité d’approvisionnement. |
| Données fictives | Demande de 5 unités ; 2 disponibles et 3 manquantes. |
| Chemin | **Magasin PR & Stocks** → **Devis Magasin**. |
| Étapes | 1. Créer un devis de 5 unités avec TVA et remise admissible. 2. Vérifier que la quantité disponible ne baisse pas avant acceptation. 3. Émettre et consulter le PDF. 4. Accepter ; contrôler la commande client liée et réserver les 2 unités disponibles. 5. **Commander pour ce besoin** les 3 manquantes, puis contrôler les livraisons partielles et le reliquat. |
| Résultat attendu | Devis et PDF cohérents ; réservation seulement après acceptation ; besoin d’approvisionnement et reliquat suivis. |
| Conséquences dans les autres modules | Commande fournisseur possible ; mouvements de stock seulement aux étapes réelles de réservation/livraison. |
| Points à contrôler | Agence, fiscalité, quantité demandée/disponible/manquante/réservée/livrée, statut et absence de facture automatique du seul devis. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

### REC-PR-003 — Vente directe, facture et retour

| Champ | Valeur |
| --- | --- |
| Module et fonction | Magasin PR & Stocks ; vente directe, remise et retour |
| Objectif | Vérifier que la réservation et la facture précèdent la sortie physique, puis instruire un retour. |
| Permissions | `parts.sale.view`, `parts.sale.create`, `parts.sale.collect`, `parts.sale.release`, `parts.sale.return`, `parts.sale.return_decide`. |
| Préconditions | Client fictif ou tiers ; pièce disponible dans un emplacement ; moyen de paiement de recette. |
| Données fictives | Deux filtres à 15 000 FCFA HT chacun ; retour d’une unité avec justificatif fictif. |
| Chemin | **Magasin PR & Stocks** → **Ventes directes** → **Nouvelle vente**. |
| Étapes | 1. Choisir le client, la fiscalité, l’emplacement, la pièce et la quantité ; **Réserver et facturer**. 2. Comparer réservation, facture et stock physique. 3. Encaisser ou utiliser une autorisation de remise non soldée disponible, puis **Confirmer la remise physique**. 4. Créer un **Retour** sur une unité remise et **Instruire** sa décision de stock et financière. 5. Vérifier la facture, l’avoir ou le remboursement réel selon le cas. |
| Résultat attendu | Facture et réservation distinctes de la sortie ; retour motivé ; stock et finance mis à jour uniquement selon les décisions effectives. |
| Conséquences dans les autres modules | Facture et paiements dans Facturation ; mouvements dans inventaire ; éventuel avoir ou remboursement dans les circuits financiers. |
| Points à contrôler | Agence, droits, quantité physique/réservée/remise, solde, justificatif, décisions et traçabilité. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

### REC-PR-004 — Commande client et reliquat

| Champ | Valeur |
| --- | --- |
| Module et fonction | Devis Magasin accepté ; commande client, réservation et livraisons partielles |
| Objectif | Vérifier le suivi d’un besoin supérieur au disponible sans sortie anticipée. |
| Permissions | `parts.quotation.view`, `parts.customer_order.fulfill`, `parts.purchase_order.create` pour le reliquat. |
| Préconditions | REC-PR-002 accepté ; pièce avec 2 unités disponibles pour 5 demandées. |
| Données fictives | 5 unités demandées, 2 présentes, 3 à approvisionner. |
| Chemin | **Magasin PR & Stocks** → **Devis Magasin** → commande client liée. |
| Étapes | 1. Réserver 2 unités sur un emplacement. 2. Livrer ces 2 unités et contrôler le reste. 3. **Commander pour ce besoin** les 3 manquantes ; après réception fournisseur, les réserver et livrer le reliquat. |
| Résultat attendu | Quantités demandée, réservée, livrée et manquante cohérentes ; aucune livraison des 3 unités avant réception. |
| Conséquences dans les autres modules | Besoin lié à la commande fournisseur ; mouvements d’inventaire pour les livraisons réellement effectuées. |
| Points à contrôler | Agence, emplacement, solde de stock, bons, reliquat et absence de double livraison. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

### REC-PR-005 — Demande Atelier, remise et retour

| Champ | Valeur |
| --- | --- |
| Module et fonction | Demandes internes SAV–Magasin ; préparation, livraison, consommation et retour |
| Objectif | Vérifier les étapes séparées du Magasin et de l’Atelier. |
| Permissions | `parts.reservation.view`, `parts.reservation.create`, `parts.internal_delivery.dispatch`, `service.parts.receive`, `parts.reservation.consume`, `service.parts.return`, `parts.return.receive`. |
| Préconditions | OR fictif avec demande de pièce et stock sur un emplacement de l’agence. |
| Données fictives | 3 pièces demandées ; 2 préparées, livrées et reçues ; 1 utilisée et 1 retournée en bon état. |
| Chemin | **Magasin PR & Stocks** → **Demandes Atelier** (`/parts/repair-orders`) → **Traiter**. |
| Étapes | 1. Préparer 2 pièces depuis l’emplacement. 2. **Remettre les pièces préparées** et ouvrir le bon PDF. 3. Côté SAV, **Confirmer les quantités reçues** puis **Utiliser** une unité. 4. **Retourner** l’autre, ouvrir le bon de retour ; côté Magasin, **Réintégrer** après contrôle. 5. Ouvrir la facture interne liée aux pièces consommées. |
| Résultat attendu | Demandé, préparé, livré, reçu, utilisé et retourné distincts ; stock physique et disponible cohérents ; facture interne portant la consommation réelle. |
| Conséquences dans les autres modules | OR et facture interne SAV–Magasin actualisés, sans encaissement client automatique. |
| Points à contrôler | Statuts, quantités, droits, agence, PDF, prix accepté hors TVA et absence de double consommation. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

### REC-PR-006 — Commande et réception fournisseur

| Champ | Valeur |
| --- | --- |
| Module et fonction | Catalogue ; commandes fournisseurs et réceptions partielles |
| Objectif | Vérifier qu’une commande ne crée du stock qu’à la réception et qu’un reliquat peut être annulé sans effacer le reçu. |
| Permissions | `parts.purchase_order.view`, `parts.purchase_order.create`, `parts.purchase_order.approve`, `parts.purchase_order.receive`. |
| Préconditions | Fournisseur et emplacement actifs dans l’agence ; pièce fictive au catalogue. |
| Données fictives | Commande de 5 unités ; réception de 2, puis annulation motivée des 3 restantes. |
| Chemin | **Magasin PR & Stocks** → **Catalogue** → **Commandes fournisseurs**. |
| Étapes | 1. **Commander**, choisir fournisseur, pièce, quantité, prix HT et taxe ; créer le brouillon. 2. **Envoyer**. 3. **Réceptionner** 2 unités dans l’emplacement et ouvrir le bon PDF. 4. Constater 3 unités en attente ; **Annuler le reliquat** avec motif. |
| Résultat attendu | Stock +2 seulement à la réception ; 3 unités non reçues annulées sans altérer le bon et le mouvement historique. |
| Conséquences dans les autres modules | Approvisionnement de la pièce mis à jour ; facture fournisseur à traiter séparément. |
| Points à contrôler | Agence, fournisseur, quantité, emplacement, statut, bon, motif et absence de règlement implicite. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

### REC-PR-007 — Achat direct et rapprochement du financement

| Champ | Valeur |
| --- | --- |
| Module et fonction | Achats directs et urgents ; réception et règlement réel |
| Objectif | Vérifier la distinction entre dette, avance agent et décaissement central existant. |
| Permissions | `parts.direct_purchase.view`, `parts.direct_purchase.create`, `parts.direct_purchase.receive`, `parts.direct_purchase.settle`. |
| Préconditions | Pièce fictive au catalogue, emplacement actif et mouvement de trésorerie fictif comptabilisé pour le rapprochement. |
| Données fictives | 2 unités à 12 000 FCFA HT, vendeur occasionnel fictif, financement par dette vendeur. |
| Chemin | **Magasin PR & Stocks** → **Achats directs** → **Nouvel achat**. |
| Étapes | 1. Choisir vendeur, nature, financement, pièce, quantité, coût et taxe ; créer. 2. Ouvrir et réceptionner les unités. 3. Vérifier le solde dû ; **Rapprocher un règlement réel** avec le mouvement de trésorerie admissible. 4. Comparer les variantes avance agent et décaissement central dans des dossiers distincts si disponibles. |
| Résultat attendu | Stock ajouté uniquement à la réception ; financement et solde tracés ; dette éteinte seulement par rapprochement réel. |
| Conséquences dans les autres modules | Mouvement d’inventaire et référence de trésorerie ; aucune sortie de caisse implicite à la création. |
| Points à contrôler | Agence, vendeur, nature, financement, coût, taxe, mouvement POSTED, solde et absence de doublon. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

### REC-PR-008 — Facture fournisseur, avoir et règlement

| Champ | Valeur |
| --- | --- |
| Module et fonction | Factures et dettes fournisseurs ; validation, budget, avoir et paiement |
| Objectif | Vérifier que validation de dette, imputation et décaissement sont des étapes distinctes. |
| Permissions | `supplier.invoice.view`, `.create`, `.submit`, `.validate`, `.reject`, `.update`, `supplier.credit.create`, `supplier.credit.validate`, `supplier.payment.create`, `hr.expense.create` selon l’étape. |
| Préconditions | Fournisseur fictif, commande et réception de recette si applicable, budget approuvé et compte de trésorerie autorisé. |
| Données fictives | Facture de 200 000 FCFA, avoir de 20 000 FCFA, règlement du solde de 180 000 FCFA. |
| Chemin | **Magasin PR & Stocks** → **Factures fournisseurs**. |
| Étapes | 1. Créer le brouillon avec référence, dates, nature, lignes et éventuelles associations. 2. Vérifier les écarts de rapprochement, soumettre puis valider. 3. Créer, soumettre et valider l’avoir. 4. **Imputer** à un budget approuvé. 5. **Régler** depuis une origine de fonds et un compte admissibles, puis ouvrir le mouvement de trésorerie. |
| Résultat attendu | Dette reconnue à la validation, diminuée par l’avoir validé et soldée uniquement par le règlement réel. |
| Conséquences dans les autres modules | Budget, trésorerie et comptabilité alimentés par leurs événements respectifs ; stock inchangé par la seule facture. |
| Points à contrôler | Agence, permissions, fournisseur, commande/réception, écarts, statut d’avoir, solde, date de valeur, mouvement et audit. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

## 19. Facturation et règlements clients

### REC-FAC-001 — Création et émission d’une facture

| Champ | Valeur |
| --- | --- |
| Module et fonction | Facturation ; liste, brouillon, émission et archive |
| Objectif | Vérifier la reprise des conditions de vente et le document officiel après émission. |
| Permissions | `billing.invoice.view`, `billing.invoice.create`, droits de modification et d’émission ; droit d’export pour la variante CSV. |
| Préconditions | Client fictif, vente fictive admissible et configuration de TVA et devise disponible. |
| Données fictives | Vente de recette et facture manuelle distincte de 2 × 10 000 FCFA HT. |
| Chemin | **Facturation, Encaissements & Règlements** (`/billing`) → **Créer facture**. |
| Étapes | 1. Filtrer la liste par type et dates. 2. Créer une facture de vente véhicule en reprenant la vente et contrôler les champs figés. 3. Créer séparément une facture manuelle avec lignes et vérifier le calcul serveur. 4. Modifier le brouillon autorisé, **Émettre**, puis imprimer et télécharger le document. |
| Résultat attendu | Numéros, agence, source, TVA et totaux corrects ; brouillon puis facture émise et document archivé ; aucune facture doublée. |
| Conséquences dans les autres modules | Vente liée à sa facture ; créance visible en trésorerie et comptabilité selon les mécanismes configurés. |
| Points à contrôler | Droits, agence, client, source, dates, prix HT/TTC, remise, archive et filtres. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

### REC-FAC-002 — Avoir et annulation admissible

| Champ | Valeur |
| --- | --- |
| Module et fonction | Fiche facture ; avoir, archive et justificatif d’annulation |
| Objectif | Vérifier une correction traçable sans effacement des opérations historiques. |
| Permissions | `billing.invoice.view`, droit d’annulation et de création d’avoir. |
| Préconditions | Facture émise fictive non encaissée ; autre facture fictive encaissée pour la variante refusée. |
| Données fictives | Motif « Correction de recette » ; avoir partiel de montant fictif. |
| Chemin | **Facturation** → **Détails** (`/billing/:id`). |
| Étapes | 1. Sur la facture non encaissée, créer un avoir et contrôler son montant et PDF. 2. Annuler une facture admissible avec motif et ouvrir le justificatif. 3. Sur la facture encaissée, constater l’absence ou le refus de l’annulation directe ; utiliser le circuit d’avoir et remboursement autorisé. |
| Résultat attendu | Avoir et annulation tracés ; facture encaissée non effacée ; documents officiels conservés. |
| Conséquences dans les autres modules | Créance diminuée selon l’avoir ; paiements et écritures restent traçables. |
| Points à contrôler | Solde, droit, archive, motif, statut, remboursement éventuel et journal. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

### REC-FAC-003 — Encaissements partiels et remboursement

| Champ | Valeur |
| --- | --- |
| Module et fonction | Fiche facture ; encaissement, reçu, contrepassation et remboursement |
| Objectif | Vérifier les soldes après paiements partiels et la correction financière via avoir. |
| Permissions | `billing.payment.collect`, droit de consulter les paiements, droit de remboursement et d’annulation selon l’étape. |
| Préconditions | Facture fictive émise, moyen de paiement configuré, compte ou caisse compatible ; avoir disponible pour le remboursement. |
| Données fictives | Facture de 100 000 FCFA ; deux paiements de 40 000 et 60 000 FCFA ; avoir et remboursement partiel fictifs. |
| Chemin | **Facturation** → fiche facture → **Encaisser**, **Historique des règlements**, **Remboursements**. |
| Étapes | 1. Encaisser 40 000 FCFA avec date, moyen, destination, référence et justificatif requis. 2. Vérifier le reste de 60 000 FCFA, puis l’encaisser. 3. Ouvrir les reçus et vérifier le solde nul. 4. Sur un paiement admissible, tester l’annulation motivée ; sur un autre dossier, créer un avoir et rembourser une part admissible. |
| Résultat attendu | Solde décrémenté sans dépassement, reçus et mouvements traçables, annulation par contrepassation et remboursement lié à un avoir. |
| Conséquences dans les autres modules | Mouvement vers la caisse ou le compte configuré, écritures et rapports mis à jour selon leur circuit. |
| Points à contrôler | Agence, droits, date, référence, justificatif, destination, solde, avoir disponible, remboursement et historique. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

## 20. Trésorerie centrale

### REC-TRE-004 — Vue d’ensemble et périmètre

| Champ | Valeur |
| --- | --- |
| Module et fonction | Comptabilité & Trésorerie ; vue d’ensemble et comptes accessibles |
| Objectif | Vérifier les soldes dérivés par devise et le cloisonnement d’agence. |
| Permissions | `treasury.view` avec périmètre autorisé. |
| Préconditions | Comptes fictifs dans deux agences, mouvements de recette et de dépense de montants connus. |
| Données fictives | Compte A en XAF avec entrée de 100 000 FCFA et sortie de 30 000 FCFA ; compte B distinct. |
| Chemin | **Comptabilité & Trésorerie** → **Vue d’ensemble** (`/treasury`). |
| Étapes | 1. Lire les indicateurs et comptes de l’agence A. 2. Ouvrir le journal et comparer les mouvements. 3. Changer l’agence active vers B et comparer les comptes. 4. Si une autre devise de recette existe, vérifier sa présentation séparée. |
| Résultat attendu | Solde interne de recette cohérent et comptes limités au périmètre ; devises non mélangées. |
| Conséquences dans les autres modules | Consultation seule ; aucun mouvement ni écriture créé. |
| Points à contrôler | Agence, compte actif/inactif, devise, solde, distinction caisse opérationnelle et compte central. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

### REC-TRE-005 — Entrée, sortie, transfert et contrepassation

| Champ | Valeur |
| --- | --- |
| Module et fonction | Opérations ; journal financier et mouvements manuels |
| Objectif | Vérifier l’écriture des mouvements autorisés et leur correction par contrepassation. |
| Permissions | `treasury.view` et droits de création d’entrées, sorties, transferts et contrepassations pour les acteurs de recette. |
| Préconditions | Deux comptes actifs fictifs de même devise, catégories compatibles, liquidités suffisantes. |
| Données fictives | Entrée de 100 000 FCFA ; sortie de 50 000 FCFA ; transfert de 20 000 FCFA. |
| Chemin | **Comptabilité & Trésorerie** → **Opérations** (`/treasury/operations`). |
| Étapes | 1. **Nouvelle entrée** avec compte, catégorie, date et payeur ; contrôler le journal. 2. **Nouvelle sortie** avec bénéficiaire et motif ; contrôler le solde. 3. **Transférer** 20 000 FCFA entre comptes ; contrôler les deux sens. 4. **Contrepasser** la sortie avec motif ; vérifier l’ancienne et la nouvelle ligne. 5. Exporter le journal filtré en CSV selon le droit. |
| Résultat attendu | Mouvements traçables, transfert neutre au total, contrepassation sans suppression de la ligne d’origine. |
| Conséquences dans les autres modules | Soldes et rapports mis à jour ; éventuelles écritures comptables selon schémas actifs. |
| Points à contrôler | Agence, devise, compte, catégorie, date de valeur, justificatifs, sens, solde et auteur. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

### REC-TRE-006 — Couverture, budget et réservation

| Champ | Valeur |
| --- | --- |
| Module et fonction | Engagements ; couverture et réservations de liquidités |
| Objectif | Vérifier qu’une réservation ne décaisse rien et qu’elle est bornée par les liquidités libres. |
| Permissions | `treasury.coverage.view`, `treasury.reservation.create`, droits de soumission, approbation, réduction et libération selon l’acteur ; droits RH budgétaires adaptés. |
| Préconditions | Budget et dépense fictifs approuvés ; compte caisse ou banque actif en même devise et agence. |
| Données fictives | Solde 1 000 000 FCFA, réservations actives 300 000 FCFA, dépense de 800 000 FCFA puis dépense de 500 000 FCFA. |
| Chemin | **Comptabilité & Trésorerie** → **Engagements** (`/treasury/commitments`). |
| Étapes | 1. Lire enveloppe, engagé, décaissé, disponible et couverture. 2. Tenter de réserver intégralement 800 000 FCFA et constater le blocage. 3. Réserver 500 000 FCFA avec bénéficiaire, motif et échéance. 4. Soumettre et approuver selon les droits. 5. Réduire avec motif, puis libérer ou laisser consommer par le règlement autorisé. 6. Ouvrir l’historique. |
| Résultat attendu | Première demande refusée faute de liquidités libres ; seconde tracée sans mouvement financier ; couverture mise à jour par statut. |
| Conséquences dans les autres modules | Dépense RH liée à la réservation ; paiement effectif à réaliser séparément. |
| Points à contrôler | Agence, devise, montant intégral proposé, liquidités libres, statut, motifs, acteurs et absence de décaissement automatique. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

## 21. Comptabilité

### REC-CPT-001 — Référentiels et écriture manuelle

| Champ | Valeur |
| --- | --- |
| Module et fonction | Plan comptable, exercice, journal, liaison et écriture manuelle. |
| Objectif | Vérifier les prérequis de comptabilisation, l’équilibre et les transitions d’une pièce. |
| Permissions | Droits de consultation des référentiels, `accounting.entry.create`, puis droits distincts de validation et de comptabilisation. |
| Préconditions | Exercice et période ouverte, journal actif et deux comptes imputables fictifs. |
| Données fictives | Pièce de 100 000 FCFA au débit et de 100 000 FCFA au crédit. |
| Chemin | **Comptabilité & Trésorerie** → **Comptabilité** (`/treasury/accounting`) → **Écritures**. |
| Étapes | 1. Contrôler plan, exercice, période et journal. 2. Saisir une pièce déséquilibrée et constater le blocage. 3. Corriger les lignes, enregistrer le brouillon et ouvrir sa pièce PDF. 4. Valider puis comptabiliser avec les droits correspondants. 5. Rechercher la pièce par référence et contrôler l’historique. |
| Résultat attendu | Le déséquilibre est rejeté ; la pièce équilibrée passe du brouillon à la validation, puis à la comptabilisation, sans doublon. |
| Conséquences dans les autres modules | Le grand livre et la balance reprennent la pièce comptabilisée ; aucun mouvement de trésorerie supplémentaire n’est créé par cette seule saisie. |
| Points à contrôler | Période, journal, comptes imputables, référence, sommes débit/crédit, PDF, acteur, statut et agence. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

### REC-CPT-002 — Intégration automatique et correction

| Champ | Valeur |
| --- | --- |
| Module et fonction | Schémas, liaisons et événements d’intégration comptable. |
| Objectif | Vérifier qu’un événement métier produit une seule pièce selon sa configuration et qu’un échec reste visible. |
| Permissions | Droits de consultation des intégrations et de gestion des schémas, recherche et relance selon les acteurs. |
| Préconditions | Événement fictif admissible, journal, schéma actif et liaison de compte de trésorerie configurés. |
| Données fictives | Règlement de facture de 50 000 FCFA et variante avec liaison comptable absente. |
| Chemin | **Comptabilité** → **Schémas**, **Liaisons**, puis **Intégrations**. |
| Étapes | 1. Contrôler le schéma et la liaison. 2. Déclencher l’événement de recette depuis son module source. 3. Rechercher l’événement, la pièce liée et son statut. 4. Sur la variante en échec, relever le diagnostic, régulariser la configuration autorisée puis relancer. |
| Résultat attendu | Pièce liée unique lorsque la configuration est valide ; échec explicite et relance traçable lorsque la liaison manque. |
| Conséquences dans les autres modules | L’opération source et le mouvement financier restent identifiables ; la relance ne double pas la transaction métier. |
| Points à contrôler | Source, schéma actif, agence, journal, comptes, sens, montant, statut et historique des relances. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

### REC-CPT-003 — Grand livre, balance et clôture de période

| Champ | Valeur |
| --- | --- |
| Module et fonction | Grand livre & balances ; contrôles & clôtures. |
| Objectif | Vérifier les états dérivés et le blocage d’une période clôturée. |
| Permissions | Droits de consultation des états, `accounting.control.execute` et `accounting.closure.manage` pour les acteurs distincts. |
| Préconditions | Période de recette ouverte avec des écritures comptabilisées équilibrées. |
| Données fictives | Période mensuelle avec débit et crédit de 100 000 FCFA. |
| Chemin | **Comptabilité** → **Grand livre & balances**, puis **Contrôles & clôtures**. |
| Étapes | 1. Filtrer le grand livre et la balance sur la même période. 2. Contrôler mouvements, soldes et export disponible. 3. Exécuter les contrôles et préparer la clôture. 4. Corriger uniquement dans la recette les anomalies éventuelles, puis clôturer. 5. Vérifier le refus d’une nouvelle écriture dans la période fermée et le journal des clôtures. 6. Si autorisé, rouvrir avec un motif d’au moins dix caractères. |
| Résultat attendu | États cohérents, anomalies explicites, période fermée protégée et réouverture motivée tracée. |
| Conséquences dans les autres modules | Les états et l’historique changent ; la préparation du report à nouveau ne génère pas de pièce annuelle officielle. |
| Points à contrôler | Dates, périmètre, totaux, export, anomalies, droits, motif et absence d’écriture après clôture. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

## 22. Documents et GED

### REC-GED-001 — Dépôt, rattachement et consultation

| Champ | Valeur |
| --- | --- |
| Module et fonction | GED ; dépôt d’un justificatif autonome ou rattaché. |
| Objectif | Vérifier les champs obligatoires, le périmètre du dossier, l’aperçu et le téléchargement. |
| Permissions | `ged.view`, `ged.upload` et droit métier de consultation du dossier cible. |
| Préconditions | Catégorie et type actifs ; dossier fictif dans l’agence de recette ; fichier autorisé. |
| Données fictives | Attestation d’assurance de formation avec titre, référence et expiration. |
| Chemin | **Documents & GED** (`/documents`) → **Déposer un document**. |
| Étapes | 1. Ouvrir le dépôt sans fichier ni catégorie et relever les champs manquants. 2. Choisir fichier, titre, catégorie et type. 3. Rechercher puis sélectionner un dossier précis ; enregistrer. 4. Rechercher par titre, filtrer par rattachement, ouvrir **Détails**, **Aperçu** et **Télécharger**. 5. Répéter pour un document autonome distinct. |
| Résultat attendu | Dépôt refusé tant que les champs et le dossier choisi manquent ; document enregistré, visible et lisible seulement dans le périmètre autorisé. |
| Conséquences dans les autres modules | Pièce consultable depuis son dossier lié ; aucun statut métier, paiement ou stock modifié par le dépôt. |
| Points à contrôler | Agence, catégorie, type, titre, rattachement, dates, empreinte, fichier original et restriction d’accès. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

### REC-GED-002 — Archivage, restauration et document officiel

| Champ | Valeur |
| --- | --- |
| Module et fonction | GED ; filtres actifs/archivés et document produit par l’ERP. |
| Objectif | Vérifier l’archivage réversible des dépôts et l’intégrité des documents officiels. |
| Permissions | `ged.view`, `ged.archive` et permission métier de l’archive officielle choisie. |
| Préconditions | Justificatif fictif déposé et document officiel fictif déjà généré par un module métier. |
| Données fictives | Dépôt de recette et facture officielle fictive émise. |
| Chemin | **Documents & GED** → **Archiver**, filtre **Archivés**, **Restaurer** ; dossier source de la facture. |
| Étapes | 1. Archiver le dépôt, puis le retrouver avec le filtre **Archivés**. 2. Contrôler ses métadonnées et le restaurer. 3. Ouvrir le document officiel depuis son module source et depuis la GED selon les droits. 4. Comparer référence, contenu et empreinte sans modifier l’archive. |
| Résultat attendu | Dépôt masqué de la liste active puis restauré ; document officiel conservé, lisible et soumis à ses permissions métier. |
| Conséquences dans les autres modules | Le dossier métier garde sa trace ; aucune réémission ni modification silencieuse du document signé ou archivé. |
| Points à contrôler | Filtre, droits, agence, archive, restauration, source, date et contenu du fichier. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

## 23. Utilisateurs, rôles et sécurité

### REC-ADM-001 — Collaborateur et agence active

| Champ | Valeur |
| --- | --- |
| Module et fonction | Collaborateurs ; création, affectations, désactivation et activité. |
| Objectif | Vérifier les rôles propres à chaque agence et la conservation de l’historique. |
| Permissions | `users.view`, `users.create`, `users.assign_role`, `users.assign_agency` ; droits de modification et de désactivation pour les variantes. |
| Préconditions | Deux agences fictives actives et deux rôles métier actifs. |
| Données fictives | Collaborateur de recette avec agence A principale et agence B secondaire. |
| Chemin | **Utilisateurs et habilitations** → **Collaborateurs** (`/users`). |
| Étapes | 1. Créer le collaborateur avec identité, e-mail, mot de passe de recette, agences et un rôle dans chacune. 2. Contrôler l’agence principale et les rôles. 3. Se connecter dans le cadre de la recette et changer d’agence. 4. Modifier les affectations, puis désactiver le compte ; consulter son activité. |
| Résultat attendu | Accès limités par agence, création refusée sans rôle par agence, désactivation empêchant une nouvelle connexion sans supprimer l’activité. |
| Conséquences dans les autres modules | Menus, listes et actions du collaborateur suivent ses permissions ; la fiche RH n’est liée que si l’option employé est activée. |
| Points à contrôler | E-mail, agences, rôles, OWN/AGENCY, état actif, 2FA et piste d’audit. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

### REC-ADM-002 — Rôle et périmètre de permissions

| Champ | Valeur |
| --- | --- |
| Module et fonction | Rôles et permissions ; création, modification, désactivation. |
| Objectif | Vérifier les permissions dynamiques et les seuls périmètres métier OWN ou AGENCY. |
| Permissions | `roles.view`, `roles.create`, `roles.update`, `roles.permissions.manage` et droit de désactivation selon le cas. |
| Préconditions | Compte de recette habilité et permission délégable connue. |
| Données fictives | Rôle « Formation A » avec une permission OWN puis AGENCY. |
| Chemin | **Utilisateurs et habilitations** → **Rôles et permissions**. |
| Étapes | 1. Créer le rôle. 2. Sélectionner une permission, choisir OWN et enregistrer. 3. Affecter le rôle dans une agence fictive et vérifier les ressources visibles. 4. Passer à AGENCY, vérifier à nouveau. 5. Désactiver puis réactiver le rôle. |
| Résultat attendu | Le périmètre compatible gouverne l’accès réel ; un périmètre incompatible bloque l’enregistrement ; le rôle désactivé perd ses effets sans effacer ses affectations. |
| Conséquences dans les autres modules | Menus, données et actions changent immédiatement selon le droit et l’agence. |
| Points à contrôler | Permission délégable, agence, rôle système protégé, absence de périmètre CONCESSION ou GLOBAL. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

### REC-ADM-003 — Politique 2FA et appareils

| Champ | Valeur |
| --- | --- |
| Module et fonction | Sécurité du compte ; obligation par rôle ou utilisateur et appareil de confiance. |
| Objectif | Vérifier l’enrôlement, l’obligation et la révocation sans exposition du secret. |
| Permissions | Droits `auth.2fa.*` adaptés et confirmation renforcée pour les actions sensibles. |
| Préconditions | Rôle et utilisateur fictifs, authentificateur de recette et appareil de confiance fictif. |
| Données fictives | Compte de recette soumis à l’obligation 2FA. |
| Chemin | **Utilisateurs et habilitations** → **Sécurité du compte** (`/security/2fa`). |
| Étapes | 1. Imposer la double authentification par rôle ou individuellement. 2. Contrôler l’enrôlement au prochain accès. 3. Révoquer un appareil de confiance, puis contrôler la demande de TOTP à la connexion suivante. 4. Réinitialiser la configuration avec motif dans le périmètre autorisé. |
| Résultat attendu | Obligation effective, secrets et codes de récupération invisibles à l’administration, sessions révoquées lors d’une réinitialisation. |
| Conséquences dans les autres modules | Accès à l’ERP conditionné par le deuxième facteur ; données métier inchangées. |
| Points à contrôler | Rôle système protégé, motif, confirmation renforcée, périmètre, journal et état de la session. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

## 24. Paramètres Concession

### REC-PAR-001 — Identité, agence et référentiels opérationnels

| Champ | Valeur |
| --- | --- |
| Module et fonction | Identité, agences, constructeur, emplacement, service, barème et contrat. |
| Objectif | Vérifier les dépendances d’une nouvelle agence fictive sans altérer l’historique. |
| Permissions | Droits `settings.*` et droits métier de chaque référentiel selon l’acteur. |
| Préconditions | Concession et utilisateur de recette habilité. |
| Données fictives | Agence « Formation A », constructeur, parc et service de livraison fictifs. |
| Chemin | **Paramètres Concession** (`/settings`) et ses onglets autorisés. |
| Étapes | 1. Contrôler identité, devise, fuseau et fiscalité. 2. Créer une agence avec code unique. 3. Créer un parc dans cette agence et un constructeur. 4. Créer un service de livraison et vérifier le tarif. 5. Contrôler le barème atelier effectif et les modèles de contrat. 6. Désactiver un référentiel fictif et vérifier sa conservation historique. |
| Résultat attendu | Référentiels visibles dans leurs sélecteurs autorisés, code unique imposé, agence et historique conservés. |
| Conséquences dans les autres modules | Nouveaux véhicules, livraisons, chiffrages et contrats utilisent les paramètres actifs ; dossiers anciens inchangés. |
| Points à contrôler | Permissions, code, statut, agence, devise, tarifs et documents générés après la configuration. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

### REC-PAR-002 — Types documentaires, signatures et cachets

| Champ | Valeur |
| --- | --- |
| Module et fonction | Documents et GED ; Signatures & Cachets. |
| Objectif | Vérifier la configuration préalable et la conservation des versions historiques. |
| Permissions | `settings.documents.manage`, droits de signature et de cachet selon les opérations. |
| Préconditions | Agence fictive, rôle autorisé et document officiel fictif éligible. |
| Données fictives | Catégorie et type de formation ; cachet fictif autorisé pour ce type. |
| Chemin | **Paramètres Concession** → **Documents et GED**, puis **Signatures & Cachets**. |
| Étapes | 1. Créer catégorie puis type, vérifier leur disponibilité au dépôt GED. 2. Configurer la signature personnelle et un cachet fictifs avec agence, rôle et documents autorisés. 3. Émettre un document de recette, contrôler marques et empreinte. 4. Créer une nouvelle version du cachet ; rouvrir l’ancien document. |
| Résultat attendu | Nouveau document correctement marqué selon la règle ; document historique inchangé après nouvelle version. |
| Conséquences dans les autres modules | Les nouveaux documents métier admissibles utilisent la configuration ; les archives restent intègres. |
| Points à contrôler | Catégorie, type, agence, rôle, règle obligatoire ou facultative, version, signature et historique. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

## 25. Parcours RH complémentaires

### REC-RH-015 — Demande de congé et justificatif

| Champ | Valeur |
| --- | --- |
| Module et fonction | Congés & absences ; types et demande dans le dossier employé. |
| Objectif | Vérifier le cycle de décision, la confidentialité du justificatif et les jours calendaires. |
| Permissions | `hr.leave.view`, droit de demande ou gestion, `hr.leave.approve`, `ged.upload` selon les acteurs. |
| Préconditions | Employé fictif actif et type de congé actif exigeant un justificatif. |
| Données fictives | Absence fictive du 4 au 6 décembre, soit trois jours calendaires. |
| Chemin | **RH & Administration** → **Personnel** → dossier employé → **Congés & absences**. |
| Étapes | 1. Créer le brouillon avec type et dates. 2. Déposer le justificatif GED. 3. Soumettre, puis approuver avec un autre acteur habilité. 4. Rechercher la demande dans la liste générale. |
| Résultat attendu | Statut et durée cohérents ; justificatif absent de la liste générale mais disponible dans le dossier autorisé. |
| Conséquences dans les autres modules | L’absence approuvée peut alimenter une nouvelle préparation salariale applicable ; aucun solde légal n’est calculé. |
| Points à contrôler | Agence, type, dates, document, état, acteur et période salariale. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

### REC-RH-016 — Prime approuvée et paie

| Champ | Valeur |
| --- | --- |
| Module et fonction | Prime individuelle et préparation de rémunération. |
| Objectif | Vérifier la distinction entre décision RH, calcul du brut et paiement. |
| Permissions | `hr.bonus.view`, `hr.bonus.manage`, `hr.bonus.approve`, droits de préparation salariale. |
| Préconditions | Employé fictif avec contrat et salaire applicables ; type de prime actif. |
| Données fictives | Prime de 50 000 FCFA à date de référence fictive. |
| Chemin | **Personnel** → dossier employé → **Primes**, puis **Salaires et rémunérations**. |
| Étapes | 1. Attribuer une prime avec montant, date et motif. 2. Soumettre, puis approuver. 3. Préparer la période correspondante. 4. Contrôler brut, net et montant payé. |
| Résultat attendu | Prime approuvée prise en compte selon la période ; décision seule sans règlement ni écriture financière automatique. |
| Conséquences dans les autres modules | La rémunération préparée suit ensuite validation, budget et décaissement distincts. |
| Points à contrôler | Type, agence, date, statut, confidentialité GED, brut, net et payé. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

### REC-RH-017 — Obligation fiscale et règlement

| Champ | Valeur |
| --- | --- |
| Module et fonction | Fiscalité d’entreprise ; nature, obligation, décision et paiement. |
| Objectif | Vérifier les échéances et la distinction entre validation et règlement. |
| Permissions | `fiscal.obligation.view`, `fiscal.catalog.manage`, `fiscal.obligation.manage`, droits de soumission, validation et paiement. |
| Préconditions | Nature fiscale fictive et compte financier de recette autorisé. |
| Données fictives | Obligation de 100 000 FCFA, premier paiement fictif de 40 000 FCFA. |
| Chemin | **RH & Administration** → **Fiscalité**. |
| Étapes | 1. Configurer une nature avec code, nom et autorité. 2. Créer une obligation avec référence, période et échéance. 3. Soumettre et valider. 4. Vérifier payé nul avant le règlement, puis régler 40 000 FCFA. |
| Résultat attendu | Obligation validée distincte du paiement ; reste de 60 000 FCFA après le premier règlement. |
| Conséquences dans les autres modules | Mouvement de trésorerie lié au règlement ; rapports actualisés selon la date de valeur. |
| Points à contrôler | Nature, agence, période, échéance, devise, montant, solde, droit et historique. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

### REC-RH-018 — Reporting RH et paramètres salariaux

| Champ | Valeur |
| --- | --- |
| Module et fonction | Paramètres salariaux et reporting RH. |
| Objectif | Vérifier la confidentialité et la différence entre flux de période et état actuel. |
| Permissions | `hr.salary.view`, `hr.reporting.view` dans le périmètre autorisé. |
| Préconditions | Employés fictifs dans deux agences et rémunérations de périodes différentes. |
| Données fictives | Période mensuelle et période annuelle de recette. |
| Chemin | **RH & Administration** → **Configuration salariale → Paramètres salariaux**, puis **Reporting**. |
| Étapes | 1. Lire le salaire actuel d’un employé autorisé. 2. Choisir **Ce mois**, puis **Cette année** et comparer les flux. 3. Changer d’agence active et contrôler la visibilité. 4. Vérifier que les effectifs et stocks présentés sont actuels. |
| Résultat attendu | Données salariales limitées aux habilitations ; flux filtrés par dates ; états actuels identifiés sans confusion. |
| Conséquences dans les autres modules | Consultation seule, aucune nouvelle rémunération ni modification de l’historique. |
| Points à contrôler | Agence, OWN/AGENCY, dates, salaire applicable et absence de fuite inter-agences. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

## 26. Scénarios transversaux de bout en bout

Ces scénarios sont à réaliser exclusivement par le responsable du projet dans son environnement de recette. Les données indiquées sont fictives.

### REC-TRV-001 — Configuration initiale et habilitations

| Champ | Valeur |
| --- | --- |
| Module et fonction | Paramètres, agences et utilisateurs |
| Objectif | Vérifier que les référentiels et droits préparent une agence avant usage. |
| Permissions | settings.agencies.manage ; roles.permissions.manage ; users.create et affectations. |
| Préconditions | Concession de recette, deux agences fictives et administrateur habilité. |
| Données fictives | Agence A, rôle Vendeur A et utilisateur fictif. |
| Chemin | Paramètres Concession → Agences ; Utilisateurs et habilitations. |
| Étapes | Créer l’agence A ; créer le rôle et attribuer ses droits OWN/AGENCY compatibles ; créer l’utilisateur avec agence A principale ; ouvrir sa session et contrôler ses menus. |
| Résultat attendu | Agence active et menus conformes aux droits ; aucune autre agence accessible sans affectation. |
| Conséquences dans les autres modules | Les nouveaux dossiers métier utilisent le périmètre A. |
| Points à contrôler | Agence, rôle, permissions, identité, 2FA et absence de données inter-agences. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

### REC-TRV-002 — Prospection, vente et livraison véhicule

| Champ | Valeur |
| --- | --- |
| Module et fonction | CRM, showroom, clients, véhicules, ventes, facturation et livraison |
| Objectif | Vérifier le chemin commercial complet sans supposer la création d’un devis véhicule absent. |
| Permissions | Droits de consultation et d’action des modules Showroom, CRM, Clients, Ventes, Facturation et Livraisons. |
| Préconditions | Véhicule fictif disponible, client et vendeur autorisés, paramètres de livraison. |
| Données fictives | Visiteur et véhicule de recette, facture fictive. |
| Chemin | Showroom → CRM → Clients → Ventes → Facturation → Livraisons. |
| Étapes | Enregistrer la visite ; l’affecter ; créer le prospect autorisé ; sélectionner ou créer le client après recherche ; consulter tout devis véhicule existant ; créer la vente ; émettre la facture ; enregistrer le règlement ; planifier, contrôler et remettre le véhicule. |
| Résultat attendu | Références liées, facture et paiement tracés, checklist satisfaite et livraison finalisée. |
| Conséquences dans les autres modules | Véhicule, vente, créance, trésorerie, garantie et GED mis à jour selon les étapes. |
| Points à contrôler | Doublons, VIN, agence, prix, facture, solde, autorisation financière et PV de remise. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

### REC-TRV-003 — Facture et paiements partiels

| Champ | Valeur |
| --- | --- |
| Module et fonction | Facturation, trésorerie et comptabilité |
| Objectif | Vérifier qu’une facture émise n’est soldée qu’après les règlements réels. |
| Permissions | billing.invoice.view ; billing.payment.collect ; treasury.view ; droits comptables de consultation. |
| Préconditions | Facture émise de recette, moyen de paiement et compte actifs. |
| Données fictives | Facture de 100 000 FCFA, règlements de 40 000 et 60 000 FCFA. |
| Chemin | Facturation → fiche facture → Trésorerie → Comptabilité. |
| Étapes | Encaisser 40 000 ; constater le reste ; encaisser 60 000 ; contrôler reçus ; retrouver les mouvements et les événements ou écritures associés. |
| Résultat attendu | Reste de 60 000 puis 0 FCFA ; deux règlements, aucun doublon. |
| Conséquences dans les autres modules | Journal financier et comptabilité reflètent les opérations selon schémas actifs. |
| Points à contrôler | Référence, source, agence, destination, somme payée, solde et pièce comptable. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

### REC-TRV-004 — Diagnostic, devis, OR et restitution

| Champ | Valeur |
| --- | --- |
| Module et fonction | SAV, atelier, facturation |
| Objectif | Vérifier la progression depuis la réception jusqu’à la remise. |
| Permissions | Droits SAV de réception, diagnostic, devis, OR, qualité, facture et règlement. |
| Préconditions | Véhicule fictif externe ou interne admissible, technicien habilité. |
| Données fictives | Diagnostic et réparation de recette avec pièces et main-d’œuvre. |
| Chemin | SAV & Ordres de réparation → dossier → Facturation. |
| Étapes | Réceptionner ; définir diagnostic gratuit ou payant ; affecter technicien ; finaliser compte rendu ; chiffrer et émettre devis ; enregistrer acceptation ; créer ou poursuivre OR ; exécuter et contrôler ; facturer, régler et restituer. |
| Résultat attendu | Transitions autorisées, document de devis, contrôle qualité et facture cohérents. |
| Conséquences dans les autres modules | Client, pièces, caisse opérationnelle, trésorerie et GED reçoivent les traces prévues. |
| Points à contrôler | Statuts, heure, kilométrage, parts HT, diagnostic distinct et autorisation de remise. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

### REC-TRV-005 — Demande SAV et consommation de pièces

| Champ | Valeur |
| --- | --- |
| Module et fonction | SAV et Magasin |
| Objectif | Vérifier demande, remise, reliquat et retour non consommé. |
| Permissions | Droits SAV de demande/réception et droits Magasin de préparation/livraison/retour. |
| Préconditions | OR actif et pièce fictive partiellement disponible. |
| Données fictives | Besoin de cinq pièces, deux en stock, trois à approvisionner. |
| Chemin | OR → demande interne → Pièces de rechange → OR. |
| Étapes | Demander cinq ; préparer et remettre deux ; vérifier reliquat trois ; approvisionner et recevoir trois ; remettre le solde ; confirmer consommation réelle ; retourner une pièce non consommée. |
| Résultat attendu | Quantités demandées, remises, consommées, retournées et restantes cohérentes. |
| Conséquences dans les autres modules | Stock, facture interne et chiffrage SAV reflètent uniquement les mouvements admissibles. |
| Points à contrôler | Agence, emplacement, réservation, réception, facture interne et absence de double consommation. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

### REC-TRV-006 — Approvisionnement et vente directe Magasin

| Champ | Valeur |
| --- | --- |
| Module et fonction | Pièces, fournisseurs, facturation et caisses |
| Objectif | Vérifier l’entrée physique et la sortie commerciale dans les circuits distincts. |
| Permissions | Droits fournisseur, achat, réception, vente et encaissement adaptés. |
| Préconditions | Fournisseur, client, pièce et caisse fictifs. |
| Données fictives | Commande de dix unités, réception partielle de six, vente de deux. |
| Chemin | Pièces de rechange → Achats → Catalogue → Ventes. |
| Étapes | Créer la commande fournisseur ; approuver et recevoir six ; contrôler reliquat quatre ; enregistrer facture fournisseur ; vendre deux unités au client ; vérifier facture et paiement distincts. |
| Résultat attendu | Stock augmente de six puis diminue de deux ; reliquat d’achat quatre. |
| Conséquences dans les autres modules | Dette fournisseur, créance client, caisse et GED suivent leurs faits générateurs. |
| Points à contrôler | Quantité, coût, emplacement, TVA, statut de facture, paiement et caisse. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

### REC-TRV-007 — Caisse opérationnelle et transfert central

| Champ | Valeur |
| --- | --- |
| Module et fonction | SAV ou Magasin, trésorerie |
| Objectif | Vérifier le débit à l’émission et le crédit à la confirmation du transfert. |
| Permissions | Droits caisse opérationnelle, transfert et réception centrale. |
| Préconditions | Caisse fictive approvisionnée et compte central de même devise. |
| Données fictives | Caisse 200 000 FCFA ; transfert 80 000 FCFA. |
| Chemin | Caisse SAV ou Magasin → Transferts → Trésorerie. |
| Étapes | Constater le solde ; émettre le transfert de 80 000 ; lire le transit et les deux soldes ; confirmer la réception centrale ; vérifier l’historique. |
| Résultat attendu | Caisse 120 000 après émission ; 80 000 en transit jusqu’à confirmation ; compte central crédité après réception. |
| Conséquences dans les autres modules | Journal financier et comptabilité liés selon configuration ; aucun second encaissement créé. |
| Points à contrôler | Devise, agence, référence, acteur émetteur, acteur destinataire et traces d’annulation admissibles. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

### REC-TRV-008 — Écriture et rapprochement bancaire

| Champ | Valeur |
| --- | --- |
| Module et fonction | Trésorerie, comptabilité et banque |
| Objectif | Vérifier la distinction des mouvements, pièces comptables et relevés. |
| Permissions | treasury.reconciliation.view/import/validate_import/reconcile ; droits comptables requis. |
| Préconditions | Compte banque actif, mouvement de 100 000 FCFA et période comptable ouverte. |
| Données fictives | Relevé fictif avec crédit de 100 000 FCFA. |
| Chemin | Trésorerie → Opérations ; Comptabilité ; Rapprochement bancaire. |
| Étapes | Retrouver le mouvement ; contrôler son intégration comptable ; importer et prévisualiser le relevé ; corriger les colonnes si nécessaire ; valider ; rapprocher la ligne ; lire le reste nul. |
| Résultat attendu | Lien bancaire unique et montants soldés ; import sans mouvement nouveau. |
| Conséquences dans les autres modules | Écriture et journal restent distincts de la preuve bancaire. |
| Points à contrôler | Date, compte, sens, devise, ligne, allocation, pièce et historique. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

### REC-TRV-009 — Salarié, contrat et rémunération

| Champ | Valeur |
| --- | --- |
| Module et fonction | RH, utilisateurs, budget et trésorerie |
| Objectif | Vérifier la chaîne contrat, préparation mensuelle et paiement. |
| Permissions | Droits RH personnel/contrat/salaire/cotisation/rémunération et droits budgétaires/financiers. |
| Préconditions | Employé fictif actif, contrat, salaire et budget compatibles. |
| Données fictives | Salaire de base 400 000 FCFA, prime 50 000 FCFA et cotisation patronale 25 000 FCFA. |
| Chemin | RH → Personnel → Configuration salariale → Salaires et rémunérations → Budgets & Dépenses. |
| Étapes | Créer employé ; activer contrat ; définir salaire et prime ; affecter cotisation ; préparer le mois ; contrôler brut/net/charge patronale ; soumettre, valider, imputer et approuver ; décaisser une part. |
| Résultat attendu | Calcul et instantané cohérents ; montant payé et reste évoluent seulement au décaissement. |
| Conséquences dans les autres modules | Budget et trésorerie montrent engagement et sortie ; historique salarial conservé. |
| Points à contrôler | Agence, confidentialité, période AAAA-MM, assiette, part salariale/patronale et solde. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

### REC-TRV-010 — Budget, dépense et réservation

| Champ | Valeur |
| --- | --- |
| Module et fonction | RH Budgets & Dépenses et trésorerie |
| Objectif | Vérifier qu’une approbation et une réservation ne sont pas des paiements. |
| Permissions | Droits de budget, dépense, couverture et réservation. |
| Préconditions | Budget et compte fictifs actifs de même devise. |
| Données fictives | Enveloppe 1 000 000 FCFA, dépense 400 000 FCFA, réservation 300 000 FCFA. |
| Chemin | RH → Budgets & Dépenses → Trésorerie → Engagements. |
| Étapes | Créer et approuver budget ; créer, soumettre et approuver dépense ; réserver 300 000 ; lire disponible et engagé ; effectuer un décaissement partiel distinct. |
| Résultat attendu | Aucun mouvement de fonds avant le décaissement ; réservation et paiement tracés séparément. |
| Conséquences dans les autres modules | Couverture et journal financier évoluent à leurs étapes propres. |
| Points à contrôler | Statuts, liquidités libres, reste à payer, agence, devise et historique des décisions. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

### REC-TRV-011 — GED et archives officielles

| Champ | Valeur |
| --- | --- |
| Module et fonction | GED, Paramètres et facturation |
| Objectif | Vérifier la différence entre dépôt, document généré et archive officielle. |
| Permissions | ged.view/upload/archive ; droit métier sur le document officiel ; droits de configuration. |
| Préconditions | Catégorie/type actifs, dossier fictif et facture fictive émise. |
| Données fictives | Justificatif fictif et facture officielle de recette. |
| Chemin | Paramètres Concession → Documents et GED ; GED ; Facturation. |
| Étapes | Déposer et rattacher le justificatif ; ouvrir aperçu et détails ; archiver puis restaurer ; émettre la facture ; retrouver son PDF officiel ; modifier une marque pour les futurs documents seulement. |
| Résultat attendu | Justificatif réversible et document officiel historique inchangé. |
| Conséquences dans les autres modules | Dossier, GED et facturation conservent leurs liens et empreintes. |
| Points à contrôler | Agence, permission, type, rattachement, SHA-256, signature, cachet et date. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

### REC-TRV-012 — Cloisonnement inter-agences et sécurité

| Champ | Valeur |
| --- | --- |
| Module et fonction | Utilisateurs, RH, finance, GED et notifications |
| Objectif | Vérifier que les droits OWN et AGENCY s’appliquent aussi aux listes et pièces liées. |
| Permissions | Comptes fictifs avec rôles OWN et AGENCY dans agences A et B. |
| Préconditions | Dossiers fictifs de chaque agence, dont salaire et document sensible. |
| Données fictives | Deux collaborateurs fictifs et dossiers distincts. |
| Chemin | Sélecteur agence → modules RH, Trésorerie, GED, Notifications. |
| Étapes | Ouvrir la session OWN en A, consulter ses dossiers ; tenter un dossier d’autrui ; ouvrir AGENCY en A ; changer vers B si autorisé ; répéter les consultations et actions. |
| Résultat attendu | Aucune fuite de données ou d’action entre agences ; OWN reste limité au propriétaire applicable. |
| Conséquences dans les autres modules | Menus, notifications, pièces GED et exports suivent le même périmètre. |
| Points à contrôler | Agence active, propriétaire, rôle, droit exact, salaire confidentiel et accès aux archives. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |

## 27. Navigation et pilotage

### REC-NAV-001 — Tableau de bord, portail et recherche globale

| Champ | Valeur |
| --- | --- |
| Module et fonction | Tableau de bord, Portail des Modules, recherche globale et création rapide. |
| Objectif | Vérifier l’accès aux ressources autorisées depuis les entrées communes. |
| Permissions | Compte de recette avec droits de consultation de deux modules et un droit de création. |
| Préconditions | Dossiers fictifs existants dans l’agence active. |
| Données fictives | VIN et facture fictifs ; agence A puis B autorisée. |
| Chemin | `/dashboard`, `/modules`, en-tête de l’application. |
| Étapes | 1. Lire les cartes et ouvrir leur liste source. 2. Ouvrir un module depuis le portail. 3. Chercher un VIN avec Ctrl+K et ouvrir la fiche. 4. Ouvrir **Création rapide d’une opération** et vérifier les choix disponibles sans enregistrer. 5. Changer d’agence et répéter. |
| Résultat attendu | Indicateurs et raccourcis suivent l’agence et les permissions ; recherche et actions rapides n’exposent que les ressources autorisées. |
| Conséquences dans les autres modules | Navigation seulement ; aucune donnée créée par l’ouverture d’une fiche ou d’un formulaire. |
| Points à contrôler | Agence, permission, résultat vide, erreur distincte, lien source et fermeture du formulaire. |
| Résultat constaté | À renseigner par le responsable. |
| Statut de recette | À tester |
| Observations | À renseigner par le responsable. |
