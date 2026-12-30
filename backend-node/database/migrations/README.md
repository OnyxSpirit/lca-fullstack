# Futures migrations

La migration `213_parts_third_party_payments.sql` rend optionnel le lien client
du règlement et de l'avoir d'une facture Magasin destinée à un tiers, comme
le lien déjà optionnel de la facture et de la vente directe. Le destinataire reste porté
par le snapshot de facture. Les paiements et clients historiques conservent
leur relation et la clé étrangère demeure active. La nouvelle facture issue
d'une commande client Magasin utilise la clé unique existante
`invoices.idempotency_key = part-order:<id>` : aucune facture ni référence
historique n'est réécrite.
Elle ajoute les droits de lecture et d'export du journal Magasin ; seuls les
rôles détenant déjà `parts.sale.view` à l'échelle `AGENCY` reçoivent ces droits
à la mise à niveau, sans octroi inter-agence ni portée supplémentaire.

La migration `212_sav_part_need_cancellation.sql` conserve les besoins de
pièces acceptés et ajoute la quantité annulée ainsi que chaque justification
individuelle. Elle ne déduit aucun mouvement physique : seuls les reliquats
non livrés peuvent être annulés, après libération des réservations actives.
Le contrôle OR03 exige ensuite que la quantité reçue et la quantité annulée
couvrent le besoin accepté, que chaque livraison soit reçue et que chaque
pièce reçue soit consommée ou retournée. La clé de requête rend l’annulation
idempotente. Les migrations 210 et 211 restent inchangées.

La migration `210_part_quotation_recipients_and_prices.sql` permet au devis
Magasin de porter un client enregistré ou l'identité propre d'un tiers. Elle
conserve les références client historiques et rend optionnel le lien client
de la commande issue du devis tiers. Elle ajoute l'historique des dérogations
au prix HT et le prix catalogue applicable aux nouvelles lignes. La valeur
historique non connue reste NULL. La permission
`parts.quotation.price_override` doit être attribuée explicitement par agence
avec un scope `OWN` ou `AGENCY` ; aucun rôle n'est élargi automatiquement.
Le prix catalogue et les écritures historiques ne sont pas réécrits.

La migration `209_internal_lca_workshop_ownership.sql` identifie les diagnostics
et OR dont le propriétaire est LCA, sans client, et conserve le propriétaire
`CUSTOMER` et le client obligatoire pour tous les dossiers historiques. Elle
ajoute l'origine du service et la date de restitution effective au stock.
La clé de réception interne empêche la duplication des réceptions groupées.
Une intervention LCA ne doit pas être assimilée à une vente client.

La migration `208_part_movement_valuation_snapshots.sql` conserve les coûts
calculés des mouvements prospectifs sans réécrire `part_movements` ni les
données historiques. Le statut `UNKNOWN` reste explicite ; une régularisation
documentée peut le résoudre, tandis qu'un coût déjà figé est immuable.
L'unicité de `accounting_entries.source_key` protège les imputations de stock
préparées par le circuit comptable existant.

La migration `207_stock_valuation_policies.sql` ajoute les politiques
prospectives de valorisation CUMP ou PEPS par pièce et agence, les ouvertures
de stock à coût initialement inconnu, les liens explicites entre retour et
sortie d'origine, ainsi que les révisions du coût individuel des véhicules par
VIN. Elle ne modifie aucun mouvement ou véhicule historique. Un coût ancien
inconnu reste `NULL` jusqu'à régularisation appuyée par une référence de
justificatif ; le prix d'achat courant ne sert jamais de reconstitution.
Les comptes et le régime d'inventaire sont des paramètres, non des valeurs
comptables imposées à LCA.

La migration `206_accounting_provider_components.sql` ajoute `WITHHOLDING`
aux composantes des schémas comptables configurables. Elle ne crée aucun schéma
ni compte automatique ; la constatation brute, la retenue et la dette nette
prestataire doivent être mappées explicitement par le comptable. Les schémas
existants conservent leur définition.

Les migrations `204_accounting_matching_analytics.sql` et
`205_accounting_regularizations.sql` ajoutent uniquement des structures
comptables optionnelles. Les lignes anciennes conservent une échéance `NULL` ;
la balance âgée utilise alors l'échéance de la facture source puis la date
comptable. Aucun lettrage ni axe analytique n'est attribué rétroactivement.
Les rapprochements partiels et les délettrages restent tracés par lots ; les
régularisations référencent des brouillons créés par le moteur d'écritures
existant et leur contrepassation utilise sa fonction de période ouverte.
Les comptes, axes et dates de contrepassation sont paramétrés par l'utilisateur
comptable, sans plan de comptes fictif injecté dans l'ERP principal.

La migration `201_accounting_statement_note_subtables.sql` ajoute des grilles
nommées et ordonnées pour une même note, nécessaires notamment à la note 5 du
système normal (actif et dettes circulants HAO). Elle n'altère ni les tableaux
uniques créés par la migration 200, ni les états historiques. Un brouillon peut
choisir le tableau unique historique ou plusieurs grilles distinctes.

La migration `200_accounting_statement_note_tables.sql` permet de définir des
colonnes typées pour les tableaux des notes annexes, sans remplir ni modifier
les notes historiques. Ce stockage contient au plus un tableau par section. Le runner
existant vérifie la définition de la table et de sa contrainte au rejeu.

La migration `199_accounting_statement_formula_lines.sql` ajoute des règles de
source facultatives aux postes élémentaires du tableau des flux SYSCOHADA normal.
Ces règles appartiennent au modèle comptable existant, sont modifiables seulement
sur brouillon non utilisé et ne reclassent aucun modèle ou état historique.

La migration `198_accounting_statement_cash_flow_category.sql` ajoute une
catégorie facultative aux correspondances du tableau des flux : exploitation,
investissement ou financement. Les modèles historiques conservent `NULL` et
aucune classification n'est déduite de leurs codes ou comptes. Les nouveaux
modèles détaillés doivent être paramétrés et validés explicitement.

La migration `197_accounting_statement_note_reference.sql` ajoute un renvoi
facultatif aux notes sur les correspondances des états financiers. Les modèles
et exécutions historiques restent inchangés ; aucun renvoi n'est déduit des
comptes sans paramétrage professionnel.

La migration `196_accounting_statement_note_sections.sql` ajoute des sections
configurables aux modèles de notes existants. Une section peut puiser un montant
dans les correspondances comptables ou exiger une information complémentaire
sans montant ; son caractère obligatoire et sa source documentaire sont
explicites. Les anciens modèles et états enregistrés ne sont pas réécrits.

La migration `195_accounting_statement_balance_components.sql` ajoute deux
attributs optionnels aux correspondances du bilan : côté actif/passif et
composante brute, amortissement ou dépréciation. Les modèles historiques
restent sans attribution artificielle ; un modèle détaillé doit être paramétré
explicitement avant calcul de ses colonnes et de son équilibre.

La migration `194_accounting_fixed_asset_inventory.sql` rattache les constats
physiques à la fiche d'immobilisation existante. Elle conserve la quantité
comptable et la quantité affectée au moment du constat, sans corriger
automatiquement un écart et sans attribuer une identité fictive aux biens
historiques. Les références de constat sont uniques par fiche.

La migration `193_hr_asset_assignment_link.sql` ajoute un lien optionnel entre
une affectation de stock interne RH et une fiche d'immobilisation. Les lignes
historiques restent `NULL` sans attribution artificielle. L'API vérifie que
l'actif provient du même article et de la même agence, puis borne la quantité
encore affectée à la quantité de l'actif sous verrou transactionnel. Un retour
libère cette capacité sans modifier la valeur comptable ni les écritures.
La qualification utilise une copie fictive niveau 192 sauvegardée et un test
HTTP/MySQL de dépassement puis de retour ; aucune sauvegarde réelle n'est
disponible.

La migration `192_accounting_carryforward_detail.sql` ajoute à chaque ligne
comptable des dimensions de tiers optionnelles et un lien explicite entre un
report à nouveau et ses écritures d'ouverture par agence et devise. Elle ne
réécrit aucune écriture antérieure. Les lignes historiques continuent de lire
le tiers de la pièce ; les nouvelles lignes de report conservent le tiers
directement. La préparation du report exige deux exercices consécutifs, un
exercice source clos, un journal d'ouverture actif, une période destination
ouverte, des soldes équilibrés par agence et devise et l'absence d'écriture
déjà comptabilisée dans l'exercice destination. L'unicité des liens et de la
clé source protège le rejeu. La preuve sur sauvegarde historique réelle reste
indisponible ; la qualification est réalisée sur copie fictive restaurée et
installation fraîche isolée.

La migration `191_grouped_repair_quote_revisions.sql` attribue la révision 1
aux devis SAV globaux historiques. Chaque nouvelle émission après révision
utilise un nouveau numéro et une nouvelle clé d'archive ; la révision ne crée
ni OR ni mouvement financier.

La migration `190_diagnostic_document_policies.sql` distingue les politiques
de signature et de cachet du devis de diagnostic et du rapport de diagnostic.
Elle recopie les autorisations des types SAV antérieurs sans modifier leurs
archives. La catégorie GED courante porte le code `SAV_ATELIER` ; les deux
premières étapes compatibles avec un ancien code `WORKSHOP` sont sans effet sur
ce schéma, et les étapes finales insèrent les deux types dans `SAV_ATELIER`.
Lors de la qualification sur la base isolée `lca_fin01_test`, une première
tentative a échoué avant journalisation sur une ambiguïté SQL ; après correction,
les étapes 1 et 2 ont été journalisées sans insertion. Une autre ambiguïté a
interrompu l'étape 3 avant journalisation. Seules les étapes non appliquées ont
ensuite été corrigées et prolongées ; le runner existant a repris jusqu'à la
fin. Les étapes déjà journalisées n'ont pas été modifiées. Le rejeu a produit
zéro avertissement, et une installation fraîche isolée a appliqué la version
finale jusqu'à la migration 190. Les types et politiques copiées ont été
vérifiés dans la base de qualification ; aucun journal ni checksum n'a été
contourné.

La migration `189_repair_quote_revisions.sql` ajoute un compteur de révision au
devis de réparation du diagnostic SAV. Les devis historiques restent en
révision 1 et leurs archives sont conservées. Une révision ultérieure exige
l'archive précédente, repasse par le chiffrage puis reçoit une nouvelle
référence, une nouvelle archive et une nouvelle décision du client. Aucun OR
ni mouvement financier n'est créé par l'ouverture de la révision.

La migration `186_proforma_direct_recipient.sql` autorise une pro forma sans
`customer_id` uniquement lorsqu'un instantané JSON de destinataire direct est
présent. Elle conserve les liens clients historiques et ajoute une contrainte
de présence du destinataire. La création d'un client reste une action explicite
à la transformation en vente ; aucune reprise automatique ni modification des
archives officielles antérieures n'est effectuée.

Ce dossier conserve l'historique d'upgrade additif des bases existantes. La
baseline fraîche 071 absorbe désormais les migrations 034–071 ; le runner les
applique encore aux bases historiques selon leur journal `schema_migrations`.
Un marqueur consolidé `baseline_001_N` est un marqueur de plage : il prouve
que toutes les migrations de version inférieure ou égale à `N` sont déjà
incorporées, même sans ligne individuelle. Les lignes individuelles redondantes
et leurs anciennes traces d'étapes sous ce niveau restent conservées mais ne
sont pas rejouées. Une trace `FAILED_PARTIAL` au-dessus du niveau consolidé
reste en revanche bloquante et exige une réconciliation explicite.
Les migrations 034–037 prolongent le RBAC et le workflow SAV. La migration
`038_payment_refunds.sql` ajoute le registre central immuable des remboursements
partiels. Chaque remboursement est idempotent et relie explicitement un paiement,
sa facture et l’avoir appliqué qui le justifie. La migration 039 ajoute les états
et métadonnées minimales du workflow d'abandon OR ainsi que le type de restitution.
Les anciens remboursements portés
par `payments.status='refunded'` restent lus séparément et ne sont pas recopiés.
La numérotation continue sans doublon. Les migrations 001–033 de
`../legacy-migrations/` ne sont jamais parcourues par le runner.

La migration `050_vehicle_locations_and_sale_cost_snapshots.sql` sépare les
affectations physiques véhicule des emplacements Pièces/Atelier. Seuls les
anciens emplacements `showroom` et `yard` réellement utilisés sont repris ; les
types ambigus restent « Non affecté ». Chaque transfert passe par
`vehicle_movements`. Elle ajoute aussi les cinq composantes de coût snapshotées
sur `sale_items` afin de stabiliser la marge historique. Le reporting conserve
un fallback explicite vers le coût courant uniquement pour les ventes anciennes
qui ne disposent pas de snapshot.

La migration `051_supplier_business_qualifications.sql` qualifie le référentiel
central des fournisseurs. Les fournisseurs historiques restent fournisseurs de
pièces et ne deviennent fournisseurs de véhicules qu'après choix explicite.

La migration `052_showroom_visit_origin.sql` persiste l'origine Showroom ou CRM
de chaque nouvelle visite. Les lignes historiques restent conservativement en
origine Showroom. Le retour d'un essai créé explicitement depuis le CRM clôture
ainsi atomiquement sa visite sans modifier le parcours Showroom direct.

La migration `070_vehicle_commercial_origin.sql` conserve `vehicles` comme
identité unique tout en séparant l'origine commerciale (`CONCESSION`, `EXTERNAL`,
`UNKNOWN`) de la présence dans le stock commercial. Les lignes historiques
restent visibles dans le stock mais conservent une origine `UNKNOWN`; aucune
reclassification approximative n'est effectuée. `customer_vehicles` porte les
relations client–véhicule courantes et historiques avec leur source, tandis que
chaque nouvel OR photographie l'origine du véhicule. Le VIN devient nullable
pour préparer le parcours Atelier, mais reste unique lorsqu'il est renseigné et
les créations commerciales continuent d'exiger un VIN réel de 17 caractères.
Une description marque/modèle hors catalogue est possible sans créer de fausse
version commerciale. Cette phase ne livre aucune interface ni API de création
de véhicule extérieur et n'attribue aucune permission supplémentaire.

La migration `071_workshop_external_vehicle_permissions.sql` ajoute uniquement
les cinq capacités RBAC nécessaires aux API Atelier de recherche, création de
véhicule extérieur, association, consultation et clôture. Elle n'attribue ces
permissions à aucun rôle : leur délégation et leur scope restent explicites.

La migration `072_budget_expense_approval_workflows.sql` ajoute les circuits
d’approbation des budgets et dépenses sans reconstruire Treasury. Les budgets
antérieurs non brouillons sont identifiés comme historiques. Les dépenses
antérieures restent approuvées et engagées, sans approbateur ni date fabriqués.
Les nouvelles dépenses ne consomment l’enveloppe qu’à leur approbation et seul
leur décaissement effectif produit un mouvement Treasury.

La migration `073_treasury_reservations_and_coverage.sql` ajoute des réservations
de liquidités auditables, sans créer ni modifier de mouvement Treasury. Seuls les
comptes actifs `CASH` et `BANK` sont éligibles ; `OTHER` est exclu. Les montants
sont isolés par devise et périmètre. Une réservation active est bornée par le
reste à payer de la dépense approuvée et par le solde courant non affecté du
compte, avec verrouillage transactionnel du compte et de la dépense. Un
décaissement explicitement lié la consomme partiellement ou totalement sans
second mouvement. Une contrepassation ne la recrée pas automatiquement. Les
sorties non liées restent compatibles avec les flux historiques : elles ne sont
pas bloquées transversalement, mais la couverture signale toute insuffisance.
Le scope `OWN` est refusé pour ces ressources financières collectives.

La migration `074_hr_remunerations_financial_integration.sql` ajoute des dossiers
de rémunération mensuels figés sans constituer un moteur de paie. Le salaire est
celui de `salary_history` applicable à la fin de période et seules les primes
`APPROVED` non encore liées sont snapshotées. Validation et paiement ont des
états distincts. L'imputation crée une unique dépense FIN-02, puis les paiements
réutilisent exclusivement le décaissement budgétaire Treasury et, lorsqu'elle
est indiquée, la consommation de réservation FIN-03. Aucun backfill, cotisation,
retenue, proratisation ou mouvement Treasury fictif n'est créé. Les montants
restent protégés par les permissions `hr.remuneration.*` et les scopes RH.

La migration `053_concession_document_identity.sql` complète l'identité légale
canonique de la concession avec le RCCM, le RIB documentaire et le site web.
Le NIU reste exclusivement porté par `concessions.tax_identifier`. Les champs
ajoutés sont optionnels et ne modifient aucune donnée historique.

La migration `054_treasury_foundation.sql` crée les comptes de trésorerie,
catégories concession, transferts et journal append-only. Elle ajoute les cinq
permissions granulaires du domaine.

La migration `055_treasury_flow_integration.sql` ajoute, sans reprise de données,
le mapping agence + moyen de paiement vers un compte de trésorerie et l'activation
explicite par concession. Elle conserve le moyen des règlements constructeur. Les
événements confirmés après activation sont écrits atomiquement dans Treasury ;
les factures, avoirs, budgets et événements antérieurs ne sont jamais backfillés.

La migration `056_treasury_source_event_global_uniqueness.sql` porte de façon
additive le renforcement d'idempotence Treasury : l'unicité initialement publiée
par 054 incluait le compte ; 056 vérifie d'abord l'absence de doublons inter-comptes,
puis rend `(source_type, source_id, event_type)` globalement unique.

La migration `045_customer_identity_per_agency.sql` définit l’identité client
par agence. L’e-mail (`TRIM`, insensible à la casse) et le téléphone (caractères
non numériques retirés, sans conversion national/international) disposent de
colonnes générées et d’index uniques distincts avec `agency_id`. Chaque valeur
reste nullable. Le préflight signale uniquement le type et le nombre de groupes
incompatibles, sans afficher les coordonnées et sans fusion automatique.

La migration `147_document_policy_signer.sql` ajoute un signataire facultatif aux politiques documentaires. Les politiques existantes gardent leur valeur nulle et leur comportement de signature actuel. Le signataire désigné reste soumis aux habilitations de l’agence à chaque génération. Les archives et les versions de marques déjà enregistrées sont conservées.

La migration `148_hr_reference_sequences.sql` ajoute deux compteurs transactionnels
pour les références RH (`EMPLOYEE` et `PROVIDER`). Les références déjà attribuées
restent intactes. La première attribution de chaque type prend en compte le plus
grand numéro historique conforme au préfixe correspondant ; chaque attribution
ultérieure verrouille la ligne du compteur avec InnoDB. Les contraintes `UNIQUE`
existantes sur `employee_profiles.employee_number` et
`provider_profiles.provider_code` restent la dernière protection contre une
collision. L'application de cette migration sur MySQL 8.4 et sa reprise doivent
être qualifiées sur une instance isolée avant mise en service.

La migration `149_employee_agency_assignments.sql` ajoute les rattachements
explicites des employés aux agences, avec une seule ligne par couple employé et
agence et un état actif ou inactif. Elle reprend chaque agence principale
historique sans retirer les relations RH existantes. Son étape DDL avait été
appliquée sur la seule instance MySQL isolée de qualification avant qu'une
ambiguïté SQL de l'étape DML soit constatée ; aucune ligne de rattachement ni
trace de cette étape DML n'avait été créée. Avec l'autorisation explicite du
responsable du projet, cette étape non exécutée a été corrigée en qualifiant
`employee_agency_assignments.id` dans la clause de duplication, puis reprise par
le runner officiel. Cette récupération exceptionnelle ne concerne aucun
environnement persistant exploité par le projet.

La migration `150_workshop_employee_technician_projection.sql` relie le registre
atelier existant à l'identité RH. Le compte ERP devient facultatif pour un
technicien ; les anciennes lignes conservent leur identifiant et leurs liens
historiques. Les contraintes vérifient l'unicité de la projection RH par agence.
Les nouvelles sélections restent déterminées par la qualification RH et le
rattachement actif à l'agence, non par la présence d'une projection atelier.

La migration `151_sav_diagnostic_technical_report.sql` complète, sans reprise des
lignes historiques, le dossier technique du diagnostic SAV (état et détail de
la cause, observations complémentaires) et les lignes de main-d’œuvre avec
leur barème et ses libellés figés. Les valeurs historiques restent NULL ; leur
absence est affichée explicitement. L'exécution sur une base persistante rend
ce fichier immuable ; toute adaptation future utilisera un numéro supérieur.

La migration `152_sav_diagnostic_recommendations.sql` ajoute les préconisations
structurées liées aux pièces et aux barèmes en conservant les descriptions
libres et toutes les données historiques. Une ligne de devis peut référencer
une préconisation au plus une fois par diagnostic. Aucune réservation ni
mutation de stock n'est déclenchée par cette table.

La migration `153_operational_finance_foundation.sql` ajoute les liens entre
comptes opérationnels SAV/Magasin, moyens de paiement et destinations réelles,
ainsi que les mouvements de départ, réception et restitution des transferts et
les dépenses justifiées. Les mouvements financiers restent dans
`treasury_movements`. Aucun paiement ni transfert historique n'est repris ou
recrédité automatiquement. Les nouvelles permissions ne sont accordées à
aucun rôle métier. Le schéma comptable des fonds en transit est configuré par
agence dans les schémas existants, sans numéro de compte imposé.

La migration `160_bank_value_date_only.sql` rend `bank_statement_lines.operation_date`
facultative et impose qu'une ligne conserve au moins une date réelle parmi la
date d'opération et la date de valeur. Aucune date historique n'est modifiée.
Pour une ligne dotée uniquement d'une date de valeur, le rapprochement emploie
cette date comme référence sans remplir artificiellement la date d'opération.
La migration est appliquée par le runner existant ; son unique instruction DDL
est vérifiée par les postconditions de nullabilité et de contrainte nommée.

La migration `161_bank_image_ocr.sql` élargit uniquement les trois énumérations
bancaires de format source et de profil avec `IMAGE_OCR`. Les valeurs et fichiers
historiques restent inchangés. L'image originale est conservée en
`bank_statements.source_content` ; la conversion PNG sert uniquement à l'OCR.

La migration `167_provider_contract_model_settings.sql` ajoute au référentiel
contractuel commun les paramètres facultatifs des modèles prestataires, leurs
exigences documentaires issues de la GED et les snapshots de durée des contrats
individuels. Le nom des documents exigés est également figé lors des nouvelles
attributions. Les modèles et contrats historiques ne reçoivent aucune valeur
supposée ; les contrats prestataires sans modèle connu gardent leur référence
NULL et leurs conditions existantes.

La migration `168_archived_bank_statements_and_remunerations.sql` ajoute un
horodatage et un auteur de suppression logique aux relevés bancaires et aux
rémunérations des salariés. Les lignes, pièces, instantanés et historiques
restent présents. Les listes opérationnelles masquent uniquement les éléments
supprimés. Les garde-fous d'unicité des relevés refusés ou annulés et des
rémunérations annulées restent ceux des migrations antérieures, ce qui permet
la réimportation ou la nouvelle préparation. Les deux étapes DDL ont des
postconditions de colonnes et de contraintes vérifiées par le runner existant.

La migration `170_accounting_journal_unique_name.sql` refuse les intitulés de
journaux déjà dupliqués après normalisation (casse et espaces de bord), sans
modifier les lignes historiques. Elle ajoute ensuite l'index unique sur le
nom du journal. Le service conserve un contrôle métier explicite avant la
contrainte. La migration doit être qualifiée sur MySQL 8.4 isolé avant toute
application sur une base persistante.

La migration `171_accounting_scheme_codes.sql` ajoute un code explicite et
unique aux schémas comptables. La colonne reste nullable pour les schémas
historiques, auxquels aucun code supposé n'est attribué. Le service exige ce
code pour toute nouvelle création et sérialise les vérifications d'intitulé et
de chevauchement dans la transaction. Aucune ligne d'imputation ou écriture
historique n'est modifiée.

La migration `172_accounting_acquisition_qualification.sql` ajoute des tables
distinctes pour la décision comptable sur une acquisition RH et les fiches
d'immobilisation qui en découlent. Elle ne classe aucune acquisition historique,
ne lui affecte aucune écriture et ne crée aucun échéancier ou mouvement de
trésorerie. Les quantités et valeurs d'immobilisations sont bornées par la
source RH lors de leur création ; la référence comptable externe existante
reste sur le mouvement RH. Les choix de méthode et de périodicité saisis par le
comptable sont conservés sans déclencher de comptabilisation automatique.

La migration `173_accounting_depreciation_schedule.sql` crée, sans reprise ni
écriture comptable automatique, les échéanciers prévisionnels d'immobilisation
et leurs échéances. Chaque immobilisation possède au plus un échéancier, dont
les paramètres et la convention de départ explicitement choisie sont figés.
Une échéance possède au plus une écriture liée. Les montants prévus et les
écritures historiques restent distincts; aucun mouvement de trésorerie n'est
créé. L'existence d'une table ou contrainte homonyme incompatible doit être
rejetée par les postconditions du runner existant.

La migration `174_delivery_service_tax_choice.sql` ajoute au catalogue de services
la sélection fiscale facultative (`TAXABLE` ou `TAX_EXEMPT`) et le taux affiché
lors du paramétrage, sans convertir les prix historiques. Les lignes anciennes
gardent les deux colonnes à `NULL` et continuent à être facturées suivant leur
comportement TTC antérieur jusqu'à un choix fiscal explicite. Les nouvelles
factures figent le régime et le taux dans les colonnes déjà présentes sur la
facture ; aucun document ni règlement émis n'est réécrit. Le runner existant
vérifie la définition des colonnes et la présence de la contrainte au rejeu.

La migration `175_delivery_service_tax_choice_pair.sql` complète la contrainte
fiscale de 174 : MySQL considère une expression `CHECK` évaluée à `UNKNOWN`
comme satisfaite. La seconde contrainte interdit donc explicitement les paires
partiellement `NULL`, sans modifier les données historiques ni la migration 174.

La migration `177_accounting_transit_line_constraint.sql` a connu une reprise
historique ciblée : son étape 1 était `APPLIED`, mais son étape 2 était
`FAILED_SAFE` sur une base persistante car une ligne `TREASURY` historique
portait un `account_id`. La contrainte antérieure autorisait cette valeur.
L'étape 2, dont aucune postcondition n'avait été appliquée, conserve donc cette
compatibilité et impose `account_id IS NULL` uniquement à
`OPERATIONAL_TRANSIT`. Le runner garde le checksum de l'étape 1 et recalcule
celui de l'étape 2 lors de sa reprise `FAILED_SAFE` ; aucun journal ni aucune
donnée historique n'est réécrit manuellement. Les environnements où 177 est
déjà achevée ne rejouent pas cette migration.

La migration `181_accounting_invoice_vehicle_nature.sql` ajoute un instantané
facultatif de la nature neuf/occasion par ligne de facture, deux critères
facultatifs de sélection des schémas et deux montants HT de ventilation VN/VO.
Seules les nouvelles factures photographient la nature lors de l'émission ;
les factures antérieures gardent `NULL` et sont orientées vers la régularisation
si cette nature est nécessaire. La source structurée
`invoice_items.source_type='DELIVERY_SERVICE'` identifie les factures
complémentaires de livraison sans lire leur libellé.

La migration `182_accounting_credit_allocations.sql` conserve les références
des lignes corrigées et les montants HT, remises, taxes et TTC des nouveaux
avoirs clients ou fournisseurs qui fournissent une allocation explicite. Les
avoirs historiques et ceux dont la ventilation manque ne reçoivent aucune
allocation déduite : leur intégration comptable exige une régularisation. La
nature économique des allocations est figée lors de leur création. Le critère
facultatif de nature fournisseur distingue achats de biens et prestations.

La migration `183_accounting_hr_social_obligations.sql` sépare la dette sociale
du salaire net dans un engagement budgétaire propre, créé uniquement sur une
rémunération définitive validée et sur décision d'un acteur habilité. Elle
ajoute les cinq sources de montants figés nécessaires à la constatation
comptable équilibrée, sans modifier le calcul RH ni reprendre les dossiers
antérieurs. Les paiements du salaire et des cotisations réutilisent les
décaissements budgétaires ; le moteur comptable distingue leurs dettes et
refuse un apurement sans constatation comptable préalable.

La migration `186_proforma_direct_recipient.sql` permet de conserver un
destinataire saisi directement sur une nouvelle facture pro forma sans créer
de client ou prospect. Les pro forma historiques gardent leur lien client.

La migration `187_diagnostic_fee_quotes.sql` ajoute les devis de diagnostic
émis et leurs révisions sans requalifier les diagnostics historiques. Les
conditions financières, la décision et l'identifiant du document officiel
sont conservés séparément du devis de réparation. Aucun frais n'est accepté
par la seule préparation du tarif.

La migration `188_sav_store_pricing_requests.sql` sépare les besoins de pièces
du diagnostic des prix déterminés par le Magasin. Les lignes historiques
gardent l'état `PRICED` ; seules les nouvelles lignes SAV commencent à
`PENDING`. Les demandes et leurs révisions conservent les quantités et prix
transmis, sans mouvement de stock ni opération financière. Les permissions
Magasin dérivent des permissions de devis Magasin existantes avec scope
`AGENCY` uniquement.
