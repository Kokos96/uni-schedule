import os,json,time,subprocess,shutil
from pathlib import Path
r=Path('/home/kostia/projects/rozklad');w=Path('/mnt/c/Users/lev68/Documents/Codex/2026-11-30/project-handover-antigravity-codex-this-is/work/w5b5/performance');w.mkdir(parents=True,exist_ok=True)
env=os.environ.copy();env['PATH']='/home/kostia/.nvm/versions/node/v22.23.5/bin:/usr/bin:/bin';records=[]
for name,sha in [('A','a07777d79de0237aa612c121e30f8ec1362fe118'),('B','eafee081e94b2b2af34f129be1d631aef0157352'),('C','e0cb1ec8af2dc3e05f5305366b05d539ab33d187'),('D',subprocess.check_output(['git','rev-parse','HEAD'],cwd=r,text=True).strip())]:
 p=r if name=='D' else Path('/home/kostia/projects/rozklad-w5b5-perf-'+name)
 dest=w/name;dest.mkdir(exist_ok=True)
 if name!='D':
  if not p.exists():subprocess.run(['git','worktree','add','--detach',str(p),sha],cwd=r,check=True,stdout=subprocess.DEVNULL)
  assert subprocess.check_output(['git','rev-parse','HEAD'],cwd=p,text=True).strip()==sha
  with (dest/'ci.log').open('w') as f:ci=subprocess.run(['npm','ci'],cwd=p,env=env,stdout=f,stderr=subprocess.STDOUT)
  assert ci.returncode==0,(name,'ci')
 timings=[]
 for trial in range(3):
  start=time.perf_counter()
  with (dest/f'build-{trial}.log').open('w') as f:result=subprocess.run(['npm','run','build'],cwd=p,env=env,stdout=f,stderr=subprocess.STDOUT)
  timings.append({'trial':trial,'seconds':time.perf_counter()-start,'exitCode':result.returncode});assert result.returncode==0,(name,'build',trial)
 shutil.copytree(p/'dist',dest/'dist',dirs_exist_ok=True);shutil.copy2(p/'vercel.json',dest/'source-vercel.json')
 records.append({'variant':name,'sha':sha,'worktree':str(p),'builds':timings,'node':'22.23.5','artifact':str(dest/'dist')})
 (w/'preparation.json').write_text(json.dumps(records,indent=2));print('PREPARED',name,timings,flush=True)
