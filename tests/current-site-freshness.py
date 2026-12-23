#!/usr/bin/env python3
"""Public content regression checks; no production enquiries or database writes."""
from pathlib import Path
from urllib.parse import urljoin, urlsplit, unquote
import re, subprocess, unittest
from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[1]
CORE = ['index.html','timetable.html','locations.html','ninja-skillz.html','family-taekwondo.html','spectrum-skillz.html']
LANDINGS = ['ninja-skillz-beverley-st-marys.html','ninja-skillz-lord-deramores.html','ninja-skillz-market-weighton.html','ninja-skillz-pocklington.html','ninja-skillz-stamford-bridge.html','taekwondo-york.html','taekwondo-beverley.html','taekwondo-stamford-bridge.html','taekwondo-market-weighton.html','taekwondo-archbishop-holgates.html','taekwondo-beverley-st-marys.html']
ARCHIVES = ['october-junior-family-taekwondo.html','october-ninja-skillz.html','taster-day-september-2026.html','badger-hill-afterschool.html','lincolnshire-champs-2026.html','club-calendar.html','countdown-to-events.html']

def source(name): return (ROOT/name).read_text()
def soup(name): return BeautifulSoup(source(name),'html.parser')
def visible(name):
    doc=soup(name)
    for el in doc(['script','style','noscript']): el.decompose()
    return doc.get_text(' ',strip=True)

class Freshness(unittest.TestCase):
    def test_current_pages_no_expired_campaign(self):
        for name in CORE+LANDINGS:
            with self.subTest(page=name):
                text=visible(name)
                self.assertNotRegex(text,r'(?i)(?:opening|opens|launching|recruiting for|starting).{0,35}(?:Sep|2025|2026)')
                self.assertNotRegex(text,r'(?i)throughout September|September (?:Intakes|Classes Start)')
                self.assertIn('january-intake.html',source(name))
    def test_york_single_ninja_and_no_spectrum(self):
        for name,selector in [('timetable.html','.tt-card'),('locations.html','.location-full-card')]:
            cards=[c for c in soup(name).select(selector) if ('Tuesday' if name.startswith('timetable') else 'York — Lord') in c.get_text()]
            self.assertTrue(cards)
            text=cards[0].get_text(' ',strip=True)
            self.assertIn('3–7',text);self.assertIn('5:00–5:30',text)
            self.assertNotIn('4:30',text);self.assertNotIn('Spectrum',text)
    def test_pocklington_spectrum_thursday(self):
        text=visible('spectrum-skillz.html')
        self.assertIn('Thursday',text);self.assertIn('5:30',text);self.assertIn('6:00',text)
        self.assertIn('The Masonic Lodge',text);self.assertNotIn('Wednesday',text)
    def test_beginners_and_advanced_preserved(self):
        for name in ['timetable.html','locations.html']:
            text=visible(name)
            self.assertIn('5:30–6:30',text);self.assertIn('6:30–7:30',text)
            self.assertIn('7:00–8:00',text);self.assertIn('10:30–11:30',text)
    def test_march_separate_and_unconfirmed(self):
        for name in ['index.html','timetable.html','locations.html']:
            text=visible(name)
            self.assertIn('March 2027',text);self.assertIn('to be confirmed',text)
    def test_archives_clearly_labelled_and_no_old_booking(self):
        for name in ARCHIVES:
            with self.subTest(page=name):
                doc=soup(name);self.assertRegex(visible(name),r'(?i)archive|past (?:event|intake)|historical')
                for form in doc.select('form'):
                    for control in form.select('input,select,textarea,button'):
                        if control.get('type')=='hidden':continue
                        parent=control.find_parent('fieldset',disabled=True)
                        self.assertTrue(control.has_attr('disabled') or parent is not None,'Active archived form: '+name)
    def test_no_expired_or_fake_countdowns(self):
        for name in LANDINGS+['countdown-to-events.html']:
            with self.subTest(page=name):
                self.assertNotRegex(source(name),r"new Date\(['\"]2026-(?:05|06|09)")
                self.assertNotRegex(visible(name),r'\b(?:58|65|70)%\s*(?:full|booked)')
    def test_broken_destinations_removed(self):
        for path in ROOT.glob('*.html'):
            self.assertNotRegex(path.read_text(),r'href=[\"\"](?:/?classes|/?free-taster)\.html')
    def test_local_html_destinations_exist(self):
        for path in ROOT.glob('*.html'):
            for a in BeautifulSoup(path.read_text(),'html.parser').select('a[href]'):
                parsed=urlsplit(urljoin('https://www.traintaekwondo.co.uk/'+path.name,a['href']))
                if parsed.hostname not in ('www.traintaekwondo.co.uk','traintaekwondo.co.uk'):continue
                if parsed.path.endswith('.html'):
                    self.assertTrue((ROOT/unquote(parsed.path).lstrip('/')).is_file(),f'{path.name} -> {parsed.path}')
    def test_ellen_current_rank_historical_photo(self):
        self.assertIn('4th',visible('team-ellen-simmons.html'))
        self.assertIn('4th Dan',visible('about.html'))
        doc=soup('team-ellen-simmons.html')
        img=doc.select_one('img[src*="ellen-simmons-3rd-dan"]')
        self.assertIsNotNone(img);self.assertIn('3rd',img['alt'])
        self.assertIn('2022',visible('team-ellen-simmons.html'))
    def test_approved_afterschool_checkout_unchanged(self):
        self.assertIn('https://buy.stripe.com/00wfZg0yP6QU3MIbcAbII0k',source('afterschool-clubs.html'))
    def test_connected_endpoints_preserved(self):
        changed=subprocess.check_output(['git','diff','--name-only'],cwd=ROOT,text=True).splitlines()
        for name in changed:
            if not name.endswith('.html'):continue
            before=subprocess.check_output(['git','show','HEAD:'+name],cwd=ROOT,text=True)
            endpoints=set(re.findall(r'https://(?:formspree\.io|buy\.stripe\.com)/[^\s\"\'<>]+|https://tkddash-iamcuj9t\.manus\.space/api/cm-contact',before))
            for endpoint in endpoints:
                self.assertIn(endpoint,source(name),f'Connected endpoint removed: {name}')

if __name__=='__main__': unittest.main(verbosity=2)
