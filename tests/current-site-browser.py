#!/usr/bin/env python3
"""Read-only browser verification of the static maintenance preview."""
import asyncio, json, os
from pathlib import Path
from playwright.async_api import async_playwright

BASE=os.environ.get('SITE_REVIEW_BASE','http://127.0.0.1:3000/site-review/')
OUT=Path('/tmp/train-current-review');OUT.mkdir(exist_ok=True)
PAGES=['index.html','timetable.html','locations.html','ninja-skillz.html','family-taekwondo.html','spectrum-skillz.html']
PAGES += ['ninja-skillz-beverley-st-marys.html','ninja-skillz-lord-deramores.html','ninja-skillz-market-weighton.html','ninja-skillz-pocklington.html','ninja-skillz-stamford-bridge.html','taekwondo-york.html','taekwondo-beverley.html','taekwondo-stamford-bridge.html','taekwondo-market-weighton.html','taekwondo-archbishop-holgates.html','taekwondo-beverley-st-marys.html']
ARCHIVES=['october-junior-family-taekwondo.html','october-ninja-skillz.html','taster-day-september-2026.html','badger-hill-afterschool.html','lincolnshire-champs-2026.html','club-calendar.html','countdown-to-events.html']

async def main():
    results=[]
    async with async_playwright() as p:
        browser=await p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox'])
        for width,height in [(1440,1000),(390,844)]:
            context=await browser.new_context(viewport={'width':width,'height':height})
            async def guard(route):
                req=route.request
                if req.method not in ['GET','HEAD'] or any(x in req.url for x in ['googletagmanager','google-analytics','clubm.mobi','youtube.com','cloudfront.net']):await route.abort()
                else:await route.continue_()
            await context.route('**/*',guard)
            page=await context.new_page();errors=[];page.on('pageerror',lambda e: errors.append(str(e)))
            for name in PAGES:
                errors.clear()
                response=await page.goto(BASE+name,wait_until='domcontentloaded')
                assert response.status==200,(name,response.status)
                await page.wait_for_timeout(150)
                assert await page.locator('h1').count()>=1,name
                assert not errors,(name,errors)
                assert await page.locator('a[href^="january-intake.html"]').count()>0,name
                overflow=await page.evaluate('document.documentElement.scrollWidth > innerWidth + 2')
                assert not overflow,(name,width,'horizontal overflow')
                if width==390:
                    button=page.locator('.nav-toggle').first
                    if await button.count() and await button.is_visible():
                        await button.click();assert await page.locator('.mobile-nav').first.is_visible(),name
                        await button.click()
                if name in ['index.html','timetable.html','spectrum-skillz.html']:
                    await page.screenshot(path=str(OUT/f'{name[:-5]}-{width}.png'),full_page=True)
                results.append({'page':name,'width':width,'status':response.status,'errors':list(errors)})
            if os.environ.get('CHECK_ARCHIVES')=='1':
                for name in ARCHIVES:
                    errors.clear();response=await page.goto(BASE+name,wait_until='domcontentloaded');await page.wait_for_timeout(150)
                    assert response.status==200,name
                    assert not errors,(name,errors)
                    assert await page.locator('body').inner_text(),name
                    assert await page.locator('form input:not([type=hidden]):enabled,form select:enabled,form textarea:enabled,form button:enabled').count()==0,(name,'active archived form')
                    results.append({'page':name,'width':width,'status':response.status,'errors':list(errors)})
            await context.close()
        await browser.close()
    (OUT/'browser-results.json').write_text(json.dumps(results,indent=2))
    print(f'Passed {len(results)} desktop/mobile read-only page checks.',flush=True)

asyncio.run(main())
