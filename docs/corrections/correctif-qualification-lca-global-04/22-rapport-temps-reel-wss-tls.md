# Canal WSS et TLS

La négociation du proxy existant sur le port 34453 a utilisé TLS 1.3. Le certificat présenté pour localhost a été vérifié avec l’autorité de certification de la recette. Le test WSS dédié, exécuté sur MySQL isolé avec le backend de qualification temporaire, a validé une session persistée, sa reconnexion et le refus d’un jeton invalide ou d’une session révoquée.

Les journaux `preuves/nginx-tls.log` et `preuves/wss-mysql.tap` couvrent le transport et l’authentification. Les changements visibles de l’application dans les sessions A1, A2 et B1 pour l’ensemble des workflows métier restent à qualifier.

La reprise a utilisé le même conteneur Nginx, dont la configuration était archivée. Le répertoire temporaire monté avait disparu. Il a été reconstitué avec un nouveau certificat de recette et le proxy a été démarré après autorisation. TLS 1.3 et le test WSS MySQL dédié ont de nouveau réussi.

Après la disparition du répertoire temporaire, le build de qualification et les montages TLS ont été restitués. Le test dédié a réussi sur les sources courantes après démarrage des conteneurs autorisés. [TLS](preuves/tls-passage-courant.log) · [WSS](preuves/wss-passage-courant.tap)

Le proxy de recette existant est actif sur le réseau hôte et le certificat est monté. Le contrôle du port 34453 avec le nom localhost et le certificat de recette a confirmé une négociation TLS 1.3 et une identité valide. Le parcours navigateur WSS sur le backend après correction de l’horloge reste à rejouer. [Trace TLS](preuves/tls-rejeu-horloge.log)

Le rejeu Chromium après correction de l’horloge a confirmé la détection de l’essai dans le CRM et sur une autre visite Showroom. Le retour après une seconde était visible dans les deux sessions sans rechargement. MySQL a confirmé le statut terminé, le véhicule disponible et les 102 km. [Journal WSS](preuves/chromium-g04-essai-horloge/execution.log)
