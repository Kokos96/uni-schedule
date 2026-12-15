import subprocess,json
from pathlib import Path
out=Path('outputs/w5b5/final-browser');checks=[]
for name in ['release_behavior.py','ui_gestures.py','attendance_browser.py','run_domain_hooks.py','run_release_unmount.py']:
 p=subprocess.run(['python','work/w5b5/final_'+name],stdout=subprocess.PIPE,stderr=subprocess.STDOUT);(out/(name+'.log')).write_bytes(p.stdout);checks.append({'name':name,'exit':p.returncode});print(name,p.returncode,flush=True)
(out/'runner_results.json').write_text(json.dumps({'implementation':'6cb64a4681b902d26182f756d4a73411a0631cf4','checks':checks},indent=2))
