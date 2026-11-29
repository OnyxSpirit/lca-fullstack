# Rapport qualités des interlocuteurs

Les nouvelles associations proposent exactement `OWNER`, `DRIVER`, `RESPONSIBLE`, affichées « Propriétaire », « Conducteur » et « Responsable flotte ». Le schéma et les lignes historiques ne sont pas réécrits ; aucune migration de données n'a été créée. Les tests ciblés vérifient l'absence de mise à jour silencieuse des historiques.

Chromium confirme que ces trois libellés français sont les seules valeurs proposées. Les intégrations MySQL relisent les associations historiques et les transitions sans conversion silencieuse.
