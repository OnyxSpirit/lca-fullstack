# Matrice de couverture documentaire

Version 1.0 - 30 novembre 2026

Cette matrice est construite à partir des routes, menus, composants et contrôles
RBAC présents dans les sources de l'ERP LCA. Une entrée marquée « À rédiger »
ne doit pas être considérée comme documentée dans le manuel final.

| Domaine | Sous-module ou écran réel | Route ou accès | Opérations à documenter | État |
|---|---|---|---|---|
| Accès | Connexion | `/login` | connexion, erreur, expiration de session | Documenté |
| Accès | Enrôlement et vérification 2FA | après connexion | configuration, code TOTP, récupération | Documenté |
| Accès | Centre de sécurité 2FA | `/security/2fa` | politiques, appareils, réinitialisation autorisée | Documenté |
| Accès | Profil et signature personnelle | `/profile/signature` | consulter, déposer et gérer sa signature | Documenté |
| Accès | Agence active | en-tête de l'application | sélectionner une agence autorisée | Documenté |
| Pilotage | Tableau de bord général | `/dashboard` | lire les indicateurs et raccourcis | Documenté |
| Pilotage | Portail des modules | `/modules` | ouvrir un module autorisé | Documenté |
| CRM | Pipeline commercial | `/crm` | prospect, opportunité, relance, rendez-vous, essai | Documenté |
| CRM | Devis multivéhicule | depuis une opportunité | composer, émettre et suivre un devis | Documenté |
| CRM | Factures pro forma | `/proformas` | rechercher, consulter et générer le document | Documenté |
| Showroom | File d'accueil | `/showroom` | visiteur, affectation, prise en charge, clôture | Documenté |
| Showroom | Essai routier | depuis une visite | planifier, départ, retour, kilométrage | Documenté |
| Clients | Liste des clients | `/customers` | créer, rechercher, filtrer et consulter | Documenté |
| Clients | Fiche Client 360 | `/customers/:id` | identité, relations, historique et documents | Documenté |
| Véhicules | Stock VN et VO | `/vehicles` | créer, filtrer, localiser, transférer et suivre | Documenté |
| Véhicules | Modèles sur commande | `/vehicles?section=models` | modèle, commande, réception partielle | Documenté |
| Véhicules | Fiche véhicule | `/vehicles/:id` | statuts, prix, photos, historique et documents | Documenté |
| Ventes | Liste des ventes | `/sales` | créer, rechercher, suivre et annuler si permis | Documenté |
| Ventes | Devis véhicules | `/sales/quotations` | consulter et transformer | Documenté |
| Ventes | Fiche vente | `/sales/:id` | fiscalité, garantie, facture et préparation | Documenté |
| Livraisons | Planning des livraisons | `/deliveries` | planifier, filtrer et consulter | Documenté |
| Livraisons | Dossier de livraison | `/deliveries/:id` | checklist, services, autorisation et remise | Documenté |
| Livraisons | Retour après livraison | `/vehicle-returns/:id` | demande, résolution financière, réception physique | Documenté |
| SAV | Tableau de bord SAV | `/service` | diagnostics, devis, OR, planning, journal, reporting | Documenté |
| SAV | Diagnostic gratuit ou payant | onglet Diagnostics | ouvrir, tarifer, finaliser, facturer et clôturer | Documenté |
| SAV | Devis SAV | onglet Devis SAV | chiffrer, émettre, accepter ou refuser | Documenté |
| SAV | Ordre de réparation | `/service/repair-orders/:id` | réception, diagnostic, travaux, contrôle, facture, remise | Documenté |
| SAV | Techniciens et pointage | fiche OR | équipe, intervention, démarrage, pause, fin | Documenté |
| SAV | Garantie | fiche OR et reporting | décision, ventilation, créance constructeur | Documenté |
| SAV | Caisse de transit et journal | onglets SAV | confirmer et suivre sans confondre avec la caisse finale | Documenté |
| Pièces | Catalogue et stock | `/parts` | créer, rechercher, disponibilité et inventaire | Documenté |
| Pièces | Devis commerciaux | onglet Devis pièces | créer, émettre, accepter, refuser et imprimer | Documenté |
| Pièces | Commandes clients | devis accepté | réserver, livrer partiellement et suivre le reliquat | Documenté |
| Pièces | Ventes directes | onglet Ventes | panier, facture et sortie autorisée | Documenté |
| Pièces | Demandes internes | `/parts/repair-orders` | préparer, remettre, consommer et retourner | Documenté |
| Pièces | Fournisseurs et commandes | onglets Achats | fournisseur, commande, approbation, réception | Documenté |
| Pièces | Achats directs et urgents | onglet dédié | créer, financer, réceptionner et solder | Documenté |
| Pièces | Factures fournisseurs | onglet dédié | soumettre, valider, rejeter et consulter le solde | Documenté |
| Facturation | Factures clients | `/billing` | rechercher, consulter, émettre et annuler si permis | Documenté |
| Facturation | Détail d'une facture | `/billing/:id` | lignes, TVA, règlements, avoirs et PDF | Documenté |
| Facturation | Encaissements | facturation et trésorerie | enregistrer un règlement et contrôler le solde | Documenté |
| Trésorerie | Tableau financier | `/treasury` | soldes, flux et alertes | Documenté |
| Trésorerie | Opérations | `/treasury/operations` | entrée, sortie, transfert et contrepassation | Documenté |
| Trésorerie | Engagements et couverture | `/treasury/commitments` | budget, réservation et disponibilité | Documenté |
| Trésorerie | Rapprochement bancaire | `/treasury/reconciliation` | importer, rapprocher et traiter les écarts | Documenté |
| Trésorerie | Paramètres | `/treasury/settings` | comptes, catégories et automatisations | Documenté |
| Comptabilité | Journaux et écritures | `/treasury/accounting` | consulter, créer, valider et contrôler | Documenté |
| Comptabilité | Grand livre, balance et clôture | `/treasury/accounting` | filtrer, interpréter et clôturer selon habilitation | Documenté |
| Rapports | Rapports et indicateurs | `/reports` | période, agence, section, lecture et export CSV | Documenté |
| GED | Documents | `/documents` | rechercher, filtrer, consulter et télécharger | Documenté |
| RH | Personnel | `/hr` | salarié, contrat, absence, congé et habilitation atelier | Documenté |
| RH | Prestataires | `/hr` | enregistrer et suivre un prestataire | Documenté |
| RH | Rémunérations et budgets | `/hr` | préparer, engager, ajuster et décaisser | Documenté |
| RH | Stock interne | `/hr` | article, mouvement, attribution et valorisation | Documenté |
| Notifications | Centre de notifications | `/notifications` | lire, filtrer, marquer et ouvrir la ressource | Documenté |
| Audit | Activité utilisateurs | `/activity` | filtrer et consulter la piste d'audit | Documenté |
| Administration | Utilisateurs | `/users` | créer, agence, rôle, activation et réinitialisation | Documenté |
| Administration | Rôles et permissions | `/users` | créer un rôle et attribuer OWN ou AGENCY | Documenté |
| Administration | Politiques 2FA | `/security/2fa` | rôles, utilisateurs et appareils | Documenté |
| Paramètres | Paramètres Concession | `/settings` | identité, agences, fiscalité, ressources et documents | Documenté |
| Paramètres | Signatures et cachets | `/settings` | autorisations, dépôt, activation et historique | Documenté |

## Workflows transversaux à couvrir

1. Visiteur, prospect, devis, vente et livraison d'un véhicule.
2. Commande d'un modèle, réception et entrée des véhicules en stock.
3. Prospect transformé en client avec prévention des doublons.
4. Réception SAV, diagnostic, devis, OR, contrôle qualité et restitution.
5. Diagnostic payant facturé seul ou déduit d'une réparation acceptée.
6. Pièce indisponible, approvisionnement, réception, réservation et consommation SAV.
7. Devis de pièces, commande client, réservation et livraisons partielles.
8. Commande fournisseur, réception et mise à jour du stock.
9. Facture, encaissement, trésorerie et écriture comptable.
10. Caisse de transit SAV et confirmation dans un compte financier.
11. Employé, contrat, rôle, agence et habilitation.
12. Écriture manuelle, grand livre, balance et contrôle de clôture.

