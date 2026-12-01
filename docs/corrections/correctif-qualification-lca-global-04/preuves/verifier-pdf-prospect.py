"""Relire les PDF prospect générés par l’ERP sur MySQL."""
import json
import re
import subprocess
import xml.etree.ElementTree as ET
from pathlib import Path

proof = Path(__file__).resolve().parent


def extract(name, mode):
    path = proof / ('fiche-prospect-' + name + '.pdf')
    return subprocess.check_output(['pdftotext', mode, str(path), '-'], text=True)


def verify(case, result, description):
    assert result, description
    print(json.dumps({'case': case, 'result': description}, ensure_ascii=False))


partial = extract('partiel', '-layout')
full = extract('complet', '-layout')
verify('G04-181', re.search(r'BUDGET DU CLIENT\s+Non renseigné', partial) and
       re.search(r'PROBABILITÉ\s+Non renseignée', partial) and 'Aucune note renseignée' in partial,
       'Les champs absents restent non renseignés, avec indication française pour les notes')
notes = [int(number) for number in re.findall(r'Note (\d+): échange de qualification\.', full)]
verify('G04-182', notes == list(range(1, 101)),
       'Les cent notes accentuées de la fiche sont présentes, dans leur ordre et sans doublon')
pages = full.rstrip().split('\f')
verify('G04-183', len(pages) == 4 and all('PROSPECT N° 4' in page and 'FICHE PROSPECT' in page and
       f'Page {index} / 4' in page for index, page in enumerate(pages, 1)),
       'Titre, référence du prospect et numérotation sont repris sur les quatre pages')
namespace = {'pdf': 'http://www.w3.org/1999/xhtml'}
layout = ET.fromstring(extract('complet', '-bbox-layout'))
layout_pages = layout.findall('.//pdf:page', namespace)
for page in layout_pages:
    lines = page.findall('.//pdf:line', namespace)
    notes_y = [float(line.attrib['yMax']) for line in lines
               if line.find('pdf:word', namespace).text == 'Note']
    footer_y = [float(line.attrib['yMin']) for line in lines
                if line.find('pdf:word', namespace).text == 'Page']
    assert notes_y and len(footer_y) == 1 and max(notes_y) < footer_y[0]
verify('G04-184', len(layout_pages) == 4, 'Les notes restent au-dessus du pied de page sur chaque page')
