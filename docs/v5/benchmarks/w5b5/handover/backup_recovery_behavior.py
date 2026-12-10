import sys,json,re,threading
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
sys.path.insert(0,str(Path('work').resolve()))
from v440_capture import helper,isolate
out=Path('outputs/w5b5');root=Path('work/w5b5/latest-dist');report={'implementation':'097612b','result':'IN_PROGRESS','scenarios':[]}
class H(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',4283),partial(H,directory=str(root)));threading.Thread(target=server.serve_forever,daemon=True).start()
note={'id':'fixture-note','lessonId':'lnu_fep33s_dec10_1','content':'original fixture','updatedAt':'2026-12-10T08:00:00Z'}
attendance=[{'lessonId':'lnu_fep33s_dec10_1','date':'2026-12-10','status':'present','updatedAt':'2026-12-10T08:00:00Z'}]
seed={'uni_schedule_notes_v1':[note],'uni_schedule_attendance_v1':attendance,'uni_schedule_seen_releases_v1':['rel_4_4_2'],'uni_schedule_last_installed_version_v1':'4.4.2'}
script="Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async t=>window.__backupJSON=t}});"+"if(!sessionStorage.getItem('__backupFixtureSeeded')){for(const[k,v]of Object.entries("+json.dumps(seed)+"))localStorage.setItem(k,JSON.stringify(v));sessionStorage.setItem('__backupFixtureSeeded','1');}"
def guard(route):
 if route.request.url.startswith('http://127.0.0.1:4283/') and route.request.method in ['GET','HEAD']:route.continue_()
 else:route.abort()
def ready(p):p.wait_for_function("() => !!document.getElementById('main-content')&&!document.querySelector('[inert]')")
def read(p,key):return p.evaluate('(key)=>JSON.parse(localStorage.getItem(key)||"null")',key)
def apply(p,payload,mode):
 p.mouse.move(0,0)
 p.get_by_role('button',name='Закрити сповіщення',exact=True).first.wait_for(state='hidden',timeout=10000)
 p.locator('input[type=file]').set_input_files({'name':'isolated-fixture.json','mimeType':'application/json','buffer':json.dumps(payload).encode()});dialog=p.get_by_role('dialog',name='Підтвердження імпорту');dialog.wait_for();p.get_by_test_id('backup-apply-'+mode+'-btn').click();dialog.wait_for(state='detached');assert p.evaluate('() => localStorage.getItem("uni_schedule_import_recovery_v1")===null')
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(args=['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1','--no-proxy-server']);c=helper.setup_context(b,'dark',palette='midnight');c.route('**/*',guard);c.add_init_script(script);p=c.new_page();isolate(p);errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.goto('http://127.0.0.1:4283/');ready(p)
  if p.get_by_role('button',name='Зрозуміло',exact=True).is_visible():p.get_by_role('button',name='Зрозуміло',exact=True).click()
  p.get_by_role('button',name=re.compile('^Опції')).first.click();p.get_by_test_id('backup-copy-btn').click();p.wait_for_function('() => !!window.__backupJSON');backup=json.loads(p.evaluate('window.__backupJSON'));assert backup['schemaVersion']==3;assert not any(k in json.dumps(backup) for k in ['syncToken','device_auth','p256dh'])
  p.evaluate('() => navigator.serviceWorker.ready');p.wait_for_function('() => !!navigator.serviceWorker.controller');c.set_offline(True)
  merged=json.loads(json.dumps(backup));merged['data']['notes']=[{**note,'content':'newer fixture','updatedAt':'2026-12-10T09:00:00Z'},{**note,'id':'second-fixture','content':'added fixture'}];merged['data']['attendance'][0].update(status='excused',updatedAt='2026-12-10T09:00:00Z');apply(p,merged,'merge');assert {n['id'] for n in read(p,'uni_schedule_notes_v1')}=={'fixture-note','second-fixture'};assert read(p,'uni_schedule_attendance_v1')[0]['status']=='excused'
  again=read(p,'uni_schedule_notes_v1');apply(p,merged,'merge');assert read(p,'uni_schedule_notes_v1')==again
  replaced=json.loads(json.dumps(backup));replaced['data']['notes']=[{**note,'id':'replacement-only'}];replaced['data']['settings']['scheduleSourceMode']='builtin'
  for key in ['universityProfile','selectedTrack','selectedElectives','selectedParallelGroups']:replaced['data']['settings'].pop(key,None)
  apply(p,replaced,'replace');assert [n['id'] for n in read(p,'uni_schedule_notes_v1')]==['replacement-only'];assert all(k not in read(p,'uni_schedule_settings_v2') for k in ['universityProfile','selectedTrack','selectedElectives','selectedParallelGroups']);p.reload();ready(p);assert [n['id'] for n in read(p,'uni_schedule_notes_v1')]==['replacement-only'];assert not errors,errors
  report['scenarios'].append({'backupExport':'PASS','offlineMerge':'PASS','idempotentMerge':'PASS','offlineReplace':'PASS','noOptionalSettingsLeak':'PASS','offlineReload':'PASS','pageErrors':errors});c.close()
  c=helper.setup_context(b,'dark',palette='midnight');c.route('**/*',guard)
  journal={'startedAt':'2026-12-10T08:00:00Z','keys':['uni_schedule_notes_v1'],'snapshot':{'uni_schedule_notes_v1':json.dumps([note])}}
  fault=script+"localStorage.setItem('uni_schedule_import_recovery_v1',"+json.dumps(json.dumps(journal))+");localStorage.setItem('uni_schedule_notes_v1','[]');window.__blockRecovery=true;const originalSetItem=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(window.__blockRecovery&&k==='uni_schedule_notes_v1')throw new DOMException('isolated quota fixture','QuotaExceededError');return originalSetItem.call(this,k,v);};"
  c.add_init_script(fault);p=c.new_page();isolate(p);p.goto('http://127.0.0.1:4283/');p.get_by_test_id('recovery-safe-mode').wait_for();assert p.locator('#main-content').count()==0;p.evaluate('() => {window.__blockRecovery=false}');p.get_by_test_id('recovery-safe-retry-btn').click();ready(p);assert read(p,'uni_schedule_notes_v1')==[note];assert read(p,'uni_schedule_import_recovery_v1') is None;report['scenarios'].append({'preMountSafeMode':'PASS','retryRestoresSnapshot':'PASS','journalCleared':'PASS'});c.close();b.close()
 report['result']='PASS';print(json.dumps(report),flush=True)
except Exception as e:
 report.update(result='FAIL',error=str(e));raise
finally:server.shutdown();server.server_close();(out/'backup_recovery_behavior.json').write_text(json.dumps(report,indent=2))
