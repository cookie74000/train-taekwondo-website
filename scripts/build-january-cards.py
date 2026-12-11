#!/usr/bin/env python3
"""Rebuild crawler-readable January class cards from the manually confirmed JSON source."""
import html
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
config = json.loads((ROOT / 'january-classes.json').read_text())
cards = []
for item in config['classes']:
    programme = item['programme']
    title = {'ninja': 'Ninja Skillz', 'family': 'Junior & Family TKD', 'spectrum': 'Spectrum Skillz'}[programme]
    maximum = item['maxAge']
    age = f"Ages {item['minAge']}–{maximum}" if maximum else 'Juniors & adults'
    label = f"{item['town']} — {item['day']} {item['time']} — {item['venue']}"
    item['label'] = label
    attributes = {'class': 'class-card', 'data-class-id': item['id'], 'data-programme': programme,
                  'data-town': item['town'], 'data-label': label, 'data-min-age': str(item['minAge']),
                  'data-max-age': str(maximum or '')}
    attrs = ' '.join(f'{key}="{html.escape(value, quote=True)}"' for key, value in attributes.items())
    cards.append(f'''          <article {attrs}>
            <div class="card-top"><span class="programme-tag">{html.escape(title)}</span><span class="age-tag">{age}</span></div>
            <h3>{html.escape(item['town'])}</h3><p class="class-time">{html.escape(item['day'])} · {html.escape(item['time'])}</p><p class="class-venue">{html.escape(item['venue'])}</p>
            <p class="status" data-state="unknown">Check availability</p><a class="btn" href="#book" data-choose="{item['id']}" aria-label="Enquire about this class: {html.escape(label, quote=True)}">Enquire about this class</a>
          </article>''')
page = ROOT / 'january-intake.html'
source = page.read_text()
pattern = r'(<div class="class-grid" id="class-grid">\n).*?(\n        </div>\n        <p class="no-results")'
source, replacements = re.subn(pattern, lambda match: match.group(1) + '\n'.join(cards) + match.group(2), source, count=1, flags=re.S)
if replacements != 1:
    raise RuntimeError('January class-grid markers not found; no page was written')
page.write_text(source)
(ROOT / 'january-classes.json').write_text(json.dumps(config, indent=2, ensure_ascii=False) + '\n')
print(f"Rebuilt {len(cards)} January beginner class cards. Availability remains hydrated from dated JSON snapshots.")
