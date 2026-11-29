# Synthèse des preuves finales

Date : 29 novembre 2026 — fuseau Africa/Brazzaville.

| Preuve | Résultat | Emplacement |
|---|---:|---|
| Inventaire conditionnel | 108 activations, 81 fichiers | `inventaire-conditionnel.json` |
| Partitions 1 à 5 | codes 0 | `integrations-conditionnelles/partition-*/` |
| Partitions 6 à 8 sur reprise propre | codes 0 | `integrations-conditionnelles-reprise-propre/partition-*/` |
| Tests TAP des huit partitions | 136 réussis, 0 échec ; 1 délégué | journaux `integrations-sans-wss.log` |
| Provisioning administrateur délégué | 3/3, 0 échec, 0 ignoré | `provisioning-admin-dedie-propre/admin.tap` |
| WSS/TLS délégué | 1/1, 0 échec, 0 ignoré | `wss-tls-dedie/wss-tls.tap` |
| Chromium Stock | `PASS` | `chromium/qualification-stock-sav-browser.json` |
| Chromium SAV | `PASS` | `chromium/qualification-sav-browser.json` |
| Chromium PDF | `PASS` | `chromium/qualification-pdf-browser.json` |
| Matrice métier | 130 réussis | `../17-matrice-tests.md` |

Le seul échec de préparation au provisioning dédié provenait d'un administrateur déjà présent sur un premier schéma de qualification. Aucun utilisateur n'a été supprimé : un nouveau schéma jetable, migré jusqu'au niveau 138 sans seed administrateur, a été utilisé et la suite a réussi 3/3. De même, les partitions 6 à 8 ont été rejouées sur un schéma propre afin de ne pas confondre données résiduelles de test et défaut applicatif.
