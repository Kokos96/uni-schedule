"""Run from repository root with Python Playwright and installed npm dependencies.
Synthetic VisualViewport events test geometry only, not physical OS behavior.
"""
from pathlib import Path
from tempfile import TemporaryDirectory
import subprocess
from playwright.sync_api import sync_playwright

FIXTURE = """
import React from 'react';
import {createRoot} from 'react-dom/client';
import {PremiumSelect} from './src/components/ui/PremiumSelect';
const options = Array.from({length:125}, (_,i) => ({
  value:String(i), label:'ФЕП-'+i+' '+(i<5?'five':'')+' '+(i<50?'fifty':'')
}));
createRoot(document.getElementById('root')).render(
  <PremiumSelect id="groups" label="Академічна група" value=""
    onChange={v=>document.title=v} options={options} searchable/>
);
"""

with TemporaryDirectory() as tmp, sync_playwright() as pw:
    css = Path(tmp) / 'test.css'
    subprocess.run(['node_modules/.bin/tailwindcss', '-i', 'src/index.css', '-o', str(css)], check=True)
    js = subprocess.check_output(['node_modules/.bin/esbuild', '--loader=tsx', '--bundle',
                                  '--define:process.env.NODE_ENV="production"'], input=FIXTURE.encode())
    browser = pw.chromium.launch()
    for width, height, available in [(320,568,275), (390,844,456), (844,390,175), (430,932,530)]:
        page = browser.new_page(viewport=dict(width=width, height=height), has_touch=True, is_mobile=True)
        page.context.set_offline(True)
        page.set_content('<meta name="viewport" content="width=device-width"><div id="root"></div>')
        page.add_style_tag(path=css)
        page.add_script_tag(content=js.decode())
        page.locator('#groups').tap()
        search = page.locator('#groups-search')
        search.focus()
        page.wait_for_function("() => document.querySelector('[role=dialog]').getBoundingClientRect().bottom <= innerHeight + 1")
        for h, top in [(available,0), (available-8,6), (height,0), (available,0)]:
            page.evaluate("""([height, offsetTop]) => {
              for (const [key,value] of Object.entries({height,offsetTop}))
                Object.defineProperty(visualViewport,key,{value,configurable:true});
              for (const type of ['resize','scroll']) visualViewport.dispatchEvent(new Event(type));
            }""", [h,top])
            positions = []
            for term, count in [('',125), ('fifty',50), ('five',5), ('феп-33',1),
                                ('феп-330',0), ('',125), ('феп-33',1)]:
                search.fill(term)
                page.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))')
                assert page.get_by_role('option').count() == count
                box = page.get_by_role('listbox').bounding_box()
                positions.append(search.bounding_box()['y'])
                assert min(positions) >= top and box['height'] >= 44
                assert box['y'] + box['height'] <= h + top + 1
            assert max(positions) - min(positions) < 1
        page.get_by_role('option').tap()
        assert page.title() == '33'
        page.close()
    browser.close()
