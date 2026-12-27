#!/usr/bin/env python3
"""Read-only January welcome-video playback and responsive-layout checks."""
import asyncio,json,os
from pathlib import Path
from playwright.async_api import async_playwright
BASE=os.environ.get('SITE_REVIEW_BASE','http://127.0.0.1:3000/site-review/')
async def main():
    results=[]
    async with async_playwright() as p:
        browser=await p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox'])
        for width in [1440,768,390,320]:
            context=await browser.new_context(viewport={'width':width,'height':900})
            async def guard(route):
                request=route.request
                if request.method not in ['GET','HEAD'] or not request.url.startswith(BASE):await route.abort()
                else:await route.continue_()
            await context.route('**/*',guard)
            page=await context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
            r=await page.goto(BASE+'january-intake.html',wait_until='domcontentloaded');assert r.status==200
            video=page.locator('#january-welcome-video');await video.scroll_into_view_if_needed()
            await page.wait_for_function('''() => {const v=document.getElementById('january-welcome-video'); return v.readyState>=1 && v.duration>0}''',timeout=60000)
            before=await video.evaluate('''v=>({paused:v.paused,controls:v.controls,inline:v.playsInline,autoplay:v.autoplay,width:v.videoWidth,height:v.videoHeight,duration:v.duration,poster:v.poster,preload:v.preload})''')
            assert before['paused'] and before['controls'] and before['inline'] and not before['autoplay'],before
            assert before['width']==720 and before['height']==1280,before
            assert 47<before['duration']<49,before
            assert not await page.evaluate('document.documentElement.scrollWidth>innerWidth+2'),width
            await video.focus();await video.press('Space')
            await page.wait_for_function('document.getElementById("january-welcome-video").currentTime>0.2',timeout=20000)
            await video.evaluate('v=>v.pause()')
            assert not errors,errors
            output=Path('/tmp/january-video-review');output.mkdir(exist_ok=True)
            await page.locator('.welcome-video').screenshot(path=str(output/f'welcome-{width}.png'))
            results.append({'viewport':width,**before,'plays':True})
            await context.close()
        await browser.close()
    Path('/tmp/january-video-review/results.json').write_text(json.dumps(results,indent=2))
    print('Passed four viewport checks: full portrait video, no autoplay, native controls, successful playback, no horizontal overflow.')
asyncio.run(main())
