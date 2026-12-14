from pathlib import Path
import json,threading,re,sys
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from functools import partial
from playwright.sync_api import sync_playwright
fixtures=json.loads(Path(r'\\wsl.localhost\Ubuntu\home\kostia\.cache\uni-u59-e6186eb\fixtures.json').read_text(encoding='utf8'))
out=Path('outputs/u59');out.mkdir(exist_ok=True)
class H(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',4389),partial(H,directory=r'\\wsl.localhost\Ubuntu'+Path(r'\\wsl.localhost\Ubuntu\home\kostia\.cache\uni-u59-e6186eb\latest').read_text().strip().replace('/','\\')+r'\dist'))
threading.Thread(target=server.serve_forever,daemon=True).start()
url='http://127.0.0.1:4389/'
result=[]
with sync_playwright() as pw:
 b=pw.chromium.launch(args=['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1','--no-proxy-server'])
 for name,date in [('ІНА-35с','2026-12-19'),('ФЕП-33с','2026-12-19'),('ІНАМ-21с','2026-11-12'),('ФЕП-33с','2026-12-15'),('ФЕП-33с','2027-01-08'),('МВП-33с','2026-12-19')]:
  data=fixtures[name];f=data['facultyId']
  sett=dict(scheduleSourceMode='live',subgroup=1,department='sp',theme='dark',universityProfile=dict(universityId='lnu',facultyId=f,groupId=name,groupName=name,subgroup=1,course=3 if name!='ІНАМ-21с' else 2))
  seed=dict(uni_schedule_settings_v2=sett,uni_schedule_last_installed_version_v1='4.4.2',uni_schedule_seen_releases_v1=['rel_4_4_2'])
  c=b.new_context(viewport={'width':390,'height':844},timezone_id='Europe/Kyiv',reduced_motion='reduce',storage_state={'cookies':[],'origins':[{'origin':url[:-1],'localStorage':[{'name':k,'value':json.dumps(v)} for k,v in seed.items()]}]})
  c.add_init_script("const RD=Date;globalThis.Date=class extends RD{constructor(...a){super(...(a.length?a:['"+date+"T10:35:00+02:00']))}static now(){return new RD('"+date+"T10:35:00+02:00').getTime()}}")
  row=dict(group=name,date=date,requests=[]);result.append(row)
  def route(r):
   req=r.request
   if '/api/academic/calendar?' in req.url:
    row['requests'].append(req.url.split('?')[1])
    if offline:r.abort()
    else:r.fulfill(json=data,headers={'Access-Control-Allow-Origin':'*'})
   elif req.url.startswith(url) and '/api/' not in req.url:r.continue_()
   elif '/api/' in req.url:r.fulfill(status=503,json={},headers={'Access-Control-Allow-Origin':'*'})
   else:r.abort()
  offline=False;c.route('**/*',route);p=c.new_page();p.set_default_timeout(6000)
  try:
   p.goto(url);p.wait_for_function("()=>!!navigator.serviceWorker.controller")
   for offline in [False,True]:
    if offline:c.set_offline(True);p.reload()
    p.wait_for_function("()=>!!document.querySelector('#main-content')&&!document.querySelector('[inert]')")
    p.wait_for_timeout(600)
    profile='lnu|'+f+'|'+name
    cache=p.evaluate("key=>JSON.parse(localStorage.getItem('uni_schedule_academic_v1:'+encodeURIComponent(key)))",profile)
    assert cache and cache['profileKey']==profile and cache['events']==data['events']
    expected=[e['subject'] for e in data['events'] if e['eventType'] in ['exam','credit'] and e['date']==date]
    obs=row['offline' if offline else 'online']={'expectedItems':len(expected),'cache':len(cache['events'])}
    def matches(id):
     target=p.get_by_test_id(id)
     return all(x in target.inner_text() for x in expected) if expected else not target.count()
    obs['day']=matches('academic-day-events')
    entry=p.get_by_test_id('adaptive-session-row')
    if entry.count():
     entry.click();obs['session']=matches('academic-session-sheet');p.keyboard.press('Escape');p.wait_for_timeout(300)
    else:obs['session']='absent'
    p.get_by_text('Тиждень',exact=True).first.click();p.wait_for_timeout(650)
    obs['week']=matches('week-academic-events')
    p.get_by_text('День',exact=True).first.click();p.wait_for_timeout(400)
  except Exception as e:row['error']=repr(e)[:210];print(p.locator('body').inner_text()[:350])
  print(name,date,row.get('online'),row.get('offline'),row.get('error'),flush=True)
  c.close();(out/'browser.json').write_text(json.dumps(result,indent=2,ensure_ascii=False),encoding='utf8')
 b.close()
server.shutdown()

