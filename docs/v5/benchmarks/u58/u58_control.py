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
   data=(roots[active[0]]/'sw.js').read_bytes()
   if active[0]=='D':data=data.replace(b"const CACHE_VERSION = 'v39'",b"const CACHE_VERSION = 'qa-next'")
   self.send_response(200);self.send_header('Content-Type','application/javascript');self.send_header('Content-Length',str(len(data)));self.end_headers();self.wfile.write(data)
  elif active[0]=='D' and self.path=='/assets/index-DZ6O23qO.js':self.send_error(503)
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
  p=c.new_page();isolate(p);p.goto('http://127.0.0.1:4284/');ready(p);p.evaluate('() => navigator.serviceWorker.ready');p.wait_for_function('() => !!navigator.serviceWorker.controller');assert version(p)=='v39';before=state(p)
  def shell():return p.evaluate(r'''async()=>{const h=await(await (await caches.open('rozklad-shell-v39')).match('/')).text();const u=h.match(/src="(\/assets\/index-[^"]+.js)"/)[1];return [u,!!(await (await caches.open('rozklad-assets-v39')).match(u))]}''')
  report['before']=shell();assert report['before'][1]
  active[0]='D'
  report['newState']=p.evaluate('''async()=>{const r=await navigator.serviceWorker.getRegistration();const done=new Promise(resolve=>r.addEventListener('updatefound',()=>{const w=r.installing;w.onstatechange=()=>{if(['installed','redundant'].includes(w.state))resolve(w.state)}}));await r.update();return done}''')
  p.wait_for_timeout(700);report['after']=shell();report['sameStorage']=state(p)==before
  assert report['newState']=='redundant'
  assert report['after']==report['before'],'failed install broke active cache'
  c.set_offline(True);p.reload();ready(p);assert state(p)==before and version(p)=='v39';report['offlineRecovery']=True
  report['result']='PASS' ;c.close();b.close()
except Exception as e:
 report.update(result='FAIL',error=str(e));raise
finally:server.shutdown();server.server_close();(out/(mode+'.json')).write_text(json.dumps(report,indent=2))
