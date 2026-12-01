# État de reprise de Global 04

La qualification reste ouverte. L’objectif Codex est actif.

| Périmètre | Dernière preuve vérifiée |
| --- | --- |
| Global 04 | 197 scénarios sur 180 dans la [matrice](28-matrice-tests-global-04.md). Minima atteints pour Remises, Fournisseurs, Emplacements, Contrats, Statut du véhicule, Prospects, Pro forma, Fiche A4, Inventaire, Essais routiers, Fiche PDF prospect, CRM vers Ventes et GED/Checklist |
| SAV/Magasin 03 | 165 sur 240 dans la [matrice historique](31-matrice-qualification-sav-magasin-240.md) |
| SAV 02 et Stock/SAV | 200 et 120 intitulés rattachés à des traces TAP. Rapprochement des assertions et des quotas métier encore ouvert dans les [matrices SAV](32-matrice-qualification-sav-200.md) et [Stock/SAV](33-matrice-qualification-stock-sav-120.md) |
| Frontend | 1 113 tests réussis après le correctif de double clic CRM sous Node.js 22. [TAP](preuves/frontend-suite-prospects-node22.tap) |
| Backend et intégrations | Dernières références de 2 310 tests standard et 110 intégrations dédiées. Vérifier leur applicabilité aux sources finales. [Intégrations](34-rapport-integrations-conditionnelles.md) |
| Chromium | 20 parcours historiques et 18 complémentaires réussis. Des scénarios ciblés supplémentaires figurent dans la matrice Global 04 |
| MySQL | Niveau 143 précédemment qualifié. [Rapport](23-rapport-mysql-migrations.md) |

Les [24 exigences](27-matrice-exigences-correctives.md) et les [réserves](39-rapport-levee-reserves-globales.md) détaillent le périmètre. Les 17 [validations HTTP pro forma](preuves/http-proforma-recette.log) sont réussies. La reprise du formulaire Pro forma après refus temporaire est validée sous Chromium HTTPS. [Trace](preuves/chromium-proforma-reprise-confirme.log) Les matrices historiques, le contrôle final RBAC et WSS/TLS, le guide et la non-régression restent à consolider. Aucun obstacle général identifié.

Les PDF véhicules ont été régénérés. La fiche et l’inventaire utilisent le même libellé français pour le statut. Les 16 contrôles sont dans le [journal Poppler](preuves/pdf-vehicules-final/lecture.log). Les trois filtres présence physique, commande non réceptionnée et affectation Showroom combinée sont qualifiés sur PDF. L’inventaire atteint 15 cas sur 15.

Le cycle des essais routiers atteint 15 sur 15. Les départs immédiats CRM et Showroom utilisent désormais la même horloge MySQL que le retour. Le [rejeu HTTP](preuves/http-essais-cycle.log) vérifie les refus, la planification, l’annulation et le retour immédiat. La non-régression finale reste ouverte.

La chaîne commerciale a été rejouée de la pro forma issue de l’opportunité jusqu’à la livraison planifiée. Le contrôle a reproduit un HTTP 404 après insertion de la livraison d’un véhicule sans version catalogue. La liste des ventes éligibles et le détail réutilisent désormais l’identité du véhicule lorsque la version catalogue est absente. Le rejeu couvre la facture, les deux encaissements et le retour HTTP 201 de la planification. [Journal de recette](preuves/http-vente-chaine.log)

Le rejeu avec remise finale a bloqué la préparation tant que le point obligatoire de checklist restait ouvert. Une fois ce point validé, il a enregistré la remise à 12 km et les trois états livrés, puis relu le PV archivé. Le rendu utilise l’identité du véhicule lorsque la version catalogue est absente. Les deux pages du PV ont été vérifiées visuellement. [Journal du rejeu](preuves/http-vente-remise.log) · [Procès-verbal](preuves/pv-remise-vente-directe.pdf)

La fiche PDF prospect atteint 10 sur 10 après quatre relectures sur pièces générées. [Journal documentaire](preuves/pdf-prospect-lecture.log)

Les 12 tests GED et Checklist ont réussi sur MySQL 8.4. Le groupe atteint 20 sur 20. Les matrices historiques et la qualification transversale restent ouvertes. [Journal](preuves/http-referentiels.log)

Le contrôle TypeScript backend et les 132 tests HTTP ciblés ont réussi sous Node.js 22. Le premier lancement de la suite standard a été interrompu après les échecs observés sous le bac à sable. Les deux fichiers HTTP concernés ont réussi avec accès aux sockets locales. Le rejeu standard a terminé avec 2 309 réussites, un échec et 110 intégrations ignorées. Le seul échec concernait une assertion exigeant encore l’horloge JavaScript. Les six tests ciblés ont réussi après mise à jour de l’assertion. Le nouveau rejeu standard a terminé avec 2 310 réussites, zéro échec et 110 intégrations conditionnelles ignorées. [Rejeu après correction](preuves/backend-suite-node22-horloge.tap) [Rejeu HTTP ciblé](preuves/backend-http-reprise.tap) · [Journal de la suite](preuves/backend-suite-node22-rejeu.tap)

Le rejeu conditionnel courant a démarré en huit partitions séquentielles sur des bases neuves. La session 36820 écrit ses résultats dans [le journal des partitions](preuves/integrations-node22-final-1796100416/execution.log). Le test de provisionnement initial, désactivé dans les partitions pour conserver le même découpage, doit être rejoué séparément sur une base vierge. Le test WSS dédié est déjà réussi.

La partition 3 a atteint la migration 143 sans avertissement. IC-011 exige un nom de base contenant « lca_recette » ou « integrations ». Le nom isolé de cette partition a été rejeté avant les assertions. Le rejeu sur une base neuve au nom conforme a ensuite réussi. [Journal de la partition 3](preuves/integrations-node22-final-1796100416/partition-3/journaux/integrations-sans-wss.log)

Le rejeu d’IC-001 et d’IC-011 a terminé avec un code 0 sur la base neuve `lca_g04_integrations_test_1796100416_stock_admin`. [Préparation de la base](preuves/bootstrap-stock-admin-rejeu.log) · [Résultats](preuves/integrations-stock-admin-rejeu.tap)

La partition 3 a expiré après 600 secondes pendant les scénarios de reprise du runner MySQL. Le journal est conservé. Ses cas sans bilan complet restent hors du décompte conservateur. Après les partitions suivantes, rapprocher les cas manquants et rejouer le runner séparément avec un délai adapté. IC-011 dispose déjà d’un rejeu réussi. La partition 4 a pris la suite. [Journal général](preuves/integrations-node22-final-1796100416/execution.log)

Le rapprochement avec la répartition précédente identifie quatre cas de la partition 3 dont le succès n’apparaît pas dans son TAP avant expiration. IC-059 couvre l’installation, la reprise, les checksums et la concurrence du runner. IC-067 couvre les emplacements de stock, IC-080 la reprise SAV-AB et IC-088 les destinations de transit. Les autres cas de cette partition doivent être rapprochés des tests ciblés terminés ou rejoués. IC-011 est déjà couvert.

Le transit SAV IC-088 a réussi en exécution isolée après le HTTP 401 du passage groupé. Le rejet de nom de base par le test commandes et réceptions de véhicules de la partition 5 a été résolu par un rejeu réussi sur la base dédiée dont le nom satisfait sa garde. Le rapprochement courant confirme 58 intégrations sur 110. [Transit SAV](preuves/integration-transit-rejeu.tap) · [Commandes et réceptions](preuves/integration-evolution-stock-rejeu.tap)

Le rapprochement inclut désormais les journaux dédiés de livraison et de Showroom, en plus des partitions terminées et des rejeux Stock, transit et WSS. Il confirme 66 activations distinctes sur 110. La partition 5 reste en cours. [Rapprochement provisoire](preuves/integrations-node22-final-1796100416/rapprochement-provisoire.tsv)

Les quatre cas métier IC-003, IC-033, IC-041 et IC-049 de la partition 3 ont réussi dans un passage dédié terminé. Ils vérifient le contexte d’agence, la rémunération, les catégories budgétaires et la comptabilisation sans doublon. [TAP du rejeu](preuves/integrations-partition3-metier-rejeu.tap)

La partition 5 a atteint la limite externe de 600 secondes. IC-027 a déjà réussi séparément. Les autres cas sans TAP terminé seront rapprochés avec les rejeux dédiés. La partition 6 s’exécute et IC-059 est relancé seul dans la session 63138, à priorité réduite et avec son délai propre. [Journal du runner](preuves/integration-runner-complet-rejeu.tap)

Les cas IC-013, IC-014, IC-035 et IC-043 de la partition 5 ont passé le rejeu dédié, avec quatre réussites et zéro échec. [TAP CRM, Stock et rapports](preuves/integrations-partition5-metier-rejeu.tap)

IC-061 a réussi sur MySQL 8.4 en passage dédié. Les preuves terminées couvrent désormais tous les identifiants de la partition 5 selon le rapprochement de référence. [TAP Planning](preuves/integration-planning-rejeu.tap) · [Rapprochement](preuves/integrations-node22-final-1796100416/rapprochement-provisoire.tsv)

Le passage ciblé des cas IC-006, IC-062 et IC-083 a réussi. Il couvre l’annulation de règlement et la contrepassation, le refus de quantités physiques décimales et la séparation du workflow SAV et de la finance. [TAP du rejeu](preuves/integrations-partition6-metier-rejeu.tap)

IC-036, IC-044 et IC-094 ont réussi au rejeu dédié. Les contrôles portent sur les rapprochements de trésorerie, l’intersection des habilitations employé et salaire, et la clôture financière. [TAP RH et Finance](preuves/integrations-partition6-rh-finance-rejeu.tap)

La partition 6 a atteint la limite externe de 600 secondes. Les résultats partiels restent hors du décompte conservateur et la partition 7 a démarré. Trois intégrations de fiscalité et d’exports ont réussi en passage dédié. [Journal conditionnel](preuves/integrations-node22-final-1796100416/execution.log) · [TAP fiscalité et exports](preuves/integrations-fiscalite-exports-rejeu.tap)

La partition 7 s’est terminée avec le code 0. Le rapprochement des TAP dédiés confirme 102 activations sur 110. Les cas encore ouverts dans ce passage sont IC-015, IC-051, IC-052, IC-054, IC-055, IC-059, IC-064 et IC-070. La partition 8 et le rejeu isolé IC-059 sont en cours. [Rapprochement actualisé](preuves/integrations-node22-final-1796100416/rapprochement-provisoire.tsv)

Les tests IC-015, IC-052 et IC-070 sont mis en file dans la session 68326. Ils démarrent après la fin de la partition 8 et du runner IC-059 pour limiter la charge MySQL. Leurs assertions restent à confirmer. La suite exploite uniquement les schémas jetables des tests. [Journal de la file](preuves/integrations-migrations-reste-etat.log)

Le passage par partitions est terminé. Le refus RBAC de la partition 8 portait sur le nom de base et a été couvert par le TAP dédié réussi. Le rapprochement atteint 105 sur 110. IC-051 est en file dans la session 78938 après IC-015, IC-052 et IC-070 pour éviter des bootstraps supplémentaires simultanés. IC-059 poursuit son exécution séparée. [File M080](preuves/integration-migration080-final-etat.log) · [Rapprochement](preuves/integrations-node22-final-1796100416/rapprochement-provisoire.tsv)

Les trois intégrations IC-015, IC-052 et IC-070 ont réussi sans test ignoré. Le rapprochement atteint 109 sur 110. Le rejeu IC-051 reste en cours. [TAP des migrations](preuves/integrations-migrations-reste-rejeu.tap) · [Rapprochement](preuves/integrations-node22-final-1796100416/rapprochement-provisoire.tsv)

Trois états comptables HTTP après règlement du diagnostic ont été rapprochés des assertions et sorties MySQL de la recette du 30 novembre. Les cas CPT-010 à CPT-012 portent SAV/Magasin à 102 sur 240. [Matrice](31-matrice-qualification-sav-magasin-240.md)

Le rejeu IC-051 sur MySQL 8.4 a terminé avec le code 0, un test réussi et zéro test ignoré. Il vérifie la montée depuis M079, la conservation des données, la reprise après interruption, la reconnaissance de la définition conforme et le rejet de la divergence. Les 110 intégrations inventoriées ont une réussite en TAP dédié terminé. [TAP M080](preuves/integration-migration080-final-rejeu.tap) · [Rapprochement](preuves/integrations-node22-final-1796100416/rapprochement-provisoire.tsv)

Trois nouveaux refus de réservation, APPRO-009, APPRO-010 et RBAC-011, ont été validés par le test d’intégration HTTP/MySQL dédié. SAV/Magasin atteint 105 sur 240. [Matrice](31-matrice-qualification-sav-magasin-240.md)

Le rapprochement Stock/SAV a relié STKSAV-107 à IC-082 pour l’idempotence et la consommation sur OR. Le scénario HTTP/MySQL est séquentiel. Le contrôle concurrent sur la même réservation d’atelier reste ouvert. [Matrice Stock/SAV](33-matrice-qualification-stock-sav-120.md)

Le rejeu concurrent STKSAV-107 a soumis deux consommations de la même réservation. Les réponses HTTP 200 et 404 ont produit un seul mouvement de sortie de deux pièces. MySQL confirme trois pièces physiques restantes et aucune unité réservée. [TAP](preuves/stock-sav-consommation-concurrente.tap)

Les suites standard ont été relancées sous Node.js 22.23.5 sur les sources courantes, sessions 51235 (backend) et 6148 (frontend). La validation dépend des codes de sortie et des bilans TAP. [Backend](preuves/backend-standard-reprise-finale.tap) · [Frontend](preuves/frontend-standard-reprise-finale.tap)

Le premier frontend a rencontré un refus de socket IPC tsx. Le premier backend s’est arrêté sans bilan TAP. Les passages de remplacement sont lancés avec accès aux sockets locales, sessions 63014 (frontend) et 69709 (backend). [Frontend](preuves/frontend-standard-reprise-finale-sockets.tap) · [Backend](preuves/backend-standard-reprise-confirmee.tap)

Le contrôle TypeScript backend sur les sources courantes a terminé avec le code 0 sous Node.js 22. [Journal](preuves/backend-node-lint-reprise-courante.log) · [Code de sortie](preuves/backend-node-lint-reprise-courante.code)

Le passage standard a signalé trois PDF temporaires vides dans les suites B3.3 et B3.3.1. Les deux suites utilisaient des noms fixes partagés entre exécutions. Chaque fichier de tests crée désormais son propre répertoire temporaire. Le rejeu ciblé sous Node.js 22 avec Poppler a terminé avec 21 réussites, zéro échec et zéro test ignoré. La suite standard complète reste à confirmer. [Rejeu PDF](preuves/pdf-marques-rejeu-isole-sockets.tap)

La suite backend standard a été relancée après isolation des sorties temporaires des tests PDF B3.3 et B3.3.1, sous Node.js 22.23.5, session 15033. Le passage antérieur documente les trois échecs PDF et se poursuit. Le nouveau passage sera évalué sur son propre bilan complet. [Nouveau passage](preuves/backend-standard-apres-isolation-pdf.tap)

Le rejeu standard frontend sous Node.js 22.23.5 a terminé avec 1 113 réussites, zéro échec et zéro test ignoré. [TAP](preuves/frontend-standard-reprise-finale-sockets.tap) · [Code de sortie](preuves/frontend-standard-reprise-finale-sockets.code)

Le nouveau passage standard backend a réussi les trois cas PDF en échec au passage précédent, B3.3-04, B3.3-05 et B3.3.1-09. Le bilan complet reste attendu. [TAP backend](preuves/backend-standard-apres-isolation-pdf.tap#L3856)

Le nouveau passage standard backend sous Node.js 22.23.5 a terminé avec le code 0, 2 310 réussites, zéro échec et 110 tests conditionnels ignorés. Leur intitulé et leur multiplicité correspondent exactement aux 110 cas ayant réussi en exécution dédiée. [TAP backend](preuves/backend-standard-apres-isolation-pdf.tap) · [Code de sortie](preuves/backend-standard-apres-isolation-pdf.code)

IC-029 a de nouveau réussi sur MySQL après ajout des contrôles de réception à quantité nulle et négative. Les deux refus HTTP 400 laissent les bons, les mouvements et les quantités reçues inchangés. SAV/Magasin atteint 107 sur 240, dont 20 sur 20 pour Réceptions, livraisons et reliquats. [TAP dédié](../../evolutions/evolution-lca-sav-magasin-03/preuves/reprise-2026-11-30/stock-reception-quantites.tap)

Le dernier rejeu IC-029 couvre APPRO-011 et APPRO-012. La matrice SAV/Magasin compte 130 scénarios sur 240. Les minima par domaine exigent encore 133 scénarios, dont 13 en approvisionnements et réservations. [Matrice](31-matrice-qualification-sav-magasin-240.md) · [TAP](../../evolutions/evolution-lca-sav-magasin-03/preuves/reprise-2026-11-30/stock-reservation-validation.tap)

Le rejeu dédié IC-029 confirme LIV-021. La ligne inconnue est refusée avec HTTP 404, sans bon, mouvement ni quantité reçue. SAV/Magasin atteint 110 sur 240. [TAP](../../evolutions/evolution-lca-sav-magasin-03/preuves/reprise-2026-11-30/stock-reception-ligne-inconnue-confirme.tap)

Le rejeu IC-029 confirme le refus des trois transitions prématurées de diagnostic. Les dossiers restent à l’étape D02, sans date de réalisation ou de clôture. SAV/Magasin atteint 130 scénarios sur 240. [TAP dédié](../../evolutions/evolution-lca-sav-magasin-03/preuves/reprise-2026-11-30/diagnostics-transitions-prematurees.tap)

Le dernier rejeu IC-029 vérifie la TVA nulle sur la ligne de la facture exonérée de FACT-009. Le décompte vérifié est de 130 sur 240, avec 113 scénarios encore nécessaires pour atteindre tous les minima par domaine. [TAP](../../evolutions/evolution-lca-sav-magasin-03/preuves/reprise-2026-11-30/facture-ligne-exoneree.tap)

Le dernier rejeu IC-029 confirme que le refus de facturer un diagnostic gratuit réalisé ne crée aucune facture et ne modifie aucune archive GED de l’agence fictive. [TAP](../../evolutions/evolution-lca-sav-magasin-03/preuves/reprise-2026-11-30/facture-gratuite-sans-archive.tap)

## Réorientation vers la livraison technique

La recette métier exhaustive, les quotas des quatre matrices, les campagnes Chromium supplémentaires et la consolidation documentaire exhaustive sont différés pour la recette personnelle du responsable du projet. Les matrices et preuves existantes restent disponibles. La clôture technique exige la vérification individuelle des 24 corrections, la non-régression applicable et un environnement de recette opérationnel.

Le contrôle HTTPS du proxy de recette a renvoyé HTTP 200 sur le frontend et HTTP 502 sur le backend. Les conteneurs MySQL et Nginx identifiés étaient actifs, chacun avec zéro redémarrage. Le bootstrap officiel d’un schéma neuf dédié à la recette utilisateur a été lancé dans MySQL 8.4. Le backend est lancé par la même session après la fin du bootstrap. [Bootstrap](preuves/recette-utilisateur-bootstrap.log)

Le nouveau schéma de recette a atteint la migration 143, sans avertissement historique. Le backend répond HTTP 200 sur /api/health via le proxy HTTPS existant et le compte Super Admin de recette a été provisionné. Le contrôle de connexion complète et la préparation des données fictives restent ouverts. [Bootstrap](preuves/recette-utilisateur-bootstrap.log) · [Santé](preuves/recette-utilisateur-health.json)

Le frontend HTTPS correspond au build Vite contrôlé après restauration du droit de traversée du répertoire statique. Le compte du responsable reçoit la demande de premier enrôlement TOTP. Un compte fictif distinct a terminé l’enrôlement puis s’est reconnecté avec un code valide. Le profil, les listes CRM, véhicules, clients, pièces et factures, ainsi que la génération des fiches prospect et véhicule et de l’inventaire, répondent en HTTPS. Le jeu de départ contient trois prospects, un véhicule, un client, un fournisseur, un magasin et une pièce stockée. [Contrôle HTTPS](preuves/cor23-comparaison-recette-elargie.log)
