# Guide de paramétrage comptable et financier — LCA

**Destinataires : responsable du projet et Work.** Ce guide décrit les mécanismes présents après le correctif de stabilisation. Les comptes, journaux, natures fiscales, méthodes de valorisation et politiques d'amortissement réels restent à valider par la comptabilité LCA. Les objets déclarés dans le bilan Work antérieur (plan, périodes, journaux et caisses) doivent être relus dans l'ERP avant tout ajout ; ne pas les recréer par principe.

## 1. Préparer l'exercice

Chemin : **Trésorerie > Comptabilité > Exercices**. Vérifier agence active, dates, périodes et absence de chevauchement. L'ouverture exige la permission **accounting.fiscal.manage** en scope **AGENCY**. Elle ne crée ni écriture, ni report, ni solde, ni mouvement et n'active aucun schéma. Elle autorise une comptabilisation définitive seulement si la période de la date comptable est également ouverte.

Dans un exercice en **brouillon**, la préparation et la validation d'une écriture manuelle restent possibles ; sa comptabilisation est refusée. Une période fermée interdit une nouvelle préparation et une nouvelle comptabilisation. Un exercice clos interdit une nouvelle préparation et toute écriture définitive. Une contrepassation s'inscrit dans un exercice et une période **ouverts** à la date de contrepassation, sans altérer rétrospectivement un exercice clos. Les écritures historiques déjà postées dans un exercice auparavant en brouillon restent conservées ; leur examen relève du contrôle comptable.

Vérifier les comptes **actifs et imputables** et le journal actif avant de paramétrer un schéma. Un compte de regroupement ne peut pas être utilisé dans une ligne d'écriture, une liaison ou une ligne à compte fixe. La création d'un compte ou d'un journal ne décide pas à elle seule de son usage métier.

## 2. Liaisons comptables centrales et opérationnelles

Chemin : **Trésorerie > Comptabilité > Liaisons**.

| Liaison | Saisie | Résolution |
|---|---|---|
| Compte central | Compte financier central et compte comptable imputable de classe 5 | Par compte financier, agence, activité et date de l'événement. |
| Caisse SAV | Dans « Liaisons des caisses opérationnelles », choisir une caisse SAV et un compte imputable de classe 5 | Même mécanisme de liaison comptable, appliqué au compte financier de la caisse SAV. |
| Caisse Magasin | Même panneau, caisse Magasin et compte imputable de classe 5 | Même mécanisme, dans l'agence active. |
| Fonds en transit SAV | Dans « Fonds en transit », service SAV, compte imputable de classe 5, début et fin éventuelle | Par agence, service et date de l'événement. |
| Fonds en transit Magasin | Même panneau, service Magasin | Résolution séparée du SAV. |

Les caisses opérationnelles restent exclues du sélecteur des destinations **centrales**. Leur liaison comptable ne change pas leur solde financier ni leur autonomie. Une liaison de transit active ne peut pas chevaucher une autre liaison active du même service et de la même agence. Pour changer de compte, clore la liaison en cours à une date prospective, puis créer la suivante à une date ultérieure ; l'ancienne ligne reste disponible pour ses dates historiques. La clôture et la création sont auditées.

Pour un transfert d'une caisse SAV ou Magasin vers le centre, configurer des schémas distincts pour **départ**, **réception** et **restitution**. Au départ : débit du transit du service, crédit de la caisse du service. À la réception : débit de la caisse centrale, crédit du transit du service. Après une annulation avec restitution effective : débit de la caisse du service, crédit du transit. Les lignes peuvent choisir **Liaison du compte financier** ou **Liaison des fonds en transit**. Ne pas imposer de numéro de compte dans le moteur. Pour le retour depuis le centre, utiliser les deux événements de retour : sortie centrale, puis entrée opérationnelle, avec la même logique de transit à faire valider. Un paiement électronique reçu directement au centre ne crée pas de transit opérationnel.

Les affectations de paiement SAV et Magasin demeurent dans leurs panneaux métier respectifs ; elles dirigent l'argent et ne remplacent pas une liaison comptable. Les affectations centrales restent dans **Trésorerie > Flux automatiques**. Ne pas confondre l'activation des flux financiers, l'ouverture d'exercice et l'activation des schémas.

## 3. Schémas : critères, montants et activation

Chemin : **Trésorerie > Comptabilité > Schémas**. Le nouveau schéma naît **en brouillon**. Le formulaire demande code, intitulé, domaine métier, événement, journal, prise d'effet et au moins deux lignes. Le **domaine métier** est un libellé de classement, sans effet de sélection. Les critères de sélection actuellement pris en charge sont :

- **Service SAV ou Magasin** pour les événements opérationnels ; une ligne de transit exige le service explicite.
- **Entrée ou sortie** pour le mouvement financier générique.
- **Type de facture** enregistré (véhicule, atelier, pièces, accessoires, autre ou manuelle), **nature du véhicule** neuf, occasion ou mixte et **origine** standard ou complément de livraison pour une facture client. La nature est figée sur les nouvelles lignes de facture ; les lignes historiques sans preuve restent sans nature attribuée.
- **Nature de facture fournisseur** biens ou services pour la constatation de la dette et son éventuel avoir.
- **Agence** et dates d'effet, en conservant la priorité existante du schéma d'agence sur un schéma global.

Les critères sont comparés aux champs structurés de l'événement, jamais au libellé libre. Deux schémas actifs du même événement et de la même portée sont refusés si leurs dates et conditions se recouvrent. Un schéma générique ne peut pas coexister dans une zone ambiguë avec un schéma spécifique. Une absence de correspondance ou une ambiguïté place l'événement en régularisation. La sélection d'un schéma ne garantit pas l'équilibre d'une écriture : celui-ci est encore contrôlé transactionnellement sur les montants réels.

**Sources de montants :** Total, Montant hors taxe, Taxe et Montant de l'événement. Pour une facture client, les lignes de produit peuvent aussi utiliser Véhicules HT, Véhicules neufs HT, Véhicules d'occasion HT, Pièces HT, Accessoires HT, Main-d'œuvre HT, Diagnostic HT, Services de livraison HT et Autres lignes HT. Ces catégories sont déduites des références structurées et de la nature figée sur les lignes ; une ligne historique sans nature démontrable ne peut alimenter la ventilation VN/VO. Une ligne non classable de façon fiable va dans **Autres lignes HT** ; elle n'est pas devinée à partir de son texte. La somme HT et la TVA des lignes sont rapprochées exactement des montants enregistrés dans l'en-tête. Une discordance ou l'absence des lignes source bloque l'écriture avec un motif de régularisation. Une déduction de diagnostic conservée comme ligne négative inverse le sens de cette composante ; elle ne recrée pas le diagnostic déjà facturé. La TVA nulle omet sa ligne. Les comptes pour chaque nature restent à choisir par la comptabilité.

Si un schéma de facture utilise des catégories HT, il ne doit pas y ajouter le sous-total HT agrégé ; chaque catégorie apparaît au plus une fois au crédit. Le total client reste une ligne au débit et la taxe éventuelle une ligne distincte. Les factures fournisseurs conservent leurs sources agrégées. Les nouveaux avoirs clients et fournisseurs enregistrent les lignes d'origine et montants corrigés lorsqu'une allocation explicite est fournie ; les avoirs historiques dépourvus de cette information ne sont jamais ventilés par hypothèse. Les avoirs clients ventilés peuvent utiliser les composantes économiques de leurs lignes. Un schéma dont les sources ne sont pas présentes dans l'événement est refusé à l'activation ou régularisé à l'exécution. La rémunération validée dispose des sources brut, cotisation patronale, net à payer, dette sociale et retenue pour congé ; les comptes restent à choisir.

L'activation exige une **date de mise en service au plus tôt le lendemain**, distincte de la prise d'effet. Avant activation, le moteur vérifie journal, comptes fixes actifs/imputables, liaisons de transit nécessaires, sources, lignes, chevauchements et agence. La date d'activation est enregistrée et auditée. Le worker ne sélectionne un nouveau schéma ni avant sa date d'activation réelle, ni pour une date d'événement antérieure à cette borne. Les schémas historiques actifs sont préservés avec une borne d'activation nulle ; les examiner individuellement avant toute mise en service. La création du brouillon, la migration et l'ouverture d'exercice ne génèrent aucune écriture historique.

## 4. Les événements effectivement disponibles

Les événements du moteur après ce correctif sont :

| Opération | Événement | Données utilisables et précaution |
|---|---|---|
| Facture client VN/VO, SAV, Magasin ou livraison | INVOICE_ISSUED | Total, HT net, taxe ; catégories HT si lignes source réconciliées. Type, nature VN/VO figée et origine de livraison servent de conditions. Les lignes `DELIVERY_SERVICE` alimentent Services de livraison HT. Les lignes historiques non documentées restent sans nature VN/VO. |
| Encaissement client | PAYMENT_CONFIRMED | Montant et compte financier ; distinct de la facture. |
| Annulation d'encaissement | PAYMENT_CANCELLED | Contrepassation dédiée de l'encaissement déjà posté, ou neutralisation sans écriture si celui-ci n'a pas été posté. Aucun schéma additionnel. |
| Avoir client | CREDIT_NOTE_ISSUED | Montant et lignes d'origine corrigées pour les nouveaux avoirs avec allocation explicite ; ancien avoir sans allocation en régularisation si une ventilation est requise. |
| Remboursement client | PAYMENT_REFUNDED | Montant et compte financier ; distinct de l'avoir et de l'annulation. |
| Facture fournisseur validée | SUPPLIER_INVOICE_VALIDATED | Total, HT et taxe agrégés ; nature stock/charge/immobilisation à valider. |
| Avoir fournisseur validé | SUPPLIER_CREDIT_VALIDATED | Montant et allocation explicite des lignes fournisseur pour les nouveaux avoirs ; nature fiscale à valider. |
| Règlement fournisseur | SUPPLIER_PAYMENT_POSTED | Décaissement lié à la facture validée : débit de dette, crédit du compte financier, sans nouvelle charge. |
| Rémunération validée | HR_REMUNERATION_VALIDATED | Constatation des charges, du salaire net et de la dette sociale depuis les montants RH définitifs, sans exposer les données salariales à un autre périmètre. |
| Règlement de rémunération | HR_REMUNERATION_PAYMENT_POSTED | Décaissement lié à la rémunération validée : apurement du net à payer. |
| Règlement des cotisations | HR_SOCIAL_PAYMENT_POSTED | Décaissement lié à l'obligation sociale : apurement de la dette sociale. |
| Décaissement budgétaire | BUDGET_DISBURSEMENT_POSTED | Montant et compte financier pour les dépenses génériques ; les règlements déjà liés à une facture fournisseur ou à une rémunération n'entrent pas dans cet événement. |
| Mouvement financier | TREASURY_MANUAL_POSTED | Montant, compte et sens entrée/sortie ; les transferts et sources dédiées sont exclus. Une sortie déjà contrepassée avant comptabilisation est ignorée avec tentative tracée. |
| Départ opérationnel | OPERATIONAL_TRANSFER_DEPARTED | Montant, service, caisse source et transfert. |
| Réception opérationnelle | OPERATIONAL_TRANSFER_RECEIVED | Montant, service, destination centrale et transfert. |
| Restitution opérationnelle | OPERATIONAL_TRANSFER_CANCELLED | Montant, service et caisse source. |
| Dépense de caisse opérationnelle | OPERATIONAL_EXPENSE_POSTED | Montant, service et caisse ; nature de la charge à valider. |
| Retour depuis le centre | OPERATIONAL_RECOVERY_OUT | Jambe centrale du retour, montant et service. |
| Retour vers la caisse opérationnelle | OPERATIONAL_RECOVERY_IN | Jambe caisse du retour, montant et service. |

Les acquisitions internes et les immobilisations suivent leur service de qualification et leur écriture liée ; une facture fournisseur validée peut être liée à l'acquisition si agence, référence, montant, devise et classe du compte concordent. Les dotations suivent l'échéancier et le service dédié. Ne pas créer un second événement automatique qui doublerait ces écritures. Une dotation ne peut être préparée/comptabilisée qu'une fois et dans une période ouverte.

Les factures internes SAV–Magasin sont conservées dans `sav_parts_internal_invoices`, séparément des factures clients `invoices`. Elles ne sont pas découvertes comme `INVOICE_ISSUED` par le moteur comptable. Les paiements internes transfèrent des fonds entre caisses ; aucune recette externe supplémentaire ne doit être paramétrée sur ce transfert. La facture finale au client produit son seul événement de vente externe selon ses lignes réelles.

Les variations de stock ne reçoivent pas de déclencheur comptable supplémentaire dans ce correctif. Une politique de stock, un plan de comptes, une méthode d'amortissement et les traitements fiscaux des avoirs exigent des décisions métier documentées avant schéma définitif.

Pour les rémunérations, activer d'abord un schéma de constatation fondé sur les montants RH définitifs. Après validation de la rémunération, l'engagement budgétaire du salaire net suit le circuit existant. La dette sociale dispose d'un **engagement distinct**, créé explicitement pour la même rémunération avec un budget compatible ; cet engagement doit être approuvé avant le règlement des cotisations. Les paiements du salaire et des cotisations sont deux opérations distinctes et ne créent pas une deuxième charge. Les routes de création et de paiement de l'obligation sociale exigent les permissions RH et budgétaires applicables en scope **AGENCY** ; les données salariales ne sont pas ouvertes à un utilisateur dépourvu du droit de consultation des salaires.

## 5. Mise en service et historique

1. Relire les écritures déjà postées, les schémas actifs historiques et les événements **en attente**, **en échec** et **à régulariser** dans l'agence. Vérifier les clés source et les éventuelles contrepassations.
2. Configurer les comptes, journaux, liaisons centrales, caisses opérationnelles et transit, puis préparer les schémas en brouillon. Saisir les schémas SAV et Magasin séparément quand leurs comptes diffèrent.
3. Faire valider par la comptabilité les lignes et les catégories, puis définir une date de mise en service prospective. Activer uniquement les schémas dont les conditions et contreparties sont établies. Ouvrir l'exercice et les périodes seulement selon la décision du responsable.
4. Pour une reprise historique, consulter d'abord **GET /api/accounting/integrations/historical-preview** avec **from**, **to** et éventuellement **eventType**. L'API est en lecture seule, limitée à l'agence active et résume statuts, écritures déjà liées et mouvements contrepassés ; la liste d'exemples est plafonnée à 100. L'écran Intégrations permet aussi la lecture paginée. Aucun bouton de reprise générale n'est fourni.
5. Après décision explicite sur chaque cas, utiliser **Relancer** sur l'événement admissible, avec la permission **accounting.integration.retry**. Le service vérifie à nouveau l'agence, le schéma, l'exercice, la période, l'équilibre et l'unicité de la clé source. Si la sortie a été contrepassée avant toute écriture, l'original et l'inverse sont neutralisés avec une tentative historisée ; ne pas relancer isolément l'un des deux. Si l'original était déjà comptabilisé, l'inverse peut être comptabilisé selon son schéma pour annuler l'effet net, sans supprimer l'écriture originale.
6. Contrôler le grand livre, la balance, les références source et les tentatives. Une écriture postée est immuable ; sa correction suit une contrepassation autorisée dans une période ouverte.

**Matrice indicative, sans comptes imposés :** facture client = débit créance pour le total, crédits produits par natures et taxe éventuelle ; encaissement = débit compte financier lié, crédit créance ; facture fournisseur = débits achat/charge/stock/immobilisation et taxe selon décision comptable, crédit dette fournisseur ; règlement fournisseur = débit dette, crédit compte financier ; transfert opérationnel = transit du service entre caisse source et centre, sans recette ni charge ; amortissement = charge de dotation et amortissement cumulé selon la politique validée. Ces exemples ne sont pas des schémas prêts à activer.

Les tests automatisés sur données fictives démontrent les mécanismes techniques. La validation des comptes LCA, des cas fiscaux, des soldes réels et la recette fonctionnelle/visuelle restent à effectuer par le responsable du projet.

**État technique du 9 décembre 2026 :** une base fictive en version 180 contenant une écriture manuelle définitive, des écritures automatiques de facture et de règlement, ainsi qu'une contrepassation, a été migrée vers 183 puis rejouée. L'instantané des écritures, lignes, montants, dates, numéros et références est resté identique. Les contrôles de pagination des intégrations, d'arrondis et d'exports comptables PDF/CSV/XLSX ont réussi sur Node 22 et MySQL 8.4. Le backend et le frontend ont répondu HTTP 200 dans l'environnement isolé. La campagne globale des intégrations conditionnelles, le WSS/TLS et la couverture transversale des documents ERP ne sont pas encore qualifiés ; le [rapport consolidé](../../corrections/levee-reserves-finales-comptabilite-tresorerie-lca-01/rapport-final.md) décrit les réserves. Aucun schéma comptable définitif ne doit être déduit des valeurs fictives de ces essais.
