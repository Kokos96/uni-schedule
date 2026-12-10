import json,sys,time,threading,gzip,re,statistics
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
sys.path.insert(0,str(Path('work').resolve()))
from v440_capture import helper
base=Path('work/w5b5/performance');out=Path('outputs/w5b5');records=[];servers=[];counters={};phase={};lock=threading.Lock()
settings={'subgroup':1,'department':'sp','electiveCourse':'both','theme':'dark','attendanceGoal':80,'showWeekends':False,'semesterStartDate':'2026-09-01','desktopScheduleMode':'day','scheduleSourceMode':'live','universityProfile':{'universityId':'lnu','facultyId':'1005','groupId':'ФЕП-33с','groupName':'ФЕП-33с','course':3,'subgroup':1},'seasonal':{'mode':'christmas','palette':'midnight','snowfall':'medium','animatedGarlands':True,'festiveAnimations':True}}
academic={'profileKey':'lnu|1005|ФЕП-33с','events':helper.FEP33_EVENTS,'facultySource':helper.FEKT_SOURCE,'fetchedAt':'2026-12-10T08:00:00Z'}
seed={'uni_schedule_settings_v2':settings,'uni_schedule_cached_group_v3':helper.SCHEDULE_CACHE_V3,'uni_schedule_academic_v1':academic,'uni_schedule_academic_v1:lnu%7C1005%7C%D0%A4%D0%95%D0%9F-33%D1%81':academic,'uni_schedule_seen_releases_v1':['rel_4_4_2'],'uni_schedule_last_installed_version_v1':'4.4.2','uni_schedule_attendance_v1':[],'uni_schedule_notes_v1':[],'uni_schedule_deadlines_v1':[]}
(base/'fixture.json').write_text(json.dumps(seed,ensure_ascii=False,indent=2),encoding='utf-8')
init="""const RealDate=Date;globalThis.Date=class extends RealDate{constructor(...args){super(...(args.length?args:['2026-12-10T10:35:00+02:00']));}static now(){return new RealDate('2026-12-10T10:35:00+02:00').getTime();}};
window.__long=[];window.__dom=0;new MutationObserver(list=>window.__dom+=list.length).observe(document,{subtree:true,childList:true,attributes:true,characterData:true});new PerformanceObserver(list=>window.__long.push(...list.getEntries().map(e=>({start:e.startTime,duration:e.duration})))).observe({type:'longtask',buffered:true});
"""+"for(const [k,v] of Object.entries("+json.dumps(seed,ensure_ascii=False)+")){if(localStorage.getItem(k)===null)localStorage.setItem(k,JSON.stringify(v));}"
stats={}
for i,name in enumerate('ABCD'):
 root=base/name/'dist';cfg=json.loads((base/name/'source-vercel.json').read_text());csp=next((h['value'] for rule in cfg['headers'] if rule['source']=='/(.*)' for h in rule['headers'] if h['key'].lower()=='content-security-policy'),None)
 entry=next((root/'assets').glob('index-*.js'));js=list((root/'assets').glob('*.js'));css=list((root/'assets').glob('*.css'));assets=set(re.findall(r"['\"](/assets/[^'\"]+)['\"]",(root/'sw.js').read_text()))
 stats[name]={'entryRaw':entry.stat().st_size,'entryGzip':len(gzip.compress(entry.read_bytes(),mtime=0)),'totalJS':sum(p.stat().st_size for p in js),'cssRaw':sum(p.stat().st_size for p in css),'cssGzip':sum(len(gzip.compress(p.read_bytes(),mtime=0)) for p in css),'precacheAssetCount':len(assets),'precacheAssetBytes':sum((root/p.lstrip('/')).stat().st_size for p in assets)}
 def handler_factory(variant,policy):
  class H(SimpleHTTPRequestHandler):
   protocol_version='HTTP/1.1'
   def log_message(self,*args):pass
   def do_GET(self):
    self.case=phase.get(variant,'setup')
    with lock:counters.setdefault((variant,self.case),{'requests':0,'bodyBytes':0});counters[(variant,self.case)]['requests']+=1
    super().do_GET()
   def copyfile(self,source,outputfile):
    data=source.read();outputfile.write(data)
    with lock:counters[(variant,self.case)]['bodyBytes']+=len(data)
   def end_headers(self):
    if policy:self.send_header('Content-Security-Policy',policy)
    super().end_headers()
  return H
 server=ThreadingHTTPServer(('127.0.0.1',4290+i),partial(handler_factory(name,csp),directory=str(root)));threading.Thread(target=server.serve_forever,daemon=True).start();servers.append(server)
def metrics(cdp):return {m['name']:m['value'] for m in cdp.send('Performance.getMetrics')['metrics']}
def sample(p,cdp,action):
 before=metrics(cdp);t=time.perf_counter();action();p.wait_for_function("() => !!document.getElementById('main-content')&&!document.querySelector('[inert]')");elapsed=(time.perf_counter()-t)*1000;after=metrics(cdp)
 return {'usableMs':elapsed,'fcpMs':p.evaluate("() => performance.getEntriesByName('first-contentful-paint')[0]?.startTime??null"),'longTasks':p.evaluate('() => window.__long'),'domMutationRecords':p.evaluate('() => window.__dom'),'scriptSeconds':after.get('ScriptDuration',0),'taskSeconds':after.get('TaskDuration',0),'heapBytes':after.get('JSHeapUsedSize'),'rawCDPBefore':before,'rawCDPAfter':after}
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(args=['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1','--no-proxy-server'])
  for repeat,order in enumerate(['ABCD','DCBA','BDAC']):
   for name in order:
    url='http://127.0.0.1:'+str(4290+'ABCD'.index(name))+'/';c=browser.new_context(viewport={'width':412,'height':915},color_scheme='dark',reduced_motion='reduce');c.add_init_script(init)
    def guard(route):
     if '/api/' in route.request.url:route.fulfill(status=503,content_type='application/json',body='{"error":"ISOLATED_BENCHMARK_API"}')
     elif route.request.url.startswith(url) and route.request.method in ['GET','HEAD']:route.continue_()
     else:route.abort()
    c.route('**/*',guard);p=c.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)));cdp=c.new_cdp_session(p);cdp.send('Performance.enable');case=f'{repeat}-cold';phase[name]=case
    cold=sample(p,cdp,lambda:p.goto(url,wait_until='commit'));p.evaluate('() => navigator.serviceWorker.ready');p.wait_for_function('() => !!navigator.serviceWorker.controller');p.wait_for_timeout(150);cold['http']=dict(counters[(name,case)])
    t=time.perf_counter();p.get_by_role('button',name=re.compile('^Опції')).first.click();p.get_by_role('button',name='Копіювати JSON',exact=True).wait_for();lazy=(time.perf_counter()-t)*1000
    phase[name]=f'{repeat}-warm';warm=sample(p,cdp,lambda:p.reload(wait_until='commit'));warm['http']=dict(counters.get((name,phase[name]),{'requests':0,'bodyBytes':0}))
    c.set_offline(True);phase[name]=f'{repeat}-offline';offline=sample(p,cdp,lambda:p.reload(wait_until='commit'));offline['http']=dict(counters.get((name,phase[name]),{'requests':0,'bodyBytes':0}));assert not errors,errors
    records.append({'variant':name,'repeat':repeat,'order':order,'cold':cold,'warm':warm,'offline':offline,'settingsBackupFirstUseMs':lazy,'pageErrors':errors});c.close();(out/'performance_raw.json').write_text(json.dumps({'artifacts':stats,'samples':records,'protocol':'Chromium HTTP1.1;412x915;reducedMotion;cached returning profile;fixed2026-12-10;API503fixture;externalDNSblocked;serverbodybytes uncompressed;ScriptDuration execution notCPUutilization'},indent=2));print('PERF',name,repeat,round(cold['usableMs']),round(warm['usableMs']),round(offline['usableMs']),flush=True)
  browser.close()
finally:
 for s in servers:s.shutdown();s.server_close()
