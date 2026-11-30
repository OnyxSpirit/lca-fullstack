# Preuves de la qualification HTTPS/WSS et des parcours complémentaires

- `inventaire-docker-avant.txt`, `conteneur.txt`, `nginx.conf` et `nginx-resolu.txt` identifient le nouveau proxy de recette et ses montages en lecture seule. Il est conservé, avec écoute `127.0.0.1:34453`. Le backend de test écoute temporairement sur `127.0.0.1:34053` pendant chaque exécution.
- `chaine-tls.txt`, `https.txt`, `api-health.json`, `upgrades-101.txt` et les certificats publics attestent HTTPS, les contrôles de nom et de CA, le reverse proxy et les upgrades. Le test WSS Node valide la chaîne présentée et le nom d’hôte. Chromium utilise l’empreinte de la clé publique du seul certificat local. Les scripts ne contiennent ni clé privée ni jeton.
- `ic-110-final.tap` et `wss-expiration.log` attestent le cas conditionnel, puis le refus d’un jeton expiré. Les observations visibles dans les sessions navigateur sont consignées dans `chromium-wss.log`.
- `chromium/` contient les états de chaque parcours réussi, les captures et les PDF de devis Magasin. Les journaux des premières tentatives Magasin préservent les échecs de sélecteur et de capture du binaire.
- `montee-140.tap` contient l’installation intermédiaire, la montée et la reprise après interruption. `compatibilite-142.log` démontre le comparateur officiel en lecture seule sur une structure compatible et une définition attendue incompatible.
- `reliquat-avant.log`, `reservation-avant.log`, `couverture-mixte-avant.log`, `reliquat-final.log` et `couverture-mixte-apres.log` documentent les corrections des gardes. Les acteurs et les dossiers proviennent exclusivement de bases fictives de la mission.
- `audit-historique-sav02.tsv` et `audit-historique-stksav.tsv` indexent les sources et les TAP sans valider la correspondance des quotas métier à partir des seuls intitulés.

## Reprise après interruption

Le fichier `reprise-apres-interruption.log` décrit le contrôle en lecture seule de la version Git, du proxy, du certificat et des quatre journaux de migration de recette. Les captures de reprise sont dans `chromium-apres-interruption/` afin de préserver les captures antérieures.

`concurrence-finance.log` conserve le défaut HTTP 500 observé avant correction. `concurrence-finance-final.log` relève la création unique, sa réponse idempotente et la confirmation du transfert. Le contrôle d’autorisations MySQL et le TAP ciblé du transit complètent la preuve.

`frontend-apres-interruption.tap` conserve l’échec de l’assertion statique sur le premier emplacement du mappage. Le mappage final a été placé dans le traducteur de libellés existant. `frontend-libelles-valeurs.txt` contrôle les correspondances, et `chromium-mappage-final.log` montre le libellé « Partiellement payée » sur le build final via HTTPS.
