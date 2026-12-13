from pathlib import Path
import shutil,json,hashlib,subprocess
r=Path(r'\\wsl.localhost\Ubuntu\home\kostia\projects\rozklad')
base=Path('work/w5b5/performance');o=Path('outputs/w5b5r');o.mkdir(exist_ok=True)
def hashes(p):return {f.relative_to(p).as_posix():hashlib.sha256(f.read_bytes()).hexdigest() for f in p.rglob('*') if f.is_file()}
m={}
for t in json.loads((base/'preparation.json').read_text())[:3]:
 n=t['variant'];p=r.with_name('rozklad-w5b5-perf-'+n)
 assert subprocess.check_output(['wsl','-d','Ubuntu','-u','kostia','--','git','-C',t['worktree'],'rev-parse','HEAD'],text=True).strip()==t['sha']
 h=hashes(p/'dist');assert h and (p/'vercel.json').read_bytes()==(base/n/'source-vercel.json').read_bytes()
 print(n,set(h.items())-set(hashes(base/n/'dist').items()))
 shutil.copytree(p/'dist',o/n,dirs_exist_ok=True);assert hashes(o/n)==h
 m[n]=dict(sha=t['sha'],files=h)
t=json.loads(Path('outputs/w5b5/final-96-browser/artifact_provenance.json').read_text())
h=hashes(Path('work/w5b5/final-96-dist'));assert h==t['filesSha256'] and (r/'vercel.json').read_bytes()==(base/'D/source-vercel.json').read_bytes()
m['D']=dict(sha=t['implementation'],files=h)
(o/'manifest.json').write_text(json.dumps(m,indent=2))
