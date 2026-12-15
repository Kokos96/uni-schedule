import sys,json,re,threading,time,hashlib
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
sys.path.insert(0,str(Path('work').resolve()))
from v440_capture import helper,isolate
import tempfile,socket
out=Path('outputs/u58r');mode=sys.argv[1]
active='A';fault='';origin='http://127.0.0.1:4284/'
sha=lambda b:hashlib.sha256(b).hexdigest()
versions={n:json.loads((out/n/'precache-manifest.json').read_text()).get('revision','v39') for n in 'ANGR'}
report={'implementation':(out/'sha.txt').read_text().strip(),'A':'a07777d79de0237aa612c121e30f8ec1362fe118','R':'eafee081e94b2b2af34f129be1d631aef0157352','identities':versions,'events':[],'failed':[],'errors':[],'injected':[]}
def event(kind,**data):
 report['events'].append(dict(name=kind,served=active,**data))
 print(kind,active,flush=True)
def store():
 (out/(mode+'8.json')).write_text(json.dumps(report,indent=2))
class H(SimpleHTTPRequestHandler):
 def __init__(self,*a,**kw):super().__init__(*a,directory=str(out/active),**kw)
 def log_message(self,*a):pass
 def end_headers(self):self.send_header('Cache-Control','no-store');super().end_headers()
 def do_GET(self):
  path=self.path.split('?')[0]
  if fault and ((fault=='early' and path=='/manifest.json') or (fault!='early' and path.startswith('/assets/index-') and path.endswith('.js'))):
   report['injected'].append([fault,path])
   if fault!='early':time.sleep(.7)
   if fault=='interrupt':self.connection.shutdown(socket.SHUT_RDWR);self.connection.close();return
   if fault=='mixed':
    self.send_response(200);self.send_header('Content-Type','application/javascript');self.end_headers();self.wfile.write(b'/* incorrect bytes */');return
   if fault=='restart':time.sleep(8)
   self.send_error(503);return
  super().do_GET()
def snapshot(label,p):
 v=version(p)
 info=p.evaluate("""async()=>{let result={};for(const name of await caches.keys()){
 const c=await caches.open(name);let bytes=0,entries=0,leases=0;
 for(const r of await c.keys()){const res=await c.match(r,{ignoreVary:true});if(!res)continue;
 if(r.url.endsWith('__sw_asset_clients__'))leases=(await res.clone().json()).length;
 bytes+=(await res.arrayBuffer()).byteLength;entries++}
 result[name]={bytes,entries,leases}}return result}""")
 values=state(p)
 event(label,controller=v,caches=info,storage={k:sha((s or '').encode()) for k,s in values.items()})
 assert values==before,(label,'storage')
 return info
def page():
 q=c.new_page();isolate(q);q.set_default_timeout(12000);q.goto(origin);ready(q);q.evaluate('window.__doc=42');return q
def settings(q):
 assert q.evaluate('window.__doc')==42
 nav(q,'Опції')
 button=q.get_by_role('button',name='Копіювати JSON',exact=True)
 button.wait_for()
 assert button.is_enabled()
 if (out/'A/assets'/q.locator('script[type=module][src]').first.get_attribute('src').split('/')[-1]).exists():event('A legacy backup control')
 else:q.get_by_test_id('backup-copy-btn').wait_for()
 assert state(q)==before
def update(q,wait=True):
 global active
 q.bring_to_front();q.wait_for_timeout(2700)
 q.evaluate("""async()=>{const r=await navigator.serviceWorker.getRegistration();window.st=[];window.reg=r;r.addEventListener('updatefound',()=>{const w=r.installing;st.push(w.state);w.addEventListener("statechange",()=>st.push(w.state))},{once:true})}""")
 active=target
 q.evaluate("()=>reg.update()")
 if wait:
  q.wait_for_function("()=>st.some(x=>['redundant','installed'].includes(x))",polling=100,timeout=25000)
  event('worker',states=q.evaluate('st'))
def launch():
 ctx=pw.chromium.launch_persistent_context(profile,args=args,viewport={'width':390,'height':844},reduced_motion='reduce',color_scheme='dark')
 ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith(origin) and r.request.method in ['GET','HEAD'] else r.abort())
 ctx.on('requestfailed',lambda r:report['failed'].append([r.url.split('?')[0],r.failure]))
 ctx.on('weberror',lambda e:report['errors'].append(str(e.error)))
 ctx.add_init_script("const RD=Date;globalThis.Date=class extends RD{constructor(...args){super(...(args.length?args:['2026-12-10T10:35:00+02:00']));}static now(){return new RD('2026-12-10T10:35:00+02:00').getTime()}}")
 ctx.expose_function('observeSkip',lambda t:event('client invoked SKIP_WAITING',source=t))
 ctx.add_init_script("""const sendSW=ServiceWorker.prototype.postMessage;ServiceWorker.prototype.postMessage=function(...args){if(args[0]?.type==='SKIP_WAITING')window.observeSkip(location.pathname);return sendSW.apply(this,args)}""")
 return ctx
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
  profile=tempfile.mkdtemp(prefix='u58r-');args=['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1','--no-proxy-server']
  b.close();c=launch()
  seed=c.new_page();seed.route('**/seed',lambda r:r.fulfill(status=200,content_type='text/html',body='<html></html>'));seed.goto(origin+'seed')
  seed.evaluate('entries=>entries.forEach(({name,value})=>localStorage.setItem(name,value))',stored['origins'][0]['localStorage']);seed.close()
  p=page();p.evaluate('()=>navigator.serviceWorker.ready');p.wait_for_function('!!navigator.serviceWorker.controller')
  before=state(p);assert all(before.values()) and version(p)=='v39';snapshot('seeded once',p)
  if mode!='fault':
   p.reload();ready(p);assert version(p)=='v39';event('existing controlled A launch')
  if mode=='fault':
   target='N'
   for fault in ['early','partial','mixed','interrupt','restart']:
    active='A'
    if fault=='restart':
     update(p,False)
     for _ in range(100):
      if report['injected'][-1][0]=='restart':break
      p.wait_for_timeout(50)
     assert report['injected'][-1][0]=='restart'
     event('close during install',states=p.evaluate('st'));assert p.evaluate('async()=>!!(await navigator.serviceWorker.getRegistration()).installing');c.close();c=launch();c.set_offline(True);p=page()
    else:
     update(p);assert p.evaluate("st.includes('redundant')")
     c.set_offline(True);p.reload();ready(p)
    assert version(p)=='v39'
    info=snapshot('offline after '+fault,p)
    if fault=='partial':assert info['rozklad-assets-'+versions['N']]['entries']>0
    active='A';c.set_offline(False)
   fault=''
  for i,target in enumerate(['N'] if mode=='fault' else ['N','R']):
   prior=version(p)
   if mode!='fault':
    tab=page()
    if i==0:held=page()
   update(p);assert p.evaluate("st.includes('installed')") and version(p)==prior
   button=p.get_by_role('button',name='Оновити',exact=True);button.wait_for()
   waitcase=i==(1 if mode=='cycle' else 0)
   if waitcase:
    p.wait_for_timeout(2500)
    event('after settling',beforeReload=version(p),waiting=p.evaluate('reg.waiting?.state'),states=p.evaluate('st'))
    assert version(p)==prior and p.evaluate("reg.waiting?.state==='installed'")
    c.set_offline(True);p.reload();ready(p)
    event('offline waiting diagnostic',prior=prior,current=version(p),tab=version(tab),doc=tab.evaluate('window.__doc'),reg=p.evaluate('async()=>{const r=await navigator.serviceWorker.getRegistration();return [r.active?.state,r.waiting?.state,window.__uniUpdateDiag]}'))
    assert version(p)==prior;button.wait_for()
   if i==2:
    p.evaluate("""()=>{const k='uni_schedule_notes_v1';localStorage.setItem('uni_schedule_import_recovery_v1',JSON.stringify({startedAt:'2026-12-10T08:00:00Z',keys:[k],snapshot:{[k]:localStorage.getItem(k)}}));localStorage.setItem(k,'[]')}""")
   try:
    with p.expect_navigation(wait_until='domcontentloaded'):button.click()
   except Exception:
    event('navigation error',diag=p.evaluate('window.__uniUpdateDiag'),controller=version(p));raise
   ready(p);assert version(p)==versions[target]
   assert p.evaluate("localStorage.getItem('uni_schedule_import_recovery_v1')===null")
   event('activated',prior=prior,online=not waitcase)
   c.set_offline(True);p.reload();ready(p);p.evaluate('window.__doc=42')
   info=snapshot('offline reload',p)
   if mode!='fault':
    settings(tab);tab.close()
    if i==1:
     settings(held);held.close()
    if i>=2:assert 'rozklad-assets-v39' not in info
   settings(p);event('lazy Settings and storage PASS');c.set_offline(False)
  assert not report['errors'],report['errors']
  report['result']='PASS';c.close()
except Exception as exc:
 try:report['debug']=p.evaluate('async()=>{const r=await navigator.serviceWorker.getRegistration();return [window.st,r.waiting?.state,r.installing?.state,r.active?.state]}')
 except:pass
 report.update(result='FAIL',error=str(exc));raise
finally:store();server.shutdown();server.server_close()
