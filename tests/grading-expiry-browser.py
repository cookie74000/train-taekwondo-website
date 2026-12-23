#!/usr/bin/env python3
"""Check all 14 grading pages without sending any notifications."""
import asyncio,json,os,re,subprocess
from pathlib import Path
from playwright.async_api import async_playwright
ROOT=Path(__file__).resolve().parents[1]
BASE=os.environ.get('SITE_REVIEW_BASE','http://127.0.0.1:3000/site-review/')
FILES=[p for p in ROOT.glob('*.html') if 'id="grading-date-notice"' in p.read_text()]

async def main():
    assert len(FILES)==14
    async with async_playwright() as p:
        browser=await p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox'])
        for width in [1440,390]:
            context=await browser.new_context(viewport={'width':width,'height':900})
            posts=[]
            async def guard(route):
                req=route.request
                if req.method not in ['GET','HEAD']:posts.append(req.url);await route.abort()
                elif not req.url.startswith(BASE):await route.abort()
                else:await route.continue_()
            await context.route('**/*',guard)
            page=await context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
            for file in FILES:
                errors.clear();r=await page.goto(BASE+file.name,wait_until='domcontentloaded');assert r.status==200
                await page.wait_for_timeout(100)
                assert await page.locator('#grading-date-notice').is_visible()
                assert await page.locator('#ttk-ready-btn').get_attribute('aria-disabled')=='true'
                cb=page.locator('.ttk-check-item input[type=checkbox]').first
                await cb.evaluate('(el)=>el.click()');assert await cb.is_checked()
                await page.reload(wait_until='domcontentloaded');await page.wait_for_timeout(100)
                assert await cb.is_checked(),(file.name,'progress not preserved')
                await page.evaluate('''() => {
                    document.querySelectorAll('.ttk-check-item input[type=checkbox]').forEach(el=>{if(!el.checked)el.click()});
                    document.getElementById('ttk-ready-btn').click();
                    Object.keys(window).filter(k=>/^ttk_notify_ready/.test(k)).forEach(k=>window[k]());
                }''')
                assert await page.locator('#ttk-ready-btn').get_attribute('aria-disabled')=='true'
                assert not posts,(file.name,posts)
                assert not errors,(file.name,errors)
                assert not await page.evaluate('document.documentElement.scrollWidth > innerWidth + 2'),file.name
            await context.close()
        await browser.close()
    print('Passed 28 desktop/mobile checklist checks: saved progress retained; zero notification POSTs.')

asyncio.run(main())
