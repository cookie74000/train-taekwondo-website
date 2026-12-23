#!/usr/bin/env python3
"""Rebuild accessible static cards from the confirmed schedule and shared JS rules."""
import html
import json
import re
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
config = json.loads((ROOT / 'january-classes.json').read_text())
# Do not duplicate availability or waiting-list business rules in Python.
result = subprocess.run(
    ['node', '--input-type=module', '-e',
     "import {availabilityState} from './january-availability.mjs';"
     "let data='';for await(const chunk of process.stdin)data+=chunk;"
     "console.log(JSON.stringify(JSON.parse(data).classes.map(item=>availabilityState(item))));"],
    cwd=ROOT, input=json.dumps(config), text=True, capture_output=True, check=True)
states = json.loads(result.stdout)
cards = []
for item, state in zip(config['classes'], states):
    programme = item['programme']
    title = {'ninja': 'Ninja Skillz', 'family': 'Junior & Family TKD', 'spectrum': 'Spectrum Skillz'}[programme]
    maximum = item['maxAge']
    age = f"Ages {item['minAge']}–{maximum}" if maximum else 'Juniors & adults'
    suffix = ' · March 2027 waiting list' if item.get('upcoming') else ''
    label = f"{item['town']} — {item['day']} {item['time']} — {item['venue']}{suffix}"
    item['label'] = label
    attributes = {
        'class': 'class-card', 'data-class-id': item['id'], 'data-programme': programme,
        'data-town': item['town'], 'data-label': label, 'data-min-age': str(item['minAge']),
        'data-max-age': str(maximum or ''),
        'data-remaining': str(item['remaining']) if item['remaining'] is not None else '',
        'data-checked-at': item['checkedAt'] or '', 'data-expires-at': item.get('expiresAt', ''),
        'data-capacity': str(item['capacity']) if item['capacity'] is not None else '',
        'data-intake-dates': ','.join(item['intakeDates']),
        'data-upcoming': str(item.get('upcoming', False)).lower(),
        'data-start-month': item.get('startMonth', '')
    }
    attrs = ' '.join(f'{key}="{html.escape(value, quote=True)}"' for key, value in attributes.items())
    dates = ', '.join(str(int(date[-2:])) for date in item['intakeDates'])
    if item.get('upcoming'):
        date_copy = '<strong>New class · March 2027</strong><br>Exact start date to be confirmed. Not a January intake.'
    else:
        date_copy = f'Beginner intakes: <strong>{dates} January 2027</strong>'
    cards.append(f'''          <article {attrs}>
            <div class="card-top"><span class="programme-tag">{html.escape(title)}</span><span class="age-tag">{html.escape(age)}</span></div>
            <h3>{html.escape(item['town'])}</h3><p class="class-time">{html.escape(item['day'])} · {html.escape(item['time'])}</p><p class="class-venue">{html.escape(item['venue'])}</p>
            <p class="class-dates">{date_copy}</p>
            <p class="status" data-state="{state['kind']}">{html.escape(state['label'])}</p><a class="btn" href="#book" data-choose="{item['id']}" aria-label="{html.escape(state['cta'] + ': ' + label, quote=True)}">{html.escape(state['cta'])}</a>
          </article>''')
page = ROOT / 'january-intake.html'
source = page.read_text()
pattern = r'(<div class="class-grid" id="class-grid">\n).*?(        </div>\n        <p class="no-results")'
source, replacements = re.subn(pattern, lambda match: match.group(1) + '\n'.join(cards) + '\n' + match.group(2), source, count=1, flags=re.S)
if replacements != 1:
    raise RuntimeError('January class-grid markers not found; no page was written')
page.write_text(source)
(ROOT / 'january-classes.json').write_text(json.dumps(config, indent=2, ensure_ascii=False) + '\n')
print(f"Rebuilt {len(cards)} cards: 12 January classes and the upcoming March waiting list.")
