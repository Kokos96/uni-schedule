import subprocess,json,os
from pathlib import Path
out=Path('outputs/u58r/browser');checks=[]
for name in ['backup_recovery_behavior.py','release_behavior.py','ui_gestures.py']:
 p=subprocess.run(['python','work/w5b5/run6_'+name],stdout=subprocess.PIPE,stderr=subprocess.STDOUT,env={**os.environ,'PYTHONUTF8':'1'});(out/(name+'.log')).write_bytes(p.stdout);checks.append({'name':name,'exit':p.returncode});print(name,p.returncode,flush=True)
(out/'runner_results.json').write_text(json.dumps({'implementation':'96c58c75a9f5f88b2a419fdf8f4858736dc4c416','checks':checks},indent=2))
