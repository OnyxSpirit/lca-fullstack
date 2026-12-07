# Rapport final — Documentation utilisateur ERP LCA

**Mission :** DOCUMENTATION-UTILISATEUR-FINALE-ERP-LCA-01  
**État documentaire examiné :** 06/12/2026  
**Nature des travaux :** documentation uniquement ; aucune recette fonctionnelle ou visuelle de l’ERP.

## Reprise et livrables

La reprise a conservé les quatre documents Markdown déjà commencés et les modifications applicatives non commitées préexistantes. L’écriture interrompue du chapitre comptable était intacte ; les fichiers documentaires étaient lisibles en UTF-8, sans octet nul ni fin de fichier incomplète. Les chapitres, scénarios et liens manquants ont ensuite été achevés. Aucun environnement Docker ni donnée métier n’a été manipulé.

| Livrable | État |
| --- | --- |
| [Guide utilisateur complet — Markdown](guide-utilisateur-erp-lca.md) | Terminé ; source intégrale des versions Word et PDF. |
| [Guide utilisateur complet — Word](guide-utilisateur-erp-lca.docx) | Terminé ; page de garde, sommaire paginé, titres hiérarchisés, tableaux, en-tête et pagination. |
| [Guide utilisateur complet — PDF](guide-utilisateur-erp-lca.pdf) | Terminé ; 86 pages issues du Word, sans version abrégée. |
| [Guide de configuration initiale](guide-configuration-initiale-lca.md) | Terminé ; ordre de mise en place et dépendances métier. |
| [Cahier de recette fonctionnelle](cahier-recette-fonctionnelle-lca.md) | Terminé ; scénarios préparés, tous laissés « À tester ». |
| [Matrice de couverture](matrice-couverture-documentaire-lca.md) | Terminée ; correspondances entre sources, guide et scénarios. |

## Couverture mesurée

Les nombres ci-dessous portent sur les **unités éditoriales inventoriées**. Les sections et sous-sections sont comptées dans les chapitres des modules (§ 4 à 22), sans mélanger l’introduction et les annexes. Une ligne de la matrice peut regrouper plusieurs actions d’un même écran ; elle ne représente pas un bouton isolé.

| Élément | Recensé | Documenté | Mesure |
| --- | ---: | ---: | ---: |
| Entrées de navigation fonctionnelles, réparties en cinq domaines | 20 | 20 | 100 % |
| Sections documentées sous les chapitres des modules (titres de niveau 2) | 64 | 64 | 100 % |
| Sous-sections documentées sous les chapitres des modules (titres de niveau 3) | 60 | 60 | 100 % |
| Regroupements fonctionnels traçables dans la matrice | 84 | 84 | 100 % |
| Circuits métier transversaux | 12 | 12 | 100 % |
| Scénarios de recette rédigés | 95 | 95 | 100 % |

Le guide compte 22 chapitres numérotés, dont 19 consacrés aux domaines opérationnels, suivis des comparaisons fonctionnelles, circuits complets, aides au dépannage, glossaire et index. Il comporte au total 114 titres de niveau 2 et 86 titres de niveau 3 lorsque l’introduction et les annexes sont incluses. Les 84 lignes fonctionnelles de la matrice renvoient chacune à une section du guide et à au moins un scénario. Les 95 identifiants de recette sont uniques ; les 12 scénarios transversaux sont également reliés à la matrice. **Taux de couverture du périmètre fonctionnel inventorié : 100 % en documentation ; taux de recette exécutée : 0 %, conformément à la mission.**

## Sources et actualisations

Les menus, routes, composants, appels et services du frontend et du backend actuels ont été examinés en lecture seule. Les documentations antérieures consultées comprennent notamment `docs/guides-utilisateurs/manuel-comptabilite-tresorerie.md`, son audit documentaire, les guides et rapports de `docs/recettes/vin-documentation-lca/`, `docs/recettes/cloture-documentaire-finale-lca/`, les rapports de corrections RH, SAV, magasin, facturation, banque et comptabilité, ainsi que les rapports de qualification pertinents.

Les procédures ont été alignées sur l’état actuel des écrans : scopes **OWN** et **AGENCY**, agence active, circuits SAV–Magasin et caisses en transit, validation et correction de l’aperçu OCR bancaire, rapprochements simples/groupés/partiels, cotisations individuelles et paie, contrats prestataires, GED et marques documentaires. L’ancienne assimilation de la réservation de trésorerie à un montant libre a été corrigée : la réservation proposée porte sur le reste de l’engagement. Le parcours des devis véhicules décrit la consultation et les suites des devis existants, car la création de ces devis n’a pas été constatée dans l’interface actuelle. Les chemins directs et redirections applicatives ont été rattachés aux chapitres concernés.

## Vérifications documentaires

- Correspondance entre les 20 entrées de navigation relevées et les chapitres du guide ; contrôle des routes statiques du frontend et des accès directs recensés.
- Contrôle des 84 lignes de matrice : structure des colonnes, renvois vers le guide et identifiants de recette existants ; 95 identifiants distincts, dont 12 scénarios transversaux.
- Vérification des liens locaux, de l’UTF-8, des fins de fichiers et de l’absence d’octets nuls dans les documents Markdown.
- Comparaison ordonnée du texte source avec le Word : 1 015 unités textuelles substantielles retrouvées dans le même ordre, sans omission ; 953 paragraphes, 14 tableaux, 28 entrées de sommaire.
- Relecture technique du PDF : 86 pages non vides, aucun mot hors des limites d’une page, et présence du contenu des tableaux. Les 86 pages ont été inspectées sous forme de planches de contrôle ; plusieurs pages représentatives, dont couverture, sommaire, pages de tableaux et dernière page, ont été inspectées en grand format. Après harmonisation du vocabulaire, les huit pages dont le rendu a changé ont été revues sur une nouvelle planche ; les autres pages sont identiques au rendu inspecté. Les 28 renvois du sommaire ont été rapprochés de leurs titres paginés.
- `git diff --check` effectué en fin de mission ; aucune modification applicative réalisée dans cette mission.

## Réserves et périmètre de vérification

La création d’un devis véhicule depuis les écrans actuels n’a pas été confirmée ; seuls les parcours réellement visibles de consultation, PDF, archivage et transformation admissible sont décrits. Ce point est signalé dans la matrice et les scénarios, sans inventer d’action. Aucune anomalie fonctionnelle nouvelle n’a été confirmée par cette analyse documentaire en lecture seule. Les scénarios de recette et l’apparence réelle de l’application restent à vérifier par le responsable du projet. Les versions Word et PDF ont été générées intégralement ; aucune limitation de génération ne subsiste.

Les documents décrivent l’état du répertoire de travail au 06/12/2026, y compris des corrections RH non commitées déjà présentes avant cette mission. Aucun fichier applicatif, migration, donnée ou rapport historique n’a été modifié par les travaux documentaires. Aucun test applicatif, aucune recette au navigateur, aucun commit, push ou déploiement n’a été effectué.

**DOCUMENTATION-UTILISATEUR-FINALE-ERP-LCA-01 — GUIDE UTILISATEUR COMPLET — COUVERTURE DOCUMENTAIRE INTÉGRALE — PRÊT POUR RECETTE FONCTIONNELLE FINALE.**
