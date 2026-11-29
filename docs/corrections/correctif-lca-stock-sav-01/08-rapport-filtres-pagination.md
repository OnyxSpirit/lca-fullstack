# Rapport filtres et pagination

Les options marque/modèle utilisent les références véhicule ou, à défaut, celles de la commande. Le sélecteur de tri demandé supprimé n'est plus rendu. Les paramètres d'inventaire reprennent les filtres actifs hors pagination.

Les tests `stock-vehicle-filters`, `vehicles-stabilization` et la suite frontend complète réussissent. Chromium confirme les filtres, l'absence du tri retiré et le maintien des dix résultats associés à la commande ; les contrats HTTP/MySQL sont inclus dans la qualification conditionnelle Node 22/MySQL 8.4.
