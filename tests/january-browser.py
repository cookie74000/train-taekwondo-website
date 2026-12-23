#!/usr/bin/env python3
"""January page regression checks. Never submits test leads to the live endpoint."""
import argparse
import json
from pathlib import Path
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument('--base-url', default='http://localhost:3000')
parser.add_argument('--screenshots', default='/tmp/january-review')
args = parser.parse_args()
shots = Path(args.screenshots)
shots.mkdir(parents=True, exist_ok=True)
url = args.base_url.rstrip('/') + '/january-intake.html'
submissions = []
errors = []

def mock_contact(route):
    # This route is always installed before opening the page.
    if route.request.method == 'OPTIONS':
        route.fulfill(status=204, headers={'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Allow-Methods': 'POST, OPTIONS'})
        return
    submissions.append(route.request.post_data_json)
    route.fulfill(status=200, content_type='application/json', headers={'Access-Control-Allow-Origin': '*'}, body='{"success":true,"memberKey":"mock-only"}')

def open_page(context):
    page = context.new_page()
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(url, wait_until='domcontentloaded')
    page.wait_for_function("!document.querySelector('#submit-button').disabled")
    page.wait_for_function("[...document.querySelectorAll('.brand img')].filter(i=>i.complete && i.naturalWidth).length===2")
    return page

def fill_contact(page):
    page.locator('#parent_name').fill('Test Parent')
    page.locator('#student_name').fill('Test Student')
    page.locator('#student_dob').fill('2019-06-01')
    page.locator('#email').fill('local-test@example.invalid')
    page.locator('#phone').fill('07000000000')
    page.locator('#consent').check()

def assert_geometry(page, width):
    geometry = page.evaluate('''() => ({overflow:document.documentElement.scrollWidth > innerWidth,
      logos:[...document.querySelectorAll('.brand img')].map(i=>({w:i.getBoundingClientRect().width,h:i.getBoundingClientRect().height,nw:i.naturalWidth,nh:i.naturalHeight})),
      portrait:{fit:getComputedStyle(document.querySelector('.ninja-portrait')).objectFit, position:getComputedStyle(document.querySelector('.ninja-portrait')).objectPosition}})''')
    assert not geometry['overflow'], (width, geometry)
    for logo in geometry['logos']:
        assert abs(logo['w'] / logo['h'] - logo['nw'] / logo['nh']) < .02, (width, logo)
    assert geometry['portrait']['fit'] == 'contain'
    print('Responsive geometry passed:', width, json.dumps(geometry))

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path='/usr/bin/chromium', headless=True, args=['--no-sandbox'])
    context = browser.new_context(viewport={'width': 1440, 'height': 1000}, reduced_motion='reduce')
    context.route('**/api/cm-contact', mock_contact)
    context.route('**/www.youtube.com/embed/**', lambda route: route.fulfill(status=200, content_type='text/html', body='<p>External promo player isolated during testing</p>'))
    context.route('**/www.googletagmanager.com/**', lambda route: route.abort())
    context.route('**/google-analytics.com/**', lambda route: route.abort())
    page = open_page(context)
    assert page.locator('.class-card').count() == 13
    assert page.locator('.status[data-state="full"]').count() == 2
    assert page.locator('.status[data-state="unknown"]').count() == 0
    assert page.locator('.status[data-state="upcoming"]').count() == 1
    assert '23 December 2026' in page.locator('#snapshot-note').inner_text()
    assert_geometry(page, 1440)
    page.screenshot(path=str(shots / 'desktop-top.png'))
    page.locator('#classes').evaluate("element => element.scrollIntoView({block:'start'})")
    page.screenshot(path=str(shots / 'desktop-dates.png'))
    page.locator('#programmes').scroll_into_view_if_needed()
    page.locator('.ninja-portrait').wait_for(state='visible')
    page.wait_for_function("document.querySelector('.ninja-portrait').complete && document.querySelector('.ninja-portrait').naturalWidth > 0")
    page.screenshot(path=str(shots / 'desktop-programmes.png'))

    page.locator('#town-filter').select_option('York')
    assert page.locator('.class-card:visible').count() == 2
    page.locator('#programme-filter').select_option('spectrum')
    assert page.locator('.class-card:visible').count() == 0
    assert page.locator('#no-results').is_visible()
    page.locator('#town-filter').select_option('Pocklington')
    assert page.locator('.class-card:visible').count() == 1
    page.locator('#programme-filter').select_option('family')
    assert page.locator('.class-card:visible').count() == 1
    assert 'March' in page.locator('#result-count').inner_text()
    page.locator('[data-choose="family-pocklington-march"]').click()
    assert page.locator('#programme').input_value() == 'family'
    assert page.locator('#preferred_class').input_value() == 'family-pocklington-march'
    assert page.locator('#date-field').is_hidden()
    assert 'March' in page.locator('#submit-button').inner_text()
    assert 'not a January taster' in page.locator('#selection-summary').inner_text()
    fill_contact(page)
    page.locator('#submit-button').click()
    page.locator('#form-success').wait_for(state='visible')
    assert 'March' in page.locator('#success-title').inner_text()
    assert 'March 2027' in submissions[-1]['Message']
    assert 'WAITING-LIST REQUEST' in submissions[-1]['Message']
    assert 'No January taster requested' in submissions[-1]['Message']
    assert 'Preferred taster date:' not in submissions[-1]['Message']
    page.close()

    # Current full class: no January date and waiting-list-specific outcome.
    page = open_page(context)
    page.locator('[data-choose="ninja-pocklington-basic"]').click()
    assert page.locator('#date-field').is_hidden()
    assert page.locator('#preferred_date').is_disabled()
    assert 'waiting-list' in page.locator('#submit-button').inner_text()
    fill_contact(page)
    page.locator('#submit-button').click()
    page.locator('#form-success').wait_for(state='visible')
    assert 'waiting-list' in page.locator('#success-title').inner_text()
    assert 'WAITING-LIST REQUEST' in submissions[-1]['Message']
    assert 'no taster date requested' in submissions[-1]['Message']
    page.close()

    # Available class: correct dates, required selection and preferred date in payload.
    page = open_page(context)
    page.locator('[data-choose="ninja-york"]').click()
    assert page.locator('#date-field').is_visible()
    assert [text.replace(',', '') for text in page.locator('#preferred_date option').all_text_contents()[1:]] == ['Tuesday 5 January 2027', 'Tuesday 12 January 2027', 'Tuesday 19 January 2027']
    assert page.locator('#preferred_date').get_attribute('required') is not None
    fill_contact(page)
    page.locator('#preferred_date').select_option('2027-01-12')
    page.locator('#submit-button').click()
    page.locator('#form-success').wait_for(state='visible')
    assert 'taster enquiry' in page.locator('#success-title').inner_text()
    assert 'Preferred taster date: Tuesday 12 January 2027' in submissions[-1]['Message'].replace(',', '')
    assert 'FREE TASTER ENQUIRY' in submissions[-1]['Message']
    assert submissions[-1]['DateOfBirth'] == '01/06/2019'
    assert len(submissions) == 3
    page.close()

    # Responsive layout and logo/photo checks, including the side-by-side tablet treatment.
    for width in [768, 600, 390, 320]:
        context.set_default_timeout(15000)
        page = open_page(context)
        page.set_viewport_size({'width': width, 'height': 900})
        assert_geometry(page, width)
        if width in [600, 390]:
            page.screenshot(path=str(shots / f'{width}-top.png'))
            page.locator('.ninja-portrait').evaluate("element => element.scrollIntoView({block:'start'})")
            page.wait_for_function("document.querySelector('.ninja-portrait').complete && document.querySelector('.ninja-portrait').naturalWidth > 0")
            page.screenshot(path=str(shots / f'{width}-programmes.png'))
        page.close()

    # A failed JSON refresh must not wipe the static owner-confirmed snapshot.
    context.route('**/january-classes.json', lambda route: route.abort())
    page = open_page(context)
    assert page.locator('[data-class-id="ninja-york"] .status').inner_text() == '5 places left'
    assert page.locator('[data-class-id="family-stamford"] .status').inner_text() == 'Full · waiting list'
    page.locator('[data-choose="family-stamford"]').click()
    assert page.locator('#date-field').is_hidden()
    page.close()
    browser.close()

assert not errors, errors
print(f'PASS: desktop/mobile layout, filters, class/date selection, three mocked submissions and JSON fallback. {len(submissions)} intercepted submissions; zero live leads.')

# Additional regressions from the independent review.
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path='/usr/bin/chromium', headless=True, args=['--no-sandbox'])
    context = browser.new_context(viewport={'width': 1440, 'height': 1000}, reduced_motion='reduce')
    context.route('**/api/cm-contact', mock_contact)
    context.route('**/www.googletagmanager.com/**', lambda route: route.abort())
    page = open_page(context)
    page.locator('[data-choose="family-pocklington-march"]').click()
    fill_contact(page)
    # Delay the external request, then try to change class mid-flight.
    page.evaluate('''() => {
      const original = window.fetch;
      window.fetch = (url, options) => String(url).includes('/api/cm-contact')
        ? new Promise(resolve => setTimeout(() => resolve(new Response('{"success":true}', {status:200, headers:{'Content-Type':'application/json'}})), 600))
        : original(url, options);
    }''')
    page.locator('#submit-button').click()
    assert page.locator('#programme').is_disabled()
    assert page.locator('#preferred_class').is_disabled()
    page.locator('[data-choose="ninja-york"]').evaluate('e => e.click()')
    assert page.locator('#preferred_class').input_value() == 'family-pocklington-march'
    page.locator('#form-success').wait_for(state='visible')
    assert 'March' in page.locator('#success-title').inner_text()
    page.close()

    # Network failure preserves details and re-enables the same class/date controls.
    page = open_page(context)
    page.locator('[data-choose="ninja-york"]').click()
    fill_contact(page)
    page.locator('#preferred_date').select_option('2027-01-12')
    page.evaluate('''() => {
      const original = window.fetch;
      window.fetch = (url, options) => String(url).includes('/api/cm-contact')
        ? Promise.reject(new Error('isolated test failure')) : original(url, options);
    }''')
    page.locator('#submit-button').click()
    page.locator('#form-message').wait_for(state='visible')
    assert not page.locator('#programme').is_disabled()
    assert not page.locator('#preferred_date').is_disabled()
    assert page.locator('#preferred_date').input_value() == '2027-01-12'
    assert page.locator('#parent_name').input_value() == 'Test Parent'
    assert not page.locator('#submit-button').is_disabled()
    page.close()

    # Move beyond the January campaign; no stale full assertion may contradict unknown status.
    page = context.new_page()
    page.add_init_script('''(() => {
      const OriginalDate = Date;
      const fixed = OriginalDate.parse('2027-01-24T10:00:00Z');
      window.Date = class extends OriginalDate {
        constructor(...args) { super(...(args.length ? args : [fixed])); }
        static now() { return fixed; }
      };
    })()''')
    page.goto(url, wait_until='domcontentloaded')
    page.wait_for_function("!document.querySelector('#submit-button').disabled")
    assert page.locator('.status[data-state="unknown"]').count() == 12
    assert page.locator('#full-class-note').inner_text() == ''
    assert 'This class is full' not in page.locator('#class-grid').inner_text()
    page.locator('[data-choose="family-stamford"]').click()
    assert 'waiting-list' not in page.locator('#submit-button').inner_text()
    assert 'have passed' in page.locator('#date-help').inner_text()
    page.close()
    browser.close()
print('PASS: in-flight selection lock, preserved details after failure, and expiry/hero-copy reconciliation.')
