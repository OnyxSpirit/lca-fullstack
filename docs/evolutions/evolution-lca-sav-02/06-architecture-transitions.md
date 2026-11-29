# Architecture des transitions

Lot : EVOLUTION-LCA-SAV-02  
Date : 29 novembre 2026

Chaque transition est validée sous transaction et verrou FOR UPDATE. Les sauvegardes D03 restent distinctes des transitions. L’historique `service_workflow_history` conserve acteur, date, action et étapes.

## Preuves

- `preuves/integration-mysql-sav-02.md`
- `preuves/migration-139.md`
- `preuves/qualification-ciblee.md`

