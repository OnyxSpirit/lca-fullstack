# Documents PDF et archivage GED

Les PDF de facturation SAV et Magasin ont été générés à partir de scénarios HTTP sur MySQL, archivés par l’ERP et relus. La facture SAV présente la déduction des frais de diagnostic sur sa propre ligne. [SAV](preuves/facture-sav-remises.pdf) · [Magasin](preuves/facture-magasin-remises.pdf)

La fiche prospect a été contrôlée pour les notes historiques, modifiées et effacées. Le PDF et l’API concordent, et la tentative d’un autre commercial en OWN reçoit 404. Le PDF véhicule incorpore les images WebP, JPEG et PNG. L’inventaire distingue les photos des illustrations et omet les VIN absents sans en inventer. [Prospect](preuves/http-notes-crm.log) · [Inventaire](preuves/inventaire-vehicules-restructure.pdf)

La migration 143 a conservé les empreintes des lignes de documents GED sur la copie historique. Les changements de rendu concernent les exports courants et les documents futurs. [Contrôle de copie](preuves/migration143-historique-empreintes.log)
