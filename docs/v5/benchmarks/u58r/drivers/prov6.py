import json,hashlib,gzip
from pathlib import Path
o=Path('outputs/u58r')
ref=json.loads(Path('outputs/w5b5r/manifest.json').read_text())
def hashes(p):return {f.relative_to(p).as_posix():hashlib.sha256(f.read_bytes()).hexdigest() for f in p.rglob('*') if f.is_file()}
m={}
for n in 'ABNRG':
 h=hashes(o/n)
 if n in 'AB':assert h==ref[n]['files']
 else:
  meta=json.loads((o/n/'precache-manifest.json').read_text())
  for k,v in meta['hashes'].items():assert h[k.lstrip('/') or 'index.html']==v
  base={'R':'B','G':'A','N':'D'}[n]
  strip=lambda a:{k:v for k,v in a.items() if k not in ['sw.js','precache-manifest.json']}
  assert strip(h)==strip(ref[base]['files']),n
  assert all('/'+k in meta['assets'] for k in h if k.startswith('assets/') and k.endswith(('.js','.css')))
 m[n]=h
r=(o/'N/assets/index-DZ6O23qO.js').read_bytes()
print(len(r),len(gzip.compress(r,compresslevel=9,mtime=0)))
(o/'provenance.json').write_text(json.dumps(m,indent=2))

