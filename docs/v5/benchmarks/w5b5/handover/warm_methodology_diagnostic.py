import json,time,threading
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
base=Path('work/w5b5/performance');seed=json.loads((base/'fixture.json').read_text(encoding='utf-8'));rows=[];servers=[]
init="const R=Date;globalThis.Date=class extends R{constructor(...a){super(...(a.length?a:['2026-12-10T10:35:00+02:00']));}static now(){return new R('2026-12-10T10:35:00+02:00').getTime();}};"+"for(const[k,v]of Object.entries("+json.dumps(seed)+"))if(localStorage.getItem(k)===null)localStorage.setItem(k,JSON.stringify(v));"
class H(SimpleHTTPRequestHandler):
 protocol_version='HTTP/1.1'
 def log_message(self,*a):pass
for i,k in enumerate('AD'):
 server=ThreadingHTTPServer(('127.0.0.1',4285+i),partial(H,directory=str(base/k/'dist')));threading.Thread(target=server.serve_forever,daemon=True).start();servers.append(server)
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(args=['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1','--no-proxy-server'])
  for repeat,order in enumerate(['AD','DA','AD']):
   for k in order:
    url='http://127.0.0.1:'+str(4285+'AD'.index(k))+'/';c=b.new_context(viewport={'width':412,'height':915},color_scheme='dark',reduced_motion='reduce');c.add_init_script(init)
    def guard(r):
     if '/api/' in r.request.url:r.fulfill(status=503,content_type='application/json',body='{"error":"ISOLATED_METHODOLOGY"}')
     elif r.request.url.startswith(url):r.continue_()
     else:r.abort()
    c.route('**/*',guard);p=c.new_page();p.goto(url);p.wait_for_function("() => !!document.getElementById('main-content')&&!document.querySelector('[inert]')");p.evaluate('() => navigator.serviceWorker.ready');p.wait_for_function('() => !!navigator.serviceWorker.controller');p.wait_for_timeout(150)
    t=time.perf_counter();p.reload(wait_until='commit');p.wait_for_function("() => !!document.getElementById('main-content')&&!document.querySelector('[inert]')");ui=(time.perf_counter()-t)*1000;p.wait_for_load_state('networkidle');idle=(time.perf_counter()-t)*1000;rows.append({'variant':k,'repeat':repeat,'uiReadyMs':ui,'networkIdleMs':idle,'quietWaitGapMs':idle-ui});print(k,repeat,round(ui),round(idle),flush=True);c.close()
  b.close()
finally:
 for s in servers:s.shutdown();s.server_close()
 Path('outputs/w5b5/warm_methodology_diagnostic.json').write_text(json.dumps({'purpose':'Secondary same-navigation warm UI readiness vs networkidle; NOT replacement primary A/B/C/D. HTTP1.1 samefixture; no CSP in this diagnostic only, external requests blocked. Timing comparison cannot alone prove historical root cause.','samples':rows},indent=2))
