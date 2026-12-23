#!/usr/bin/env python3
"""Read-only inventory, dated-copy and internal-link audit of the static public site."""
import concurrent.futures
import json
import re
from pathlib import Path
from urllib.parse import urljoin, urlsplit, unquote
import requests
from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[1]
OUT = Path('/tmp/train-site-audit')
OUT.mkdir(exist_ok=True)
BASE = 'https://www.traintaekwondo.co.uk/'
pattern = re.compile(r'2026|coming soon|new class|launch|starting|starts?\b|september|october|november|15 years|14 years|13 years', re.I)
records = []
links = set()
for file in sorted(ROOT.glob('*.html')):
    soup = BeautifulSoup(file.read_text(), 'html.parser')
    for element in soup.select('script, style, noscript'): element.decompose()
    text = soup.get_text(' ', strip=True)
    findings = []
    for element in soup.select('h1,h2,h3,h4,p,li,td,th,option,a,span,div'):
        if element.find(['p','li','td','h1','h2','h3','div']): continue
        copy = element.get_text(' ', strip=True)
        if copy and pattern.search(copy) and copy not in findings: findings.append(copy)
    record = {'page': file.name, 'title': soup.title.get_text(strip=True) if soup.title else '', 'dated_copy': findings}
    records.append(record)
    (OUT / (file.stem + '.txt')).write_text(text + '\n')
    for a in soup.select('a[href]'):
        href = urljoin(BASE + file.name, a['href'])
        parsed = urlsplit(href)
        if parsed.hostname in ['www.traintaekwondo.co.uk','traintaekwondo.co.uk'] and parsed.scheme in ['http','https']:
            links.add(BASE + parsed.path.lstrip('/'))
(OUT / 'inventory.json').write_text(json.dumps(records, indent=2))
print(f'Inventoried {len(records)} static pages; {len(links)} distinct same-site links.', flush=True)
for r in records:
    if r['dated_copy'] and not r['page'].startswith('student-spotlight-'):
        print('\n' + r['page'])
        for text in r['dated_copy']: print('  ' + text[:420])

def check(url):
    try:
        response = requests.get(url, timeout=30)
        return {'url': url, 'status': response.status_code, 'final_url': response.url}
    except requests.RequestException as error:
        return {'url': url, 'status': None, 'error': str(error)}
with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
    checked = list(pool.map(check, sorted(links)))
(OUT / 'links.json').write_text(json.dumps(checked, indent=2))
failed = [r for r in checked if r['status'] != 200]
print('\nInternal-link results: ' + json.dumps({'checked':len(checked),'non_200':failed}), flush=True)
