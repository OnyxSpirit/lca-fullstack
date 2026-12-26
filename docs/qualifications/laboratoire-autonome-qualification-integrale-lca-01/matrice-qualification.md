# Matrice de qualification technique LCA

État au 20 décembre 2026. Les journaux cités sont dans `/srv/lca-codex-lab/workspace/lca-fullstack/.lab-proofs/`. Une réussite ciblée ne transforme pas rétroactivement une campagne globale échouée en campagne réussie.

| Périmètre | Exécution et résultat | Preuve | État |
|---|---|---|---|
| Isolation Docker Rootless | Démon dédié `53cd447e-a901-4cd9-9172-be957e10831e`, réseau et volume fictifs recréés sans changement du Docker principal | `etat-avancement.md`, `guide-laboratoire.md` | Qualifié |
| Dépendances et compilations Node 22 | `npm ci` backend et frontend ; deux compilations réussies | Journaux du laboratoire consignés dans `etat-avancement.md` | Qualifié |
| MySQL 8.4, installation fraîche et rejeu | Deux bases fictives atteignent la migration 191 ; rejeu sans erreur ; 121 lignes de journal et aucun état partiel | Journaux de bootstrap et de rejeu du laboratoire | Qualifié pour ces modes |
| Migration depuis une copie historique représentative | Aucune sauvegarde historique disponible | Déclaration du responsable ; `etat-avancement.md` | Non exécuté |
| Backend, suite standard | 2 548 tests ; 2 315 réussis, 36 échoués, 197 ignorés lors du passage global | `backend-standard-complete-env.log` | Non qualifié globalement |
| Frontend, suite standard | 1 150 tests ; 1 111 réussis, 39 échoués, zéro ignoré lors du passage global | `frontend-complete-env.log` | Non qualifié globalement |
| Corrections frontend ciblées après passage global | 9 échecs initiaux distincts relancés avec succès : rendez-vous CRM (2), trésorerie (4), navigation (1), historique RH (1), facture SAV (1). Le résiduel du journal global est 30 échecs distincts | Sorties TAP ciblées de la reprise ; registre `integration-tests-qualifies.json` | Qualifiés individuellement |
| Intégrations MySQL, huit partitions initiales | 226 tests individuels : 150 réussis, 3 échoués, 73 ignorés ; les 3 échecs ont des relances ciblées réussies | `integrations-shard*/journaux/`, `ignores-partitions-initiales.tsv` | Non qualifié globalement |
| Contrats backend ciblés après passage global | Compteurs, RBAC facturation, non-duplication comptable, publication CRM et livraison multivéhicule ont été relancés avec leurs fichiers, zéro ignoré. Résiduel backend : 25 échecs distincts après onze cas résolus au total, dont deux erreurs de montage | Sorties TAP ciblées ; `integration-tests-qualifies.json` | Qualifiés individuellement |
| Intégrations supplémentaires | Deux campagnes : 27 puis 17 tests ; leurs 12 échecs initiaux ont des relances ciblées réussies, zéro ignoré dans ces campagnes | `extra-stage1/`, `extra-stage2/` | Qualifiés par scénario relancé |
| Documents PDF et OCR | 163 tests documentaires réussis ; test OCR réel d'un PDF image de deux pages réussi | Journaux documentaires et OCR du laboratoire | Qualifié sur ces fixtures |
| HTTP, TLS et WSS | Santé HTTPS 200 ; tests WSS proxy et notification urgente 1/1 chacun sous certificat validé | `wss-proxy-test.log`, `urgent-wss-test.log` | Qualifié sur ces scénarios |
| Amorçage administrateur | 3/3 sur base fictive distincte, zéro ignoré | `admin-provisioning-test.log` | Qualifié |
| Intégrations conditionnelles historiques | 73 ignorés dans les partitions initiales ; leurs préconditions restent à reconstruire et à relancer | `ignores-partitions-initiales.tsv` | Non qualifié |

Le verdict global reste **non qualifié** tant que les échecs et les tests ignorés applicables ne sont pas traités. Les compteurs de relance sont dédupliqués par scénario ; ils ne sont pas ajoutés aux 1 150, 2 548 ou 226 cas des passages initiaux.
