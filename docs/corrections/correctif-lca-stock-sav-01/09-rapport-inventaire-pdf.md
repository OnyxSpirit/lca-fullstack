# Rapport inventaire PDF

La route accepte statut, vue, présence, marque, modèle, commande, type, carburant, localisation, affectation, dormance et recherche. L'export n'est pas limité à la page courante et produit des libellés français.

Le client n'appelle plus qu'une fois `window.open` et ne crée plus de lien `download` de secours. Build et test `STOCK-SAV-UI-02` réussis. Chromium mesure un seul appel, un seul nouvel onglet et zéro téléchargement automatique. Le PDF HTTP 200 `application/pdf` de 2 927 octets a été extrait et relu : libellés français et 10 références `STK-000011` à `STK-000020`.
