"""Relit les PDF issus du rejeu HTTP avec les outils Poppler."""
import json
import re
import subprocess
import sys
from pathlib import Path

root = Path(sys.argv[1])
assert (root / 'execution.code').read_text().strip() == '0'


def read_pdf(name):
    path = root / (name + '.pdf')
    body = subprocess.check_output(['pdftotext', '-layout', str(path), '-'], text=True)
    images = subprocess.check_output(['pdfimages', '-list', str(path)], text=True)
    metadata = subprocess.check_output(['pdfinfo', str(path)], text=True)
    pages = body.rstrip().split('\f')
    objects = [line.split() for line in images.splitlines()[2:] if line.strip()]
    return body, pages, objects, metadata


def verify(case, result, detail):
    assert result, detail
    print(json.dumps({'case': 'G04-' + str(case), 'result': detail}, ensure_ascii=False))


card, card_pages, photos, card_info = read_pdf('fiche-vehicule-formats-reels')
empty_card, _, empty_photos, _ = read_pdf('fiche-vehicule-sans-photo')
illustrated, _, _, _ = read_pdf('fiche-vehicule-illustration')
inventory, inv_pages, inv_photos, inv_info = read_pdf('inventaire-vehicules-restructure')
empty_inventory, empty_pages, empty_images, _ = read_pdf('inventaire-vehicules-vide')
stock = re.search(r'VIN : (VPH-[a-z0-9]+)', card)[1]
references = re.findall(r'Référence interne : (\S+)', inventory)

verify(140, '(A4)' in card_info, 'La fiche individuelle est au format A4')
verify(141, f'VIN : {stock}' in card and f'Stock : {stock}' in card, 'VIN et référence de stock du véhicule relus')
verify(142, re.search(r'ANNÉE\s+2024', card) and re.search(r'MOTORISATION\s+Électrique', card), 'Année et motorisation enregistrées reproduites')
verify(143, re.search(r'STATUT\s+En commande', illustrated) and '(ordered)' not in illustrated, 'Statut commande restitué en français')
verify(144, 'Aucune photographie enregistrée' in empty_card and not empty_photos, 'Fiche sans média avec indication explicite et zéro image')
verify(145, len(photos) == 3 and [row[3:5] for row in photos] == [['520','320'],['320','500'],['520','320']], 'Dimensions paysage, portrait et paysage conservées')
verify(146, all(f'Page {i} / {len(card_pages)}' in page for i, page in enumerate(card_pages, 1)), 'Pieds et numéros de page continus sur la fiche')
verify(147, '(A4)' in inv_info, 'Inventaire au format A4')
verify(148, len(empty_pages) == 1 and '0 véhicule(s)' in empty_inventory and 'Aucun véhicule ne correspond' in empty_inventory and not empty_images, 'Export vide sur une page avec un message explicite')
expected = {stock, stock+'-CAT', stock+'-SANS', *(stock+'-PAGE-'+str(i) for i in range(9))}
verify(149, set(references) == expected and len(references) == len(expected), 'Douze références distinctes, sans perte ni doublon')
verify(150, len(inv_pages) == 3 and all(len(re.findall('Référence interne',p)) == 4 for p in inv_pages), 'Trois pages contenant quatre cartes chacune')
verify(151, all(f'Page {i} / 3' in page and '12 véhicule(s)' in page for i,page in enumerate(inv_pages,1)), 'Numéros de page et compteur global cohérents')
verify(152, inventory.count('Aucune photographie disponible') == 10, 'Dix cartes sans photographie et dix indications visibles')
verify(153, 'Illustration du modèle' in inv_pages[0] and 'Photographie du véhicule' in inv_pages[-1] and [row[0] for row in inv_photos] == ['1','3'], 'Légendes et images différentes pour catalogue et véhicule individuel')
verify(154, 'Statut : En commande' in inventory and inventory.count('Statut : Réceptionné') == 10 and 'Statut : Disponible' in inventory, 'Trois états du stock présentés en français dans le même inventaire')
verify(155, f'VIN : {stock}' in inv_pages[-1] and 'Année : 2024' in inv_pages[-1] and 'Motorisation : Électrique' in inv_pages[-1], 'Identifiant et données techniques du véhicule disponibles dans sa carte')

if (root / 'inventaire-presence-physique.pdf').exists():
    physical, _, _, _ = read_pdf('inventaire-presence-physique')
    ordered, _, ordered_images, _ = read_pdf('inventaire-commande')
    showroom, _, showroom_images, _ = read_pdf('inventaire-showroom')

    def stock_numbers(body):
        return re.findall(r'Référence interne : (\S+)', body)

    verify(156, stock_numbers(physical) == [stock] and '1 véhicule(s)' in physical,
           'Présence physique, un véhicule entré en stock parmi douze témoins')
    verify(157, stock_numbers(ordered) == [stock+'-CAT'] and 'Statut : En commande' in ordered and
           'Illustration du modèle' in ordered and len(ordered_images) == 1,
           'Commande non réceptionnée, un véhicule et son illustration')
    verify(158, stock_numbers(showroom) == [stock] and 'Showroom de recette' in showroom and
           'Statut : Disponible' in showroom and len(showroom_images) == 1,
           'Affectation Showroom et statut disponible combinés, une carte photographiée')
