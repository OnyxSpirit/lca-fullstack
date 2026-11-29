# Rapport RBAC et multi-agences

Les corrections réutilisent les middlewares et contextes agence existants. Aucun scope `GLOBAL` ou `CONCESSION` n'a été ajouté ; les fixtures nouvelles utilisent `AGENCY`. Aucun contournement d'authentification ou de 2FA n'a été introduit.

L'authentification officielle, la 2FA, la déconnexion/reconnexion et le contexte d'agence ont été exercés dans Chromium. Les partitions MySQL dédiées contrôlent l'isolation, les changements de contexte et les interdictions inter-agences sans introduire d'autre scope que `OWN` et `AGENCY`.
