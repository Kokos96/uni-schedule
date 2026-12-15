import sys,json,re,threading,time
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
sys.path.insert(0,str(Path('work').resolve()))
from v440_capture import helper,isolate
root=Path('outputs/u58r/N');report={'result':'IN_PROGRESS','scenarios':[]}
class H(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=ThreadingHTTPServer(('127.0.0.1',4288),partial(H,directory=str(root)));threading.Thread(target=server.serve_forever,daemon=True).start()
def touch(cdp,kind,x,y):cdp.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':[] if kind=='touchEnd' else [{'x':x,'y':y,'id':1}]})
def drag(p,cdp,dy):
 box=p.locator('[data-sheet-drag-handle=true]').first.bounding_box();x=box['x']+box['width']/2;y=box['y']+box['height']/2;touch(cdp,'touchStart',x,y)
 for i in range(1,11):touch(cdp,'touchMove',x,y+dy*i/10);p.wait_for_timeout(35)
 touch(cdp,'touchEnd',x,y+dy)
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(args=['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1','--no-proxy-server'])
  for label,w,h,rm in [('mobile',390,844,'no-preference'),('reduced-mobile',390,844,'reduce'),('desktop',1366,768,'reduce'),('mobile320',320,844,'reduce')]:
   c=helper.setup_context(b,'dark',width=w,height=h,palette='midnight',reduced_motion=rm);c.route('**/*',lambda r:r.continue_() if r.request.url.startswith('http://127.0.0.1:4288/') and r.request.method in ['GET','HEAD'] else r.abort());c.add_init_script("localStorage.setItem('uni_schedule_seen_releases_v1',JSON.stringify(['rel_4_4_2']));localStorage.setItem('uni_schedule_last_installed_version_v1',JSON.stringify('4.4.2'));");p=c.new_page();isolate(p);errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.goto('http://127.0.0.1:4288/?view=release-history');dialog=p.get_by_role('dialog',name='Історія оновлень',exact=True);dialog.wait_for();p.wait_for_timeout(400)
   if label!='desktop':
    cdp=c.new_cdp_session(p);cdp.send('Emulation.setTouchEmulationEnabled',{'enabled':True});drag(p,cdp,24);p.wait_for_timeout(700);assert dialog.is_visible(),'short drag must snap back';drag(p,cdp,190);dialog.wait_for(state='detached',timeout=5000)
   else:p.keyboard.press('Escape');dialog.wait_for(state='detached')
   p.wait_for_function("() => !!document.getElementById('main-content')&&!document.querySelector('[inert]')");p.get_by_role('radio',name='Тиждень',exact=True).click();p.wait_for_timeout(200);p.get_by_role('radio',name='День',exact=True).click();assert p.get_by_role('radio',name='День',exact=True).get_attribute('aria-checked')=='true';p.wait_for_timeout(300);assert p.locator('html').evaluate('(e)=>e.scrollWidth<=innerWidth'), 'horizontal overflow';assert not errors,errors;theme=p.get_by_role('button',name=re.compile('^Тема оформлення:'))
   if theme.is_visible():
    theme.click();p.wait_for_function("() => JSON.parse(localStorage.getItem('uni_schedule_settings_v2')).theme==='light'");theme.click();theme.click();p.wait_for_function("() => JSON.parse(localStorage.getItem('uni_schedule_settings_v2')).theme==='dark'")
   p.wait_for_timeout(200);p.screenshot(path=str(Path('outputs/u58r/browser')/('final-ui-'+label+'.png')));report['scenarios'].append({'viewport':label,'touchShortSnapBack':'PASS' if label!='desktop' else 'not touch','touchDismiss':'PASS' if label!='desktop' else 'Escape PASS','dayWeek':'PASS','overflow':False,'pageErrors':errors});c.close()
  b.close()
 report['result']='PASS';print(json.dumps(report),flush=True)
except Exception as e:report.update(result='FAIL',error=str(e));raise
finally:server.shutdown();server.server_close();Path('outputs/u58r/browser/ui_gestures.json').write_text(json.dumps(report,indent=2))
