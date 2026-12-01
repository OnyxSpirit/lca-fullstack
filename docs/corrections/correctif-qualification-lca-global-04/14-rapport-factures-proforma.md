# Factures pro forma

Le formulaire vérifie la sélection du destinataire et des références, la quantité saisie, le prix HT et les bornes de remise avant d’autoriser l’enregistrement. Le bouton et la fonction de sauvegarde refusent une soumission pendant une mutation. Les conditions et la fiscalité restent traitées par le backend. La valeur de prix zéro saisie explicitement reste autorisée.

La sélection de stock envoie un identifiant de véhicule, distinct de l’identifiant de modèle commercial. Le backend recherche le véhicule par son identifiant et joint la version, le modèle et la marque avant d’évaluer les droits et l’éligibilité. Cette différence entre les lectures constitue une piste de diagnostic pour COR-14. Sur MySQL 8.4.11, les 32 véhicules commerciaux préexistants de l’agence active étaient vendus et dépourvus de version catalogue. Aucun n’était disponible. Elle n’a donc ni reproduit l’erreur signalée ni qualifié l’enregistrement, la réouverture et le PDF de cette pro forma.

La reproduction doit partir du véhicule déjà sélectionnable dans l’environnement de recette concerné afin de confronter l’identifiant, la réponse HTTP, les relations catalogue et l’état commercial de la ligne.

Le second inventaire SQL a retrouvé le véhicule disponible 34 dans l’agence 8 de la même base. Chromium a sélectionné ce véhicule préexistant puis montré le refus HTTP 404 « Véhicule introuvable ». La recherche commerciale effectuait une jointure obligatoire avec une version catalogue alors que la fiche de stock admettait l’identité propre du véhicule. La résolution utilise maintenant cette identité lorsque le catalogue ne fournit pas de valeur. Le stock Atelier et le périmètre d’agence restent contrôlés.

Chromium a ensuite enregistré un brouillon sur le même véhicule (HTTP 201), l’a retrouvé après rechargement et a ouvert son PDF (HTTP 200, application/pdf). MySQL a confirmé la relation au véhicule d’origine et l’absence de devis source. Le double clic a émis une seule requête POST. Deux requêtes HTTP simultanées avec la même clé ont renvoyé le même brouillon.

Un parcours Chromium HTTPS a simulé un unique refus temporaire HTTP 503 dans le backend de recette. Le formulaire a conservé le client, le véhicule et les observations, puis a réactivé le bouton. MySQL a confirmé zéro création après le refus. La nouvelle tentative a envoyé le même contenu et la même clé, reçu HTTP 201 et enregistré un seul brouillon, retrouvé après rechargement. [Journal](preuves/chromium-proforma-reprise-confirme.log) · [Capture après refus](preuves/proforma-erreur-formulaire-conserve.png)
