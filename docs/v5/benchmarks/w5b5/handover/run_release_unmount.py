import json,threading
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
class H(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=ThreadingHTTPServer(('127.0.0.1',4289),partial(H,directory='work/w5b5/release-unmount'));threading.Thread(target=server.serve_forever,daemon=True).start()
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch();p=b.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.goto('http://127.0.0.1:4289/');p.wait_for_function('() => window.unmountCheckDone');calls=p.evaluate('window.releasePublishedCalls??0');assert calls==0,calls;assert not errors,errors;q=b.new_page();q.route('**/fixture.js',lambda r:r.fulfill(content_type='application/javascript',body=Path('work/w5b5/release-unmount/fixture-before.js').read_text(encoding='utf-8')));q.goto('http://127.0.0.1:4289/');q.wait_for_function('() => window.unmountCheckDone');before=q.evaluate('window.releasePublishedCalls??0');assert before==1,{'negativeControlCalls':before};b.close();result={'result':'PASS','manualBeforeHydrationThenImmediateUnmount':'PASS','publishedCatalogCallsAfterUnmount':calls,'negativeControlWithoutGuard':before,'pageErrors':errors,'scope':'instrumented release module computation; real hook; no API configured'};Path('outputs/w5b5/release_unmount.json').write_text(json.dumps(result,indent=2));print(result)
finally:server.shutdown();server.server_close()
