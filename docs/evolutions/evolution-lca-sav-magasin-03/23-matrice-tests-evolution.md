# Matrice de tests spécifique à l’évolution

## Règle de tenue

La matrice finale doit contenir au moins 240 scénarios réellement exécutés, individualisés et propres à cette évolution. Les tests historiques ne sont pas comptés sans assertion directement pertinente. Les lignes ci-dessous constituent le registre des preuves déjà exécutées ; le minimum contractuel n’est pas encore atteint.

| ID | Exigence | Préconditions et données | Action exécutée | Attendu / obtenu | Type | Verdict | Preuve |
|---|---|---|---|---|---|---|---|
| ESM03-DIAG-001 | DIAG-02 | Diagnostic D02, mode gratuit | PUT tarification | HT/TVA/TTC zéro, obtenu zéro | HTTP/MySQL | Réussi | test MySQL ciblé |
| ESM03-DIAG-002 | DIAG-02/08 | Diagnostic gratuit accepté | POST facture | Refus 409, obtenu 409 | HTTP/MySQL | Réussi | test MySQL ciblé |
| ESM03-DIAG-003 | DIAG-03 | HT 25 000, TVA agence 18 % | PUT tarification | Taxe 4 500, TTC 29 500, obtenus | HTTP/MySQL | Réussi | test MySQL ciblé |
| ESM03-DIAG-004 | DIAG-06 | Aucun paiement | Marquer le diagnostic réalisé | Réalisation autorisée, obtenue | HTTP/MySQL | Réussi | test MySQL ciblé |
| ESM03-FACT-001 | DIAG-07/11 | Diagnostic payant réalisé sans OR | POST facture | Facture 29 500, OR nul, obtenue | HTTP/MySQL | Réussi | test MySQL ciblé |
| ESM03-FACT-002 | DIAG-13 | Deux émissions simultanées | Deux POST facture | Une facture, réponses 200/201 | Concurrence | Réussi | test MySQL ciblé |
| ESM03-MAG-001 | MAG-01/03 | Pièce active, stock nul, quantité 4 | POST devis | Devis créé sans mouvement | HTTP/MySQL | Réussi | test MySQL ciblé |
| ESM03-MAG-002 | SAV-03/MAG-03 | Devis précédent | GET détail | Disponible 0, manquant 4 | HTTP/MySQL | Réussi | test MySQL ciblé |
| ESM03-MAG-003 | MAG-04 | Devis contenant la rupture | Émission et GET document | PDF réel obtenu et archivé | HTTP/PDF/GED | Réussi | test MySQL ciblé |
| ESM03-MAG-004 | MAG-05 | Devis émis | Deux acceptations simultanées | Une commande client, zéro achat | Concurrence | Réussi | test MySQL ciblé |
| ESM03-RBAC-001 | RBAC | Client dans une autre agence | POST devis | Rejet 409 obtenu | HTTP/MySQL | Réussi | test MySQL ciblé |
| ESM03-DOC-001 | GED | Devis émis | Relire archive | MIME PDF et SHA-256 présents | MySQL/GED | Réussi | test MySQL ciblé |
| ESM03-REG-001 | Documents historiques | Node 22 + Poppler | Rejouer 27 contrôles | 27 réussites, zéro échec | Régression PDF | Réussi | conteneur Poppler |
| ESM03-MIG-001 | Migrations | Base MySQL 8.4 vide | Bootstrap 001–141 | Niveau 141, zéro avertissement | Migration | Réussi | journal bootstrap |

## État quantitatif

Scénarios individualisés enregistrés : **14**. Objectif minimum : **240**. Restants : **226**. Aucun des scénarios restants n’est déclaré réussi par anticipation.
