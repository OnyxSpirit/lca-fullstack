# Sources des codes GED

Le seed `001_system_seed.sql` initialise notamment les catégories `CLIENTS_IDENTITY`, `VEHICLES`, `SALES`, `WORKSHOP`, `WARRANTY`, `PURCHASES`, `FINANCE`, `HR`, `LEGAL`, `OPERATIONS` et `OTHER`. Les types sont insérés via une jointure sur le code de la catégorie. Le même seed contient notamment `IDENTITY_CARD`, `CUSTOMER_INVOICE`, `REPAIR_ORDER` et `WORKSHOP_ESTIMATE`. La création manuelle utilise déjà `insertWithStableCode`.

Une partie des codes est lue par les services. L’archivage du paiement utilise par exemple un code de type pour classer le reçu. Une correction doit couvrir le seed, les lecteurs qui résolvent un type par son code et la migration des références existantes. Les valeurs similaires d’autres fonctions, par exemple les identifiants de workflow `REPAIR_ORDER`, doivent être distinguées du référentiel GED avant la migration.

La migration additive 143 modifie les codes des référentiels en conservant leurs identifiants. Le lecteur GED des justificatifs financiers utilise les nouveaux codes. Les empreintes des 52 documents de la copie historique sont identiques après migration. Les codes des marques et signatures relèvent d’un référentiel indépendant.
