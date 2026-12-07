# Matrice de couverture documentaire de l’ERP LCA

Inventaire fondé sur les écrans et services actuels examinés en lecture seule le 06/12/2026. Chaque ligne relie une fonctionnalité aux sources, à sa procédure et au scénario de recette préparé pour le responsable du projet. « Documenté » signifie que le parcours est décrit ; la recette fonctionnelle reste à effectuer par le responsable. Les restrictions ou incertitudes observées sont signalées dans la ligne et dans le rapport final.

## Inventaire et correspondance

| Domaine | Section ou fonctionnalité | Source actuelle | Guide | Recette | État |
| --- | --- | --- | --- | --- | --- |
| Accès | Connexion, deuxième facteur et ouverture de session | `frontend/src/modules/auth` et routes d’authentification | § 2.1–2.2 | REC-ACC-001 | Documenté — recette à réaliser |
| Accès | Sélection de l’agence active et changement de périmètre | Navigation et contexte d’authentification | § 2.3 et 2.5 | REC-ACC-002 | Documenté — recette à réaliser |
| Accès | Profil, signature personnelle, changement de mot de passe et déconnexion | `frontend/src/components/layout/Header.tsx`, `frontend/src/modules/settings/MySignaturePage.tsx` | § 2.4 | REC-ACC-001, REC-PAR-002 | Documenté — recette à réaliser |
| Navigation | Recherche globale et création rapide | `frontend/src/components/layout/GlobalSearchModal.tsx`, `QuickActionModal.tsx` | § 3.5 | REC-NAV-001 | Documenté — recette à réaliser |
| Pilotage | Tableau de bord général et raccourcis | `frontend/src/modules/dashboard/DashboardPage.tsx` | § 4.1 | REC-NAV-001 | Documenté — recette à réaliser |
| Pilotage | Portail des modules autorisés | `frontend/src/modules/modules-portal/ModulesPortalPage.tsx` | § 4.2 | REC-NAV-001 | Documenté — recette à réaliser |
| CRM | Pipeline, prospect, affectation, rendez-vous, journal et archivage | `frontend/src/modules/crm/CrmPage.tsx`, `NewLeadModal.tsx` | § 5.1 | REC-CRM-001, REC-CRM-002 | Documenté — recette à réaliser |
| CRM / Ventes | Devis véhicules déjà présents : liste, statut, PDF, archivage, transformation admissible | `frontend/src/modules/sales/QuotationsPage.tsx`, `QuotationsSection.tsx`, `frontend/src/modules/crm/CrmPage.tsx` | § 5.2 | REC-CRM-003 | Documenté avec limitation de création |
| Commercial | Pro forma : brouillon, modification, émission, annulation, PDF | `frontend/src/modules/proformas/ProformasPage.tsx`, `backend-node/src/modules/proformas/proforma.routes.ts` | § 5.3 | REC-COM-001 | Documenté — recette à réaliser |
| Clients | Liste, recherche, type, création, contrôle de doublon et modification | `frontend/src/modules/customers/CustomersListPage.tsx`, `CustomerDetailPage.tsx`, `backend-node/src/modules/customers/customer.routes.ts` | § 7.1–7.2 | REC-CLI-001 | Documenté — recette à réaliser |
| Clients | Fiche 360° : contacts, historique, relations, PDF et documents | `frontend/src/modules/customers/CustomerDetailPage.tsx`, `backend-node/src/modules/customers/customer.routes.ts` | § 7.2 | REC-CLI-002 | Documenté — recette à réaliser |
| Véhicules | Stock VN/VO : recherche, filtres, inventaire PDF et entrée d’une unité | `frontend/src/modules/vehicles/VehiclesListPage.tsx`, `NewVehicleModal.tsx` | § 8.1 | REC-VEH-001 | Documenté — recette à réaliser |
| Véhicules | Modèles sur commande : références, quantité, réception partielle et reliquat | `frontend/src/modules/vehicles/CommercialCatalogPage.tsx`, `backend-node/src/modules/vehicles/commercial-catalog.routes.ts` | § 8.2 | REC-VEH-002 | Documenté — recette à réaliser |
| Véhicules | Fiche, statuts, photographies, GED, emplacement et transfert inter-agences | `frontend/src/modules/vehicles/VehicleDetailPage.tsx`, `VehicleTransferModal.tsx` | § 8.3 | REC-VEH-003 | Documenté — recette à réaliser |
| Ventes | Liste, recherche, statuts, tri et pagination ; vente directe en quatre étapes | `frontend/src/modules/sales/SalesListPage.tsx`, `SaleWizardModal.tsx` | § 9.1 | REC-VEN-001 | Documenté — recette à réaliser |
| Ventes | Devis existants, PDF et archivage | `frontend/src/modules/sales/QuotationsPage.tsx`, `QuotationsSection.tsx` | § 9.2 | REC-CRM-003 | Documenté avec limitation de création |
| Ventes | Dossier, confirmation, garantie, facture, préparation et annulation | `frontend/src/modules/sales/SaleDetailPage.tsx` | § 9.3 | REC-VEN-002, REC-VEN-003 | Documenté — recette à réaliser |
| Livraisons | Planning, ventes éligibles, responsable, date et planning PDF | `frontend/src/modules/deliveries/DeliveriesPage.tsx`, `NewDeliveryModal.tsx`, `backend-node/src/modules/deliveries/delivery.routes.ts` | § 10.1 | REC-LIV-001 | Documenté — recette à réaliser |
| Livraisons | Checklist figée, transitions, documents physiques, remise et PV | `frontend/src/modules/deliveries/DeliveryDetailPage.tsx`, `backend-node/src/modules/deliveries/delivery.routes.ts` | § 10.2 | REC-LIV-002 | Documenté — recette à réaliser |
| Livraisons | Dérogation financière et services additionnels facturés séparément | `frontend/src/modules/deliveries/DeliveryFinancialAuthorizationPanel.tsx`, `DeliveryServicesPanel.tsx` | § 10.2 | REC-LIV-003 | Documenté — recette à réaliser |
| Livraisons | Retour post-livraison, avoirs, réception et décision stock | `frontend/src/modules/vehicle-returns/VehicleReturnPage.tsx` | § 10.3 | REC-RET-001 | Documenté — recette à réaliser |
| SAV | Onglets, liste OR, accueil de véhicules internes et extérieurs, contrôle des doublons | `frontend/src/modules/service/ServiceDashboardPage.tsx`, `NewRepairOrderModal.tsx` | § 11.1 | REC-SAV-001 | Documenté — recette à réaliser |
| SAV | Diagnostic gratuit ou payant, équipe, compte rendu, préconisations et facture distincte | `frontend/src/modules/service/DiagnosticsPanel.tsx`, `backend-node/src/modules/workshop/sav-operations.routes.ts` | § 11.2 | REC-SAV-002 | Documenté — recette à réaliser |
| SAV | Chiffrage de réparation, devis PDF, acceptation ou refus | `frontend/src/modules/service/DiagnosticsPanel.tsx` | § 11.3 | REC-SAV-003 | Documenté — recette à réaliser |
| SAV | OR séquentiel, techniciens, heures, pièces, qualité, facture et restitution | `frontend/src/modules/service/RepairOrderDetailPage.tsx`, `repairWorkflowLabels.ts` | § 11.4–11.5 | REC-SAV-004 | Documenté — recette à réaliser |
| SAV | Prise en charge constructeur, répartition HT, créance et règlement | `frontend/src/modules/service/WarrantyCard.tsx`, `RepairOrderDetailPage.tsx` | § 11.6 | REC-SAV-005 | Documenté — recette à réaliser |
| SAV | Factures SAV, caisses, dépenses, transferts, factures internes et journal | `frontend/src/modules/service/SavBusinessSections.tsx`, `SavInternalInvoicesPanel.tsx`, `OperationalCashBoxesPanel.tsx` | § 11.7 | REC-SAV-006 | Documenté — recette à réaliser |
| SAV | Fiche diagnostic et caisse de transit accessibles directement | `frontend/src/App.tsx`, `frontend/src/modules/service/DiagnosticDetailPage.tsx`, `SavBusinessSections.tsx` | § 11.2 et 11.7 | REC-SAV-002, REC-SAV-006 | Documenté — recette à réaliser |
| Pièces | Catalogue, catégories, emplacements, fiche stock, mouvements et inventaire exportable | `frontend/src/modules/parts/SparePartsPage.tsx`, `SparePartDetailPage.tsx`, `PartsInventoryPanel.tsx`, `PartLocationsPanel.tsx` | § 12.1 | REC-PR-001 | Documenté — recette à réaliser |
| Pièces | Devis Magasin, émission, acceptation, besoin fournisseur et reliquats | `frontend/src/modules/parts/PartQuotationsPanel.tsx` | § 12.2 | REC-PR-002 | Documenté — recette à réaliser |
| Pièces | Commande client liée au devis, réservation et livraisons partielles | `frontend/src/modules/parts/PartQuotationsPanel.tsx` | § 12.3 | REC-PR-004 | Documenté — recette à réaliser |
| Pièces | Vente directe, facture, réservation, remise physique et retour | `frontend/src/modules/parts/PartSalesPanel.tsx` | § 12.4 | REC-PR-003 | Documenté — recette à réaliser |
| Pièces / SAV | Demande interne, préparation, livraison, réception, consommation et retour | `frontend/src/modules/parts/PartsWorkQueuePage.tsx` | § 12.5 | REC-PR-005 | Documenté — recette à réaliser |
| Pièces | Commande fournisseur, réception partielle et annulation du reliquat | `frontend/src/modules/parts/SparePartsPage.tsx` | § 12.6 | REC-PR-006 | Documenté — recette à réaliser |
| Pièces | Achat direct, réception et rapprochement d’un règlement existant | `frontend/src/modules/parts/DirectPurchasesPanel.tsx` | § 12.7 | REC-PR-007 | Documenté — recette à réaliser |
| Pièces | Facture fournisseur, validation, imputation, avoir et règlement Treasury | `frontend/src/modules/parts/SupplierInvoicesPanel.tsx` | § 12.8 | REC-PR-008 | Documenté — recette à réaliser |
| Pièces | File des demandes internes, fiche pièce et caisse de transit | `frontend/src/App.tsx`, `frontend/src/modules/parts/PartsWorkQueuePage.tsx`, `SparePartDetailPage.tsx`, `PartsTransitSection.tsx` | § 12.1 et 12.5 | REC-PR-001, REC-PR-005 | Documenté — recette à réaliser |
| Facturation | Liste, filtres, brouillon, reprise de vente et émission officielle | `frontend/src/modules/billing/BillingPage.tsx`, `NewInvoiceModal.tsx`, `InvoiceDetailPage.tsx` | § 13.1 | REC-FAC-001 | Documenté — recette à réaliser |
| Facturation | Fiche, avoir, annulation admissible et archives | `frontend/src/modules/billing/InvoiceDetailPage.tsx` | § 13.2 | REC-FAC-002 | Documenté — recette à réaliser |
| Facturation | Encaissement, destination, justificatif, annulation et remboursement | `frontend/src/modules/billing/InvoicePaymentComponents.tsx`, `InvoiceDetailPage.tsx` | § 13.3 | REC-FAC-003 | Documenté — recette à réaliser |
| Trésorerie | Vue d’ensemble, comptes, soldes et devises séparées | `frontend/src/modules/treasury/TreasuryWorkspace.tsx`, `TreasuryPage.tsx` | § 14.1 | REC-TRE-004 | Documenté — recette à réaliser |
| Trésorerie | Journal, opérations manuelles, transferts et contrepassations | `frontend/src/modules/treasury/TreasurySectionPage.tsx`, `TreasuryPage.tsx` | § 14.2 | REC-TRE-005 | Documenté — recette à réaliser |
| Trésorerie | Budgets, couverture, réservations et décisions | `frontend/src/modules/treasury/TreasuryPage.tsx`, `BudgetTreasuryPanel.tsx` | § 14.3 | REC-TRE-006 | Documenté — recette à réaliser |
| Rapports | Périodes mensuelle, trimestrielle, annuelle ; agence active, cartes métier et états vides | `frontend/src/modules/reports/ReportsPage.tsx`, `backend-node/src/modules/reports/report.routes.ts` | § 16.1–16.2 | REC-RAP-001 | Documenté — recette à réaliser |
| Rapports | Reporting financier consolidé : section, date de référence et devise | `frontend/src/modules/reports/FinancialReportPanel.tsx` | § 16.2 | REC-RAP-002 | Documenté — recette à réaliser |
| Rapports | Exports CSV de synthèse, atelier et finance | `frontend/src/modules/reports/ReportsPage.tsx`, `FinancialReportPanel.tsx` | § 16.3 | REC-RAP-002 | Documenté — recette à réaliser |
| Notifications | Portée, filtres, détails, ouverture, lecture et archivage personnels | `frontend/src/modules/notifications/NotificationsPage.tsx`, `backend-node/src/modules/notifications/notification.routes.ts` | § 19.1 | REC-NOT-001 | Documenté — recette à réaliser |
| Activité | Recherche, filtres, détail restreint et impressions PDF | `frontend/src/modules/activity/ActivityPage.tsx`, `backend-node/src/modules/activity/activity.routes.ts` | § 20.1 | REC-ACT-001 | Documenté — recette à réaliser |
| RH | Personnel → Employés : création, modification, technicien, agences d’intervention, dossier, PDF et compte ERP | `frontend/src/modules/hr/UnifiedPersonnelTable.tsx`, `HrAdministrationPage.tsx`, `EmployeeRecordModal.tsx` | § 18.1 « Créer et modifier », « Consulter le dossier » | REC-RH-008 | Documenté — recette à réaliser |
| RH | Personnel → Employés → Contrats : type, brouillon, activation, fin, renouvellement et GED | `frontend/src/modules/hr/EmployeeContractsSection.tsx` | § 18.1 « Attribuer et gérer un contrat salarié » | REC-RH-009 | Documenté — recette à réaliser |
| RH | Personnel → Prestataires : identité, doublons, rattachements, statut et fiche imprimable | `frontend/src/modules/hr/ProviderProfileModal.tsx` | § 18.2 « Créer et contrôler l’identité », « Rattachements et statut global » | REC-RH-006 | Documenté — recette à réaliser |
| RH | Personnel → Prestataires → Contrats : modèle, brouillon, activation, suspension, échéances et GED | `frontend/src/modules/hr/ProviderContractsSection.tsx` | § 18.2 « Attribuer un contrat prestataire » | REC-RH-007 | Documenté — recette à réaliser |
| RH | Configuration salariale → Cotisations | `frontend/src/modules/hr/HrAdministrationPage.tsx`, `ContributionsManager.tsx` | § 18.5 | REC-RH-001 | Documenté — recette à réaliser |
| RH | Personnel → Dossier employé → Cotisations affectées : création, répartition, annulation, suppression logique | `frontend/src/modules/hr/ContributionsManager.tsx`, `backend-node/src/modules/hr/hr-contribution.routes.ts` | § 18.5 | REC-RH-002, REC-RH-004, REC-RH-005 | Documenté — recette à réaliser |
| RH | Salaires et rémunérations → Salaires des employés, rémunérations par période | `frontend/src/modules/hr/RemunerationsAdministration.tsx` | § 18.6 | REC-RH-003 | Documenté — recette à réaliser |
| RH | Salaires et rémunérations → Rémunérations des prestataires, traitement financier des prestations | `frontend/src/modules/hr/ProviderRemunerationsAdministration.tsx`, `ProviderFinanceAdministration.tsx`, `backend-node/src/modules/hr/hr-provider-remuneration.routes.ts` | § 18.3 « Rémunérations des prestataires », « Traitement financier des prestations » | REC-RH-010 | Documenté — recette à réaliser |
| RH | Stocks internes → Articles et stocks, Valorisation patrimoniale, Acquisitions historiques | `frontend/src/modules/hr/HrAdministrationPage.tsx`, `InternalStockValuation.tsx` | § 18.4 | REC-RH-013, REC-RH-014 | Documenté — recette à réaliser |
| RH | Budgets & Dépenses → Budgets, Dépenses, Approbations | `frontend/src/modules/hr/HrAdministrationPage.tsx` | § 18.3 « Budgets, dépenses et approbations » | REC-RH-011, REC-RH-012 | Documenté — recette à réaliser |
| Trésorerie | Paramètres → Comptes financiers : création, modification, activation et désactivation | `frontend/src/modules/treasury/TreasuryPage.tsx` | § 14.5 « Comptes financiers » | REC-TRE-001 | Documenté — recette à réaliser |
| Trésorerie | Paramètres → Catégories : sens, modification et état | `frontend/src/modules/treasury/TreasuryPage.tsx` | § 14.5 « Catégories » | REC-TRE-002 | Documenté — recette à réaliser |
| Trésorerie | Paramètres → Flux automatiques : association et activation explicite | `frontend/src/modules/treasury/TreasuryPage.tsx` | § 14.5 « Flux automatiques » | REC-TRE-003 | Documenté — recette à réaliser |
| Showroom | Visiteurs : Tableau, Liste, filtres, affectation, clôture, transfert vers CRM | `frontend/src/modules/showroom/ShowroomPage.tsx`, `backend-node/src/modules/showroom/showroom.routes.ts` | § 6.1 | REC-SHO-001, REC-SHO-002 | Documenté — recette à réaliser |
| Showroom | Essais routiers : réservation, démarrage immédiat, reprogrammation, retour | `frontend/src/modules/showroom/ShowroomPage.tsx`, `backend-node/src/modules/showroom/showroom.routes.ts` | § 6.2 | REC-SHO-003 | Documenté — recette à réaliser |
| Rapprochement bancaire | Profils d’import : création, validation, sélection et ordre des dates | `frontend/src/modules/treasury/BankReconciliationPanel.tsx` | § 14.4 « Préparer un profil d’import » | REC-BAN-001 | Documenté — recette à réaliser |
| Rapprochement bancaire | Import CSV, XLSX, PDF texte, PDF OCR et image OCR ; aperçu, corrections et confirmation | `frontend/src/modules/treasury/BankReconciliationPanel.tsx` | § 14.4 « Importer et contrôler l’aperçu » | REC-BAN-001, REC-BAN-002 | Documenté — recette à réaliser |
| Rapprochement bancaire | Relevés : validation, refus, annulation, suppression admissible, réimportation, historique et document source | `frontend/src/modules/treasury/BankReconciliationPanel.tsx` | § 14.4 « Lire le relevé et décider de son statut » | REC-BAN-002, REC-BAN-006 | Documenté — recette à réaliser |
| Rapprochement bancaire | Cinq sous-sections ; lignes, candidats avec états explicites et rapprochement simple ; annulation du lien ; état PDF courant structuré | `frontend/src/modules/treasury/BankReconciliationPanel.tsx` | § 14.4 « Rapprocher une opération » | REC-BAN-003 | Documenté — recette à réaliser |
| Rapprochement bancaire | Rapprochements groupés, allocations partielles, restes et écarts | `frontend/src/modules/treasury/BankReconciliationPanel.tsx` | § 14.4 « Rapprocher une opération » | REC-BAN-004, REC-BAN-005 | Documenté — recette à réaliser |
| Comptabilité | Référentiels, journaux, exercices, liaisons et écriture manuelle | `frontend/src/modules/treasury/AccountingPage.tsx`, `AccountingEntriesPanel.tsx` | § 15.1 | REC-CPT-001 | Documenté — recette à réaliser |
| Comptabilité | Schémas et intégrations automatiques | `frontend/src/modules/treasury/AccountingAutomationPanels.tsx` | § 15.1 | REC-CPT-002 | Documenté — recette à réaliser |
| Comptabilité | Grand livre, balance, contrôles et clôtures | `frontend/src/modules/treasury/AccountingAdvancedPanels.tsx` | § 15.2 | REC-CPT-003 | Documenté — recette à réaliser |
| GED | Dépôt autonome ou rattaché, filtres, aperçu, détails et téléchargement | `frontend/src/modules/documents/DocumentsGedPage.tsx`, `backend-node/src/modules/documents/document.routes.ts` | § 17.1 | REC-GED-001 | Documenté — recette à réaliser |
| GED | Archivage, restauration et archives officielles | `frontend/src/modules/documents/DocumentsGedPage.tsx`, `backend-node/src/modules/documents/document-access.ts` | § 17.1 | REC-GED-002 | Documenté — recette à réaliser |
| Administration | Collaborateurs : identité, agences, rôles, photo, statut, mot de passe et activité | `frontend/src/modules/users/UsersManagementPage.tsx`, `UserAgencyAssignments.tsx` | § 21.1 | REC-ADM-001 | Documenté — recette à réaliser |
| Administration | Rôles métier, permissions OWN/AGENCY et statut | `frontend/src/modules/users/RoleManagementPanel.tsx` | § 21.2 | REC-ADM-002 | Documenté — recette à réaliser |
| Sécurité | Obligation 2FA, utilisateurs et appareils de confiance | `frontend/src/modules/users/TwoFactorAdministration.tsx`, `frontend/src/modules/auth/TwoFactorSecurityCenterPage.tsx` | § 21.3 | REC-ADM-003 | Documenté — recette à réaliser |
| Paramètres | Identité, agences, constructeurs, livraison, atelier, fournisseurs, emplacements et contrats | `frontend/src/modules/settings/SettingsPage.tsx` et sous-sections | § 22.1–22.2 | REC-PAR-001 | Documenté — recette à réaliser |
| Paramètres | Catégories GED, signatures personnelles, cachets et règles d’émission | `frontend/src/modules/settings/DocumentReferencesSettings.tsx`, `DocumentMarksSettings.tsx` | § 22.3 | REC-PAR-002 | Documenté — recette à réaliser |
| RH | Vue d’ensemble et organisation des dix onglets conditionnels | `frontend/src/modules/hr/HrAdministrationPage.tsx` | § 18 | REC-RH-018 | Documenté — recette à réaliser |
| RH | Congés, absences, types, justificatifs et décisions individuelles | `frontend/src/modules/hr/LeavesAdministration.tsx`, `EmployeeLeavesSection.tsx`, `LeaveTypesManager.tsx` | § 18.7 | REC-RH-015 | Documenté — recette à réaliser |
| RH | Primes, types, GED et intégration aux nouvelles paies | `frontend/src/modules/hr/BonusesAdministration.tsx`, `EmployeeBonusesSection.tsx` | § 18.8 | REC-RH-016 | Documenté — recette à réaliser |
| RH | Paramètres salariaux et consultation du salaire actuel | `frontend/src/modules/hr/HrAdministrationPage.tsx` | § 18.8 | REC-RH-018 | Documenté — recette à réaliser |
| RH | Fiscalité d’entreprise, obligations et règlements | `frontend/src/modules/hr/FiscalAdministration.tsx` | § 18.9 | REC-RH-017 | Documenté — recette à réaliser |
| RH | Reporting par période et données actuelles | `frontend/src/modules/hr/HrAdministrationPage.tsx`, `HrAnalytics.tsx` | § 18.9 | REC-RH-018 | Documenté — recette à réaliser |

Les intitulés reflètent les composants examinés ; la visibilité dépend des permissions et de l’agence active.

## Circuits transversaux et scénarios associés

| Circuit documenté dans le guide | Scénario de recette | État |
| --- | --- | --- |
| Configuration initiale et habilitations (§ 21–22) | REC-TRV-001 | Documenté |
| Visiteur, prospect, client, vente et livraison (§ 5–10) | REC-TRV-002 | Documenté, avec limite de création de devis véhicule |
| Facture, encaissement, trésorerie et comptabilité (§ 13–15) | REC-TRV-003 | Documenté |
| Réception, diagnostic, devis, OR, qualité et restitution (§ 11) | REC-TRV-004 | Documenté |
| Demande SAV, Magasin, approvisionnement, consommation et retour (§ 11–12) | REC-TRV-005 | Documenté |
| Fournisseur, réception, stock et vente directe Magasin (§ 12–13) | REC-TRV-006 | Documenté |
| Caisse opérationnelle, transit et réception centrale (§ 11–14) | REC-TRV-007 | Documenté |
| Écriture, états comptables et rapprochement bancaire (§ 14–15) | REC-TRV-008 | Documenté |
| Employé, contrat, cotisations, préparation et paiement (§ 18) | REC-TRV-009 | Documenté |
| Budget, dépense, réservation et décaissement (§ 14 et 18) | REC-TRV-010 | Documenté |
| Dépôt GED, document officiel et archives (§ 17 et 22) | REC-TRV-011 | Documenté |
| Cloisonnement des agences et confidentialité (§ 2, 18 et 21) | REC-TRV-012 | Documenté |
