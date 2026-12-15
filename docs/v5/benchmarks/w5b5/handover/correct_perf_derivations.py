import json,shutil,gzip
from pathlib import Path
p=Path('outputs/w5b5/performance_raw.json');shutil.copy2(p,p.with_name('performance_raw_initial.json'));x=json.loads(p.read_text())
for sample in x['samples']:
 for phase in ['cold','warm','offline']:
  row=sample[phase];row['originalDelta']={k:row[k] for k in ['scriptSeconds','taskSeconds']};row['scriptSeconds']=row['rawCDPAfter'].get('ScriptDuration',0);row['taskSeconds']=row['rawCDPAfter'].get('TaskDuration',0)
for variant,stats in x['artifacts'].items():
 f=next((Path('work/w5b5/performance')/variant/'dist/assets').glob('index-*.js'));stats['entryUtf16Units']=len(f.read_text(encoding='utf-8').encode('utf-16-le'))//2
x['measurementCorrections']=['CDP per-document counters reset on navigation; use after values instead of subtracting previous-document values. Original deltas and raw counters retained.','Entry raw is UTF8 bytes. Vite5 logged UTF16 code units (A527645/B401634), whereas emitted A555669/B413033 bytes.','Gzip figures use Python gzip level9 consistently for all four artifacts; do not equate with historical Node/Vite gzip log values.']
x['gzipLevel']=9;p.write_text(json.dumps(x,indent=2))
f=Path('work/w5b5/performance_matrix.py');s=f.read_text(encoding='utf-8');s=s.replace("after.get('ScriptDuration',0)-before.get('ScriptDuration',0)","after.get('ScriptDuration',0)").replace("after.get('TaskDuration',0)-before.get('TaskDuration',0)","after.get('TaskDuration',0)");f.write_text(s,encoding='utf-8')
print('Corrected derived metrics from existing raw CDP evidence; no browser rerun')
