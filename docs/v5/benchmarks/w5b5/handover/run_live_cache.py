import json,threading,hashlib
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
root=Path('work/w5b5/live-cache');out=Path('outputs/w5b5');records=[]
for variant in ['before','after']:(root/(variant+'.html')).write_text('<div id="root"></div><script src="'+variant+'.js"></script>')
class H(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',4280),partial(H,directory=str(root)));threading.Thread(target=server.serve_forever,daemon=True).start()
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch()
  for variant in ['before','after']:
   c=b.new_context();c.route('**/*',lambda r:r.continue_() if r.request.url.startswith('http://127.0.0.1:4280/') else r.abort());p=c.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.goto('http://127.0.0.1:4280/'+variant+'.html');states=[]
   for button,wanted in [(None,'A-d10-s1'),('Subgroup 2','A-d10-s2'),('Next date','A-d11-s2'),('Profile B','B-d11-s2')]:
    if button:p.get_by_role('button',name=button,exact=True).click()
    p.wait_for_function('(id)=>window.__liveState?.ids.length===1&&window.__liveState.ids[0]===id',arg=wanted);states.append(p.evaluate('window.__liveState'))
   history=p.evaluate('window.__liveHistory');assert all(not any(i.startswith('A-') for i in s['ids']) for s in history if s['group']=='B'),history
   assert not errors,errors;records.append({'variant':variant,'sourceBaseline':'311c43d','bundleSha256':hashlib.sha256((root/(variant+'.js')).read_bytes()).hexdigest(),'states':states,'noCrossProfileLeak':True,'pageErrors':errors});c.close()
  b.close()
 assert records[0]['states']==records[1]['states']
finally:server.shutdown();server.server_close();(out/'live_cache_parity.json').write_text(json.dumps(records,indent=2))
print('Nonempty live-cache subgroup/date/profile parity PASS',flush=True)
