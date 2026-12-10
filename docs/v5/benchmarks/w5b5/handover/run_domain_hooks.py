import json,threading
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
class H(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=ThreadingHTTPServer(('127.0.0.1',4294),partial(H,directory='work/w5b5/domain-hooks'));threading.Thread(target=server.serve_forever,daemon=True).start()
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch();p=b.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.add_init_script("window.__completionWrites=[];const put=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='uni_schedule_academic_completions_v1'||k==='uni_schedule_academic_pending_sync_v1')window.__completionWrites.push({k,v});return put.call(this,k,v)};");p.goto('http://127.0.0.1:4294/');p.wait_for_function('() => !!window.domainHookSnapshot');p.wait_for_timeout(200);p.get_by_text('Unrelated',exact=True).click();p.wait_for_function('() => window.domainHookSnapshot.tick===1');snap=p.evaluate('window.domainHookSnapshot');assert snap['attendanceStable'] and snap['settingsStable'],snap;p.get_by_text('Two toggles',exact=True).click();p.wait_for_function('() => window.domainHookSnapshot.completions.target?.completed===false');writes=p.evaluate('window.__completionWrites');assert len(writes)==4,writes;p.get_by_text('Replace',exact=True).click();p.wait_for_function('() => !!window.domainHookSnapshot.completions.replacement');p.get_by_text('Merge',exact=True).click();p.wait_for_function('() => window.domainHookSnapshot.completions.replacement?.completed===false');assert not errors,errors;result={'result':'PASS','strictMode':True,'twoRapidToggles':'PASS','storageWritesForTwoMutations':len(writes),'replaceMerge':'PASS','stableUnrelatedHookResults':snap,'pageErrors':errors};Path('outputs/w5b5/domain_hooks.json').write_text(json.dumps(result,indent=2));print(result);b.close()
finally:server.shutdown();server.server_close()

