import json,threading
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
root=Path('work/w5b5/attendance');report={'result':'IN_PROGRESS','scope':'real bundled attendance service, intercepted local HTTP only','devices':[]}
class H(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=ThreadingHTTPServer(('127.0.0.1',4287),partial(H,directory=str(root)));threading.Thread(target=server.serve_forever,daemon=True).start()
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(args=['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1','--no-proxy-server'])
  for device in ['A','B']:
   c=b.new_context();calls=[];rec={'lessonId':'isolated-'+device,'date':'2026-12-10','status':'present','updatedAt':'2026-12-10T10:00:00Z'}
   def intercept(r):
    if r.request.url=='http://127.0.0.1:4287/api/attendance/sync':
     payload=r.request.post_data_json;calls.append(payload);r.fulfill(status=200,content_type='application/json',body=json.dumps({'serverTime':'2026-12-10T11:00:00Z','records':[{'lessonId':rec['lessonId'],'lessonDate':rec['date'],'status':'attended','updatedAt':rec['updatedAt'],'serverVersion':1}]}))
    elif r.request.url.startswith('http://127.0.0.1:4287/') and r.request.method=='GET':r.continue_()
    else:r.abort()
   c.route('**/*',intercept);c.add_init_script("localStorage.setItem('uni_schedule_sync_token_v1',JSON.stringify("+json.dumps({'userId':'user-'+device,'deviceId':'device-'+device,'syncToken':'synthetic-local-only-'+device})+"));");p=c.new_page();p.goto('http://127.0.0.1:4287/');p.wait_for_function('() => !!window.attendanceFixture');c.set_offline(True);p.evaluate('(r)=>attendanceFixture.enqueue({lessonId:r.lessonId,lessonDate:r.date,status:"attended",updatedAt:r.updatedAt})',rec)
   offline=p.evaluate('(r)=>attendanceFixture.sync([r])',rec);assert offline['synced'] is False;assert len(p.evaluate('() => attendanceFixture.queue()'))==1;assert len(calls)==0
   c.set_offline(False);results=p.evaluate('(r)=>Promise.all(Array.from({length:100},()=>attendanceFixture.sync([r])))',rec);assert len(calls)==2,len(calls);assert all(x['synced'] and [v['lessonId'] for v in x['records']]==[rec['lessonId']] for x in results);assert p.evaluate('() => attendanceFixture.queue()')==[];report['devices'].append({'identity':device,'offlineQueue':'PASS','onlineAcknowledgement':'PASS','hundredCallsHttpRequests':len(calls),'crossIdentityLeak':False});c.close()
  b.close()
 report['result']='PASS';print(json.dumps(report),flush=True)
except Exception as e:report.update(result='FAIL',error=str(e));raise
finally:server.shutdown();server.server_close();Path('outputs/u58r/browser/attendance_browser.json').write_text(json.dumps(report,indent=2))
