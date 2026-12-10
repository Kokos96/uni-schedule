import sys,json,re,hashlib,base64,threading
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from functools import partial
from playwright.sync_api import sync_playwright
sys.path.insert(0,str(Path('work').resolve()))
from v440_capture import helper,isolate
ROOT=Path('work/w5b5/combined-dist');OUT=Path('outputs/w5b5');OUT.mkdir(parents=True,exist_ok=True)
config=json.loads(Path('work/w5b5/source-vercel.json').read_text())
csp=next(h['value'] for rule in config['headers'] if rule['source']=='/(.*)' for h in rule['headers'] if h['key'].lower()=='content-security-policy')
hashes=[]
for name in ['index.html','offline.html']:
 for attrs,body in re.findall(r'<script([^>]*)>([\s\S]*?)</script>',(ROOT/name).read_text(encoding='utf-8')):
  if 'src=' in attrs or not body.strip():continue
  token="'sha256-"+base64.b64encode(hashlib.sha256(body.encode()).digest()).decode()+"'"
  assert token in csp,(name,token)
  hashes.append({'artifact':name,'hash':token})
class H(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
 def end_headers(self):self.send_header('Content-Security-Policy',csp);self.send_header('Cache-Control','no-store');super().end_headers()
server=ThreadingHTTPServer(('127.0.0.1',4275),partial(H,directory=str(ROOT)));threading.Thread(target=server.serve_forever,daemon=True).start()
report={'implementation':'e0cb1ec8af2dc3e05f5305366b05d539ab33d187','artifactHashes':hashes,'scenarios':[],'result':'IN_PROGRESS'}
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(args=['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1','--no-proxy-server'])
  for label,w,h in [('mobile',390,844),('desktop',1366,768)]:
   c=helper.setup_context(b,'dark',width=w,height=h,palette='midnight');errors=[]
   c.route('**/*',lambda r:r.continue_() if r.request.url.startswith('http://127.0.0.1:4275/') and r.request.method in ['GET','HEAD'] else r.abort())
   c.add_init_script("window.__csp=[];addEventListener('securitypolicyviolation',e=>window.__csp.push({directive:e.violatedDirective,blocked:e.blockedURI}));")
   p=c.new_page();isolate(p);p.on('pageerror',lambda e:errors.append(str(e)));p.goto('http://127.0.0.1:4275/');p.wait_for_function("() => document.getElementById('main-content')&&!document.querySelector('[inert]')");p.evaluate('navigator.serviceWorker.ready');p.wait_for_function('() => !!navigator.serviceWorker.controller')
   p.wait_for_timeout(500)
   if p.get_by_role('button',name='Зрозуміло',exact=True).is_visible():p.get_by_role('button',name='Зрозуміло',exact=True).click()
   assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
   before=p.evaluate('JSON.stringify(localStorage)');c.set_offline(True);p.reload();p.wait_for_function("() => document.getElementById('main-content')&&!document.querySelector('[inert]')")
   p.wait_for_timeout(700)
   if p.get_by_role('button',name='Зрозуміло',exact=True).is_visible():p.get_by_role('button',name='Зрозуміло',exact=True).click()
   for name in ['Дедлайни','Статистика','Довідник','Опції']:
    p.get_by_role('button',name=re.compile('^'+name)).first.click();p.wait_for_timeout(250)
   p.screenshot(path=str(OUT/(label+'.png')))
   (OUT/(label+'-ui.txt')).write_text(p.locator('body').inner_text(),encoding='utf-8')
   assert not errors,errors
   violations=p.evaluate('window.__csp');assert not [v for v in violations if v['directive'].startswith('script-src')],violations
   report['scenarios'].append({'viewport':label,'install':'PASS','offlineReloadAndLazyRoutes':'PASS','pageErrors':errors,'cspViolations':violations,'storageKeys':p.evaluate('Object.keys(localStorage)')})
   c.close()
  b.close()
 report['result']='PASS';print(json.dumps(report),flush=True)
finally:
 server.shutdown();server.server_close();(OUT/'browser_acceptance.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
