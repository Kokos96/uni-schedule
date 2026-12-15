from pathlib import Path
import subprocess,json,time,concurrent.futures
repo='/home/kostia/projects/rozklad';out=Path('outputs/w5b5/final-96');out.mkdir(exist_ok=True)
def run(name,cmd):
 t=time.perf_counter();p=subprocess.run(['wsl','-d','Ubuntu','-u','root','--','runuser','-u','kostia','--','env','PATH=/home/kostia/.nvm/versions/node/v22.23.5/bin:/usr/bin:/bin','bash','-c','cd '+repo+' && '+cmd],stdout=subprocess.PIPE,stderr=subprocess.STDOUT);(out/(name+'.log')).write_bytes(p.stdout);return {'name':name,'exit':p.returncode,'wallSeconds':time.perf_counter()-t}
sha=subprocess.check_output(['wsl','-d','Ubuntu','-u','root','--','runuser','-u','kostia','--','git','-C',repo,'rev-parse','HEAD']).decode().strip();report={'implementation':sha,'checks':[]}
def save(v):report['checks'].append(v);(out/'results.json').write_text(json.dumps(report,indent=2));print(v,flush=True)
with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
 for v in pool.map(lambda args:run(*args),[('root-ci','npm ci'),('api-ci','npm --prefix workers/api ci')]):save(v)
if any(v['exit'] for v in report['checks']):raise SystemExit('clean installation failed')
checks=[('root-audit','npm audit --json'),('api-audit','npm --prefix workers/api audit --json'),('root-runtime-audit','npm audit --omit=dev --json'),('api-runtime-audit','npm --prefix workers/api audit --omit=dev --json'),('frontend-types','npm run typecheck'),('test-script-types','npm run typecheck:tests'),('api-types','npm run typecheck:api'),('static','npm run lint:static'),('frontend-tests','npm run test:unit'),('backend-tests','npm run test:api'),('build','npm run build'),('wrangler-dry-run','cd workers/api && ./node_modules/.bin/wrangler deploy --dry-run --outdir /tmp/rozklad-w5b5-final-dry-run'),('diff','git diff --check && git diff eafee081 --check'),('root-typechecked-files','./node_modules/.bin/tsc -p tsconfig.test.json --listFilesOnly'),('api-typechecked-files','./node_modules/.bin/tsc -p workers/api/tsconfig.test.json --listFilesOnly'),('local-workers-api','node --test workers/api/tests/localD1ConstraintsAndCron.test.mjs workers/api/tests/localApiMatrix.test.mjs')]
for name,cmd in checks:save(run(name,cmd))
report['result']='PASS' if all(v['exit']==0 for v in report['checks']) else 'FAIL';(out/'results.json').write_text(json.dumps(report,indent=2));print(report['result'],flush=True)
