import sys,json,re,threading,time,hashlib
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
sys.path.insert(0,str(Path('work').resolve()))
from v440_capture import helper,isolate
out=Path('outputs/u58');out.mkdir(exist_ok=True)
mode=sys.argv[1];historical=mode=='historical'
d=Path('work/w5b5/final-96-dist')
roots={'B':Path('outputs/w5b5r/B'),'D':d,'E':d,'F':d}
active=['D' if historical else 'B']
report={'mode':mode,'legs':[]}
class H(SimpleHTTPRequestHandler):
 def __init__(self,*a,**kw):super().__init__(*a,directory=str(roots[active[0]]),**kw)
 def log_message(self,*a):pass
 def end_headers(self):self.send_header('Cache-Control','no-store');super().end_headers()
 def do_GET(self):
  if self.path.split('?')[0]=='/sw.js':
   data=(roots['B']/'sw.js').read_bytes() if historical and active[0]=='B' else (roots[active[0]]/'sw.js').read_text(encoding='utf-8').replace("const CACHE_VERSION = 'v39'", "const CACHE_VERSION = 'qa-"+active[0]+"'").encode();self.send_response(200);self.send_header('Content-Type','application/javascript');self.send_header('Content-Length',str(len(data)));self.end_headers();self.wfile.write(data)
  else:super().do_GET()
server=ThreadingHTTPServer(('127.0.0.1',4284),H);threading.Thread(target=server.serve_forever,daemon=True).start()
keys=['uni_schedule_settings_v2','uni_schedule_attendance_v1','uni_schedule_notes_v1','uni_schedule_deadlines_v1']
def state(p):return p.evaluate('ks=>Object.fromEntries(ks.map(k=>[k,localStorage.getItem(k)]))',keys)
def ready(p):
 p.wait_for_function("() => !!document.getElementById('main-content')&&!document.querySelector('[inert]')")
 if p.get_by_role('button',name='Зрозуміло',exact=True).is_visible():p.get_by_role('button',name='Зрозуміло',exact=True).click()
def nav(p,n):p.get_by_role('button',name=re.compile('^'+n)).first.click()
def version(p):return p.evaluate("""()=>new Promise((resolve,reject)=>{const t=setTimeout(()=>reject(Error('SW message timeout')),5000);const c=new MessageChannel();c.port1.onmessage=e=>{clearTimeout(t);c.port1.close();resolve(e.data.version)};navigator.serviceWorker.controller.postMessage({type:'CHECK_OFFLINE_READY'},[c.port2])})""")
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(args=['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1','--no-proxy-server']);c=helper.setup_context(b,'dark',palette='midnight',reduced_motion='reduce');c.route('**/*',lambda r:r.continue_() if r.request.url.startswith('http://127.0.0.1:4284/') and r.request.method in ['GET','HEAD'] else r.abort())
  c.add_init_script("if(!localStorage.getItem('uni_schedule_attendance_v1'))localStorage.setItem('uni_schedule_attendance_v1',JSON.stringify([{lessonId:'qa-lesson',date:'2026-12-10',status:'present',updatedAt:'2026-12-10T08:00:00Z'}]));if(!localStorage.getItem('uni_schedule_deadlines_v1'))localStorage.setItem('uni_schedule_deadlines_v1',JSON.stringify([{id:'qa-deadline',title:'synthetic retained deadline',dueDate:'2027-01-01',priority:'normal',completed:false,createdAt:'2026-12-10T08:00:00Z'}]));localStorage.setItem('uni_schedule_seen_releases_v1',JSON.stringify(['rel_4_4_2']));localStorage.setItem('uni_schedule_last_installed_version_v1',JSON.stringify('4.4.2'));if(!localStorage.getItem('uni_schedule_notes_v1'))localStorage.setItem('uni_schedule_notes_v1',JSON.stringify([{id:'qa-note',lessonId:'qa-lesson',content:'keep synthetic note',updatedAt:'2026-12-10T08:00:00Z'}]));")
  # Create fixture in a separate context on an empty local response only.
  seedPage=c.new_page();seedPage.route('**/seed',lambda route:route.fulfill(status=200,content_type='text/html',body='<html></html>'))
  seedPage.goto('http://127.0.0.1:4284/seed');initial=state(seedPage);assert all(initial.values())
  stored=c.storage_state();c.close()
  c=b.new_context(storage_state=stored,viewport={'width':390,'height':844},color_scheme='dark',reduced_motion='reduce')
  c.route('**/*',lambda r:r.continue_() if r.request.url.startswith('http://127.0.0.1:4284/') and r.request.method in ['GET','HEAD'] else r.abort())
  c.add_init_script("const RD=Date;globalThis.Date=class extends RD{constructor(...args){super(...(args.length?args:['2026-12-10T10:35:00+02:00']));}static now(){return new RD('2026-12-10T10:35:00+02:00').getTime()}}")
  report['storage']='single storage_state import; no storage initialization on navigation'
  p=c.new_page();isolate(p);p.goto('http://127.0.0.1:4284/');ready(p);p.evaluate('() => navigator.serviceWorker.ready');p.wait_for_function('() => !!navigator.serviceWorker.controller');assert version(p)=='qa-'+active[0];before=state(p);assert all(before.values());report["keys"]=keys
  tab=c.new_page();isolate(tab);tab.goto('http://127.0.0.1:4284/');ready(tab);tab.evaluate('() => window.__qaDocument=123');errors=[];requests=[];report.update(oldTabErrors=errors,failedRequests=requests);tab.on('requestfailed',lambda r:requests.append({'url':r.url,'failure':r.failure}));tab.on('pageerror',lambda e:errors.append(str(e)))
  for target in (['B'] if historical else ['D','E','F']):
   p.wait_for_timeout(2800);prior=version(p);report.setdefault('trace',[]).append({'phase':'before-update','target':target,'version':prior});active[0]=target;p.evaluate('() => navigator.serviceWorker.getRegistration().then(r=>r.update())');update=p.get_by_role('button',name='Оновити',exact=True);update.wait_for(timeout=20000);assert version(p)==prior, {'target':target,'expected':prior,'actual':version(p),'phase':'waiting or offline-reload'};c.set_offline(True)
   if target!='F':
    p.reload();ready(p);assert version(p)==prior, {'target':target,'expected':prior,'actual':version(p),'phase':'offline-reload-with-second-client'};assert state(p)==before
   update=p.get_by_role('button',name='Оновити',exact=True);
   try:update.wait_for(timeout=10000)
   except Exception:
    report['reloadDiagnostics']=p.evaluate("async()=>{const r=await navigator.serviceWorker.getRegistration();return {waiting:r?.waiting?.state,installing:r?.installing?.state,active:r?.active?.state,pending:!!window.__pendingSwUpdate,body:document.body.innerText,ready:document.readyState,diag:window.__uniUpdateDiag}}");raise
   with p.expect_navigation(wait_until='domcontentloaded'):update.click()
   ready(p);assert version(p)==('v39' if historical else 'qa-'+target);assert state(p)==before
   caches=p.evaluate('() => window.caches.keys()')
   shell=p.evaluate('''async v=>{const root=await (await caches.open('rozklad-shell-'+v)).match('/');return [await root.text()===await (await fetch('/')).text(),document.querySelector('script[type=module][src]').getAttribute('src')]}''',version(p))
   assert shell[0] and (roots[target]/shell[1].lstrip('/')).exists()
   report['legs'].append(dict(target=target,version=version(p),shell=shell,cache=caches,dataEqual=True,waitingReload=target!='F'))
   if target=='E':assert all('rozklad-assets-qa-'+x in caches for x in 'BD')
   if target=='F':assert all('rozklad-assets-qa-'+x not in caches for x in 'BD')
   report['cacheKeysAfterActivation']=p.evaluate('() => caches.keys()')
   if target in ['E','B']:
    assert tab.evaluate('window.__qaDocument')==123,'unsolicited second-tab reload';nav(tab,'Опції');tab.get_by_test_id('backup-copy-btn').wait_for(timeout=10000);assert state(tab)==before;assert not errors,errors
   if target=='E':tab.close()
   for name in ['Дедлайни','Статистика','Довідник','Опції']:nav(p,name);p.wait_for_timeout(150)
   p.get_by_test_id('backup-copy-btn').wait_for();assert state(p)==before
   c.set_offline(False)
   if target=='D':
    middle=c.new_page();isolate(middle);middle.goto('http://127.0.0.1:4284/');ready(middle)
   if target=='E':middle.close()
   print(target,caches,flush=True)
  report['result']='PASS';c.close();b.close()
except Exception as e:
 report.update(result='FAIL',error=str(e));raise
finally:server.shutdown();server.server_close();(out/(mode+'.json')).write_text(json.dumps(report,indent=2))
