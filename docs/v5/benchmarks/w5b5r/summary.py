import statistics as st,json,math
from pathlib import Path
p=Path(__file__).resolve().parent
def read(n):return json.loads((p/n).read_text())
def stats(v):
 q=st.quantiles(v,n=4,method='inclusive')
 return [round(x,3) for x in [q[1],q[2]-q[0],min(v),max(v)]]
def metrics(s):
 return dict(usable=s['usableMs'],FCP=s['fcpMs'],longCount=len(s['longTasks']),longMs=sum(a['duration'] for a in s['longTasks']),scriptMs=s['scriptSeconds']*1000,heapMiB=s['heapBytes']/1048576,GET=s['http']['requests'],body=s['http']['bodyBytes'],responseEnd=s['navigation'][2],interactive=s['navigation'][3],load=s['navigation'][4],mutations=s['domMutationRecords'])
j=read('matched.json');k=read('warm.json')
assert j['browser']==k['browser'] and j['artifacts']==k['artifacts']
out={'format':'median IQR min max (inclusive)','artifacts':j['artifacts']}
for scenario in ('cold','offline','warm5','warm7','warm'):
 key=scenario[:4] if scenario.startswith('warm') else scenario
 batch=(j['samples'] if scenario!='warm7' else [])+(k['samples'] if scenario in ['warm7','warm'] else [])
 m={n:[metrics(x[key]) for x in batch if x['variant']==n] for n in 'ABCD'}
 assert all(not x['pageErrors'] and (key=='cold' or x[key]['navigation'][-1]) for x in batch)
 o=out[scenario]={}
 for n,v in m.items():
  o[n]={a:stats([u[a] for u in v]) for a in v[0]}
  print(scenario,n,o[n]['usable'],*[o[n][a][0] for a in ['FCP','scriptMs','interactive','GET','body','heapMiB','longCount']])
 for n in 'ABC':
  d=[a['usable']-b['usable'] for a,b in zip(m['D'],m[n])]
  w=sum(x>0 for x in d);l=len(d)
  o['D-'+n]=dict(delta=stats(d),positive=w,signP=min(1,2*sum(math.comb(l,i) for i in range(min(w,l-w)+1))/2**l))
  print(n,o['D-'+n])
(p/'summary.json').write_text(json.dumps(out,indent=2))
