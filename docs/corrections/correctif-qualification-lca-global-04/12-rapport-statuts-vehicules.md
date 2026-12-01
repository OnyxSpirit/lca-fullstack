# Motif du changement de statut d’un véhicule

Le dernier argument du dialogue de changement de statut fournit désormais « Motif ». Le composant de dialogue continue d’utiliser son libellé générique pour les autres appels. Le payload envoyé sur la route du changement de statut reste composé du nouveau statut et du motif déjà exigé. Les contrôles de transition, les permissions, l’historique et la notification du changement relèvent toujours de la route existante.

Chromium a ouvert le sélecteur sur un véhicule isolé de recette et a vérifié le champ « Motif ». Le scénario a annulé le dialogue après observation. La capture se trouve dans `preuves/chromium/vehicule-dialogue-motif.png`.
