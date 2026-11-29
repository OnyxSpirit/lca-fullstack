# Matrice des exigences

| Exigence | Implémentation | Preuve actuelle | État |
|---|---|---|---|
| STOCK-01 | Repli et priorité SQL des images | API + Chromium, 10 images et priorité/repli | Acquis |
| STOCK-02 | Composant compact | Build + test UI + Chromium 1 440/1 024/390 px | Acquis |
| STOCK-03 | Filtre commande explicite | UI/API + 10 véhicules avant/après réceptions | Acquis |
| STOCK-04 | Tri retiré | Test UI | Acquis statiquement |
| STOCK-05/06 | Options et filtres exhaustifs | Tests ciblés + Chromium + HTTP/MySQL | Acquis |
| STOCK-07/08 | PDF unique et filtré | UI/API + PDF réel relu + Chromium | Acquis |
| STOCK-09 | Transferts masqués | Test UI | Acquis statiquement |
| SAV-10 | Champs et VIN stricts | Backend/frontend + Chromium réel | Acquis |
| SAV-11 | Trois qualités | Backend/frontend + Chromium + MySQL | Acquis |
| Non-régression | Suites standard + 130 scénarios + 108 activations conditionnelles + WSS/TLS | 0 échec final, aucun test conditionnel laissé sans preuve | Acquis |
