import json,sys,threading,re
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
sys.path.insert(0,str(Path('work').resolve()))
from v440_capture import helper,isolate
root=Path('outputs/u58r/N');out=Path('outputs/u58r/browser');report={'implementation':'a54e39aec9260801687626183588405d4c25a127','result':'IN_PROGRESS','scenarios':[]}
config=json.loads(Path('work/w5b5/source-vercel.json').read_text());csp=next(h['value'] for rule in config['headers'] if rule['source']=='/(.*)' for h in rule['headers'] if h['key'].lower()=='content-security-policy')
class H(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
 def end_headers(self):self.send_header('Content-Security-Policy',csp);super().end_headers()
server=ThreadingHTTPServer(('127.0.0.1',4282),partial(H,directory=str(root)));threading.Thread(target=server.serve_forever,daemon=True).start()
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(args=['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1','--no-proxy-server'])
  for label,w,h in [('mobile',390,844),('desktop',1366,768)]:
   c=helper.setup_context(b,'dark',width=w,height=h,palette='midnight');c.route('**/*',lambda route:route.continue_() if route.request.url.startswith('http://127.0.0.1:4282/') and route.request.method in ['GET','HEAD'] else route.abort());p=c.new_page();isolate(p);errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
   url='http://127.0.0.1:4282/?view=release&version=4.4.2';p.goto(url);content=p.get_by_test_id('whats-new-modal-content');content.wait_for();assert 'v4.4.2' in content.inner_text();assert p.get_by_role('dialog').count()==1;assert 'view=release' not in p.url
   p.get_by_role('button',name='Зрозуміло',exact=True).click();content.wait_for(state='detached');assert 'rel_4_4_2' in p.evaluate("() => JSON.parse(localStorage.getItem('uni_schedule_seen_releases_v1')||'[]')")
   p.evaluate("() => navigator.serviceWorker.dispatchEvent(new MessageEvent('message',{data:{type:'OPEN_DEEP_LINK',url:location.origin+'/?view=release-history'}}))")
   history=p.get_by_role('dialog',name='Історія оновлень',exact=True);history.wait_for();assert p.get_by_role('dialog').count()==1;history.get_by_label('Закрити',exact=True).click();history.wait_for(state='detached')
   p.evaluate('() => navigator.serviceWorker.ready');p.wait_for_function('() => !!navigator.serviceWorker.controller');c.set_offline(True);p.goto(url);content.wait_for();assert 'v4.4.2' in content.inner_text();assert p.get_by_role('dialog').count()==1;p.screenshot(path=str(out/(label+'-release-offline.png')))
   assert not errors,errors;report['scenarios'].append({'viewport':label,'coldDeepLink':'PASS','seenAfterClose':'PASS','swHistoryMessage':'PASS','offlineDeepLink':'PASS','noModalCollision':True,'pageErrors':errors});c.close()
  b.close()
 report['result']='PASS';print(json.dumps(report),flush=True)
finally:server.shutdown();server.server_close();(out/'release_behavior.json').write_text(json.dumps(report,indent=2))
