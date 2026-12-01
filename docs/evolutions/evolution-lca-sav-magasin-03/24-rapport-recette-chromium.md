# Rapport de recette Chromium

## État historique avant reprise

Les vingt parcours imposés CHR-01 à CHR-20 ne sont pas encore exécutés sur les sources finales. Aucun appel API, build ou test HTTP n’est compté comme parcours navigateur.

## Protocole prévu

Chaque parcours utilisera le frontend compilé, le backend réel, MySQL 8.4, l’authentification officielle et les permissions persistées. Les étapes significatives feront l’objet de captures ; les effets seront vérifiés en base et les PDF seront extraits puis inspectés. WSS/TLS sera utilisé pour CHR-19.

## Décompte historique

| Groupe | Réussis | Requis |
|---|---:|---:|
| Diagnostics et facturation CHR-01–09 | 0 | 9 |
| Devis SAV CHR-10–13 | 0 | 4 |
| Devis Magasin CHR-14–18 | 0 | 5 |
| RBAC et historique CHR-19–20 | 0 | 2 |
| **Total** | **0** | **20** |

Le verdict reste bloqué tant que ce tableau n’est pas établi à partir de preuves réelles.

## Reprise du 30 novembre 2026

La capture CHR-00 correspond à l’écran de connexion seulement. Le serveur de la tentative archivée répondait que la double authentification n’était pas configurée. Les vérifications de viewport et les parcours CHR-01 à CHR-20 restent à démontrer.

### Recette HTTP réalisée

| Parcours | Résultat fonctionnel | Preuve |
|---|---|---|
| CHR-01 | Gratuit, choix sans champ tarifaire, ouverture et réalisation, clôture motivée sans facture, devis ni OR. | [Journal](preuves/reprise-2026-11-30/chromium-http-final.log) |
| CHR-03 | Payant sans réparation, clôture puis facture HTTP 201 et créance unique de 29 500 XAF sans OR. | [Journal](preuves/reprise-2026-11-30/chromium-http-CHR-03.log) |
| CHR-04 | Réalisation avant règlement, D04 persistée et zéro facture ou paiement à ce stade. | [Journal](preuves/reprise-2026-11-30/chromium-http-CHR-04.log) |
| CHR-19 | Actualisation visible de la tarification dans A2 et cloisonnement B1 vérifiés en WS local. Le parcours complet avec WSS/TLS reste ouvert. | [Journal](preuves/reprise-2026-11-30/chromium-realtime-http.log) |

Les trois parcours fonctionnels ont utilisé Chromium, le frontend compilé, le backend Express réel, MySQL 8.4.11, des sessions persistées et l’enrôlement TOTP officiel. Les actions passent par les menus, formulaires et boutons. Les postconditions sont relues en SQL. Les captures de D02 aux trois largeurs montrent une largeur de document égale au viewport. La recette s’est faite en HTTP local avec le backend de recette aligné sur l’heure UTC de MySQL.

Le dernier décompte est de **3 parcours fonctionnels sur 20 en HTTP**, plus **CHR-19 partiel**. Les 17 autres parcours et la topologie TLS requise restent à qualifier. Les tableaux précédents retraçaient l’état avant la reprise.

## Seconde reprise du 30 novembre 2026

Les parcours exécutés en HTTPS sont CHR-01, 03, 04, 05, 10, 11, 12, 14, 15 et 16. CHR-19 apporte trois actualisations visibles en WSS. Les états JSON et les captures sont conservés. Les tentatives initiales Magasin ayant échoué sur l’instrumentation du navigateur ont été conservées avec leurs rejeux. [Preuves Chromium](preuves/cloture-tls-2026-11-30/chromium/).

CHR-06, CHR-07 et CHR-08 ont produit un OR depuis l’acceptation en interface et une facture autonome distincte, avec ou sans déduction selon le cas. CHR-09 a encaissé puis confirmé le transfert. CHR-20 a consulté les dossiers fictifs réellement migrés. [Captures et états](preuves/cloture-tls-2026-11-30/chromium/)

CHR-02 a exécuté la prestation et mené l’OR d’OR01 à OR05 puis à l’état finalisé, sans facturer le diagnostic gratuit. [Journal](preuves/cloture-tls-2026-11-30/CHR-02-https.log)

Décompte consolidé. 16 parcours ont abouti, CHR-01 à 12, CHR-14 à 16 et CHR-20. CHR-13, CHR-17 et CHR-18 restent ouverts. CHR-19 est partiel malgré les cinq événements tracés. [Résultats navigateur](preuves/cloture-tls-2026-11-30/chromium/)

## Requalification Global 04

Le rejeu CHR-19 a réussi sur la version courante avec authentification officielle, TOTP, trois sessions Chromium, TLS, WSS, changement d’agence, reconnexion et retrait des droits depuis l’interface d’administration. A2 a perdu l’accès au SAV au moment de la révocation. B1 est revenu à l’écran de connexion après la perte de son dernier rôle. Le total consolidé s’établit à 17 parcours sur 20. CHR-13, CHR-17 et CHR-18 restent ouverts. [Exécution CHR-19](../../corrections/correctif-qualification-lca-global-04/preuves/chromium-chr19-cloture/execution.log)

Le rejeu CHR-17 a ensuite validé le devis en rupture, son acceptation, l’achat rattaché au besoin, la réception et la réservation de quatre unités, puis les deux livraisons de une et trois unités. Le total consolidé atteint 18 sur 20. CHR-13 et CHR-18 restent ouverts. [Exécution CHR-17](../../corrections/correctif-qualification-lca-global-04/preuves/chromium-chr17-cache/execution.log)

CHR-13 et CHR-18 ont ensuite réussi. La première exécution a atteint OR02 après l’achat, la réception et la remise de quatre unités à l’atelier. La seconde a vérifié l’exclusion mutuelle des réservations SAV et Magasin en concurrence. Le total consolidé atteint 20 sur 20. [CHR-13](../../corrections/correctif-qualification-lca-global-04/preuves/chromium-chr13-travaux/execution.log) · [CHR-18](../../corrections/correctif-qualification-lca-global-04/preuves/chromium-chr18/execution.log)
