import json,sys,time,threading,gzip,re,statistics
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
sys.path.insert(0,str(Path('work').resolve()))
base=Path('work/w5b5/performance');out=Path('outputs/w5b5r');records=[];servers=[];counters={};phase={};lock=threading.Lock()
seed=json.loads((base/'fixture.json').read_text(encoding='utf8'))
init="""const RealDate=Date;globalThis.Date=class extends RealDate{constructor(...args){super(...(args.length?args:['2026-12-10T10:35:00+02:00']));}static now(){return new RealDate('2026-12-10T10:35:00+02:00').getTime();}};
window.__long=[];window.__dom=0;new MutationObserver(list=>window.__dom+=list.length).observe(document,{subtree:true,childList:true,attributes:true,characterData:true});new PerformanceObserver(list=>window.__long.push(...list.getEntries().map(e=>({start:e.startTime,duration:e.duration})))).observe({type:'longtask',buffered:true});
"""+"for(const [k,v] of Object.entries("+json.dumps(seed,ensure_ascii=False)+")){if(localStorage.getItem(k)===null)localStorage.setItem(k,JSON.stringify(v));}"
stats={}
for i,name in enumerate('ABCD'):
 root=Path('work/w5b5/final-96-dist') if name=='D' else out/name;cfg=json.loads((base/name/'source-vercel.json').read_text());csp=next((h['value'] for rule in cfg['headers'] if rule['source']=='/(.*)' for h in rule['headers'] if h['key'].lower()=='content-security-policy'),None)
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
 return {'navigation':p.evaluate("() => {const n=performance.getEntriesByType('navigation')[0];return [n.workerStart,n.responseStart,n.responseEnd,n.domInteractive,n.loadEventEnd,!!navigator.serviceWorker.controller]}"),'resources':p.evaluate("() => performance.getEntriesByType('resource').map(r=>[new URL(r.name).pathname,r.startTime,r.responseEnd,r.transferSize])"),'usableMs':elapsed,'fcpMs':p.evaluate("() => performance.getEntriesByName('first-contentful-paint')[0]?.startTime??null"),'longTasks':p.evaluate('() => window.__long'),'domMutationRecords':p.evaluate('() => window.__dom'),'scriptSeconds':after.get('ScriptDuration',0),'taskSeconds':after.get('TaskDuration',0),'heapBytes':after.get('JSHeapUsedSize'),'rawCDPBefore':before,'rawCDPAfter':after}
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(args=['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1','--no-proxy-server'])
  for repeat,order in enumerate(['BCD','CDB','DBC']):
   for name in order:
    url='http://127.0.0.1:'+str(4290+"ABCD".index(name))+'/';c=browser.new_context(viewport={'width':412,'height':915},color_scheme='dark',reduced_motion='reduce');c.add_init_script(init)
    def guard(route):
     if '/api/' in route.request.url:route.fulfill(status=503,content_type='application/json',body='{"error":"ISOLATED_BENCHMARK_API"}')
     elif route.request.url.startswith(url) and route.request.method in ['GET','HEAD']:route.continue_()
     else:route.abort()
    c.route('**/*',guard);p=c.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)));cdp=c.new_cdp_session(p);cdp.send('Performance.enable');case=f'{repeat}-cold';phase[name]=case
    cold=sample(p,cdp,lambda:p.goto(url,wait_until='commit'));p.evaluate('() => navigator.serviceWorker.ready');p.wait_for_function('() => !!navigator.serviceWorker.controller');p.wait_for_timeout(150);cold['http']=dict(counters[(name,case)])
    phase[name]=f'{repeat}-lazy';t=time.perf_counter();p.get_by_role('button',name=re.compile('^Опції')).first.click();p.get_by_role('button',name='Копіювати JSON',exact=True).wait_for();lazy=(time.perf_counter()-t)*1000
    phase[name]=f'{repeat}-warm';events=[];done=[]
    cdp.on('Tracing.dataCollected',lambda e:events.extend(e['value']));cdp.on('Tracing.tracingComplete',lambda e:done.append(True))
    cdp.send('Tracing.start',{'categories':'devtools.timeline,v8.execute,blink.user_timing,loading,disabled-by-default-devtools.timeline','transferMode':'ReportEvents'})
    warm=sample(p,cdp,lambda:p.reload(wait_until='commit'));warm['http']=dict(counters.get((name,phase[name]),{'requests':0,'bodyBytes':0}))
    cdp.send('Tracing.end')
    while not done:p.wait_for_timeout(20)
    keep={'RunTask','EvaluateScript','EvaluateModule','FunctionCall','TimerInstall','TimerFire','FireAnimationFrame','Layout','Paint','firstContentfulPaint','ParseHTML','v8.compile','v8.compileModule','navigationStart','RunMicrotasks','ResourceReceiveResponse','ResourceSendRequest','ResourceFinish','EventDispatch'}
    rows=[]
    for e in events:
     if e['name'] not in keep:continue
     data=e.get('args',{}).get('data',{})
     if e['name']=='RunTask' and e.get('dur',0)<1000:continue
     rows.append([e['tid'],e['name'],e['ts'],e.get('dur',0),str(data.get('url',data.get('fileName',''))).split('?')[0].split('/')[-1],data.get('timerId'),data.get('timeout'),data.get('type')])
    (out/f'trace-{name}{repeat}.json').write_text(json.dumps(rows))
    assert not errors,errors
    records.append({'variant':name,'repeat':repeat,'order':order,'warm':warm,'settingsBackupFirstUseMs':lazy,'pageErrors':errors});c.close();(out/'trace-index.json').write_text(json.dumps({'browser':browser.version,'artifacts':stats,'samples':records,'protocol':'Chromium HTTP1.1;412x915;reducedMotion;cached returning profile;fixed2026-12-10;API503fixture;externalDNSblocked;serverbodybytes uncompressed;ScriptDuration execution notCPUutilization'},indent=2));print('PERF',name,repeat,round(warm['usableMs']),flush=True)
  browser.close()
finally:
 for s in servers:s.shutdown();s.server_close()
