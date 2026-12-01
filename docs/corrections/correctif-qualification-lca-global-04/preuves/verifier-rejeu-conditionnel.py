"""Rapproche l’inventaire conditionnel aux résultats TAP du dernier rejeu."""
import argparse
import json
import re
from pathlib import Path

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('rejeu', type=Path)
parser.add_argument('supplements', nargs='*', type=Path)
args = parser.parse_args()
proof = Path(__file__).resolve().parent
rows = json.loads((proof / 'inventaire-conditionnel-rejeu.json').read_text())['rows']
assert len(rows) == 110 and len({row['id'] for row in rows}) == 110
logs = sorted(args.rejeu.glob('partition-*/journaux/integrations-sans-wss.log')) + args.supplements
successful = {}
result = re.compile(r'^ok \d+ - (.*)$')
for path in logs:
    lines = path.read_text().splitlines()
    # Une sortie interrompue peut contenir des assertions avant la fin du processus.
    if not any(re.fullmatch(r'# duration_ms \d+(?:\.\d+)?', line) for line in lines[-12:]):
        continue
    for number, line in enumerate(lines, 1):
        match = result.match(line)
        if match and not re.search(r'\s+# (?:SKIP|TODO)\b', match[1], re.IGNORECASE):
            successful.setdefault(match[1], []).append(f'{path}:{number}')

print('Identifiant\tActivation\tIntitulé\tTraces TAP dédiées terminées')
missing = 0
for row in rows:
    references = successful.get(row['title'], [])
    missing += not references
    print(row['id'], ','.join(row['activation']), row['title'],
          ' | '.join(references) if references else 'MANQUANTE', sep='\t')
print(f'Bilan\t{len(rows)-missing}/{len(rows)}')
raise SystemExit(bool(missing))
