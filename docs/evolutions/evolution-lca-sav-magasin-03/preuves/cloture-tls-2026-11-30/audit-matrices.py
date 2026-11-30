import re
import sys
from collections import Counter
from pathlib import Path

repository = Path.cwd()
directory = repository / 'docs/evolutions/evolution-lca-sav-02'
output = Path(sys.argv[1])

for filename, prefix in [('22-matrice-tests-sav.md','SAV02'), ('23-matrice-qualification-stock-sav-precedente.md','STKSAV')]:
    matrix = directory / filename
    results = []
    journals = {}
    for line in matrix.read_text().splitlines():
        if not line.startswith(f'| {prefix}-'):
            continue
        columns = [cell.strip() for cell in line.strip('|').split('|')]
        id, title = columns[:2]
        evidence = columns[-1]
        refs = re.findall(r'`([^`]+)`',evidence)
        sources = [ref for ref in refs if re.search(r'\.test\.ts:\d+$',ref)]
        logs = [ref for ref in refs if Path(ref).suffix in {'.log','.tap'}]
        source_present = any((repository/ref.split(':')[0]).is_file() for ref in sources)
        line_title = re.search(r'« (.*?) »',columns[4]) if len(columns)>4 else None
        expected = line_title[1] if line_title else title
        match = ''
        for log in logs:
            path = directory / log
            if not path.is_file():
                continue
            if log not in journals:
                journals[log] = {}
                for index, line in enumerate(path.read_text(errors='replace').splitlines(),1):
                    found = re.fullmatch(r'\s*ok \d+ - (.+)',line)
                    if found and '# SKIP' not in found[1] and '# TODO' not in found[1]:
                        journals[log].setdefault(found[1],index)
            if expected in journals[log]:
                match = f'{log}:{journals[log][expected]}'
                break
        state = 'Source et TAP repérables' if source_present and match else 'Rapprochement à compléter'
        results.append([id,title,', '.join(sources),match,state,'Pertinence et domaine à établir'])
    with (output/f'audit-historique-{prefix.lower()}.tsv').open('w') as file:
        file.write('ID\tIntitulé\tSource citée\tTAP exact et ligne\tTraçabilité\tQualification métier\n')
        for row in results:
            file.write('\t'.join(field.replace('\t',' ') for field in row)+'\n')
    print(prefix,len(results),dict(Counter(row[-2] for row in results)))
