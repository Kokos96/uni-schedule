from summary import *
def phases(s):
 js=[r for r in s['resources'] if r[0].endswith('.js') and '/assets/' in r[0]]
 entry=[r for r in js if '/releases-' not in r[0]]
 return [s['navigation'][2],len(entry),max(r[2] for r in entry),len(js)-len(set(r[0] for r in js)),s['longTasks'][0]['start'] if s['longTasks'] else None,sum(r['duration'] for r in s['longTasks']),s['usableMs']-s['fcpMs']]
out={}
for n in 'ABCD':
 a=[phases(x['warm']) for x in j['samples']+k['samples'] if x['variant']==n]
 out[n]=dict(zip(['responseEnd','nonReleaseJSCount','lastNonReleaseJS','duplicateJS','firstLongTask','longMs','usableMinusFcp'],[stats([y for y in x if y!=None]) for x in zip(*a)]))
 print(n,[x[0] for x in out[n].values()])
for n in 'BCD':
 vals=[]
 for i in range(3):
  rows=read(f'trace-{n}{i}.json')
  f=next(x for x in rows if x[1]=='firstContentfulPaint')
  main=[r for r in rows if r[0]==f[0]]
  def longest(s):return max([r[3] for r in main if r[1]=='FunctionCall' and s in r[4]]+[0])/1000
  vals.append([longest('react-vendor'),longest('motion-vendor'),max(r[3] for r in main if r[1]=='RunTask')/1000])
 out['trace'+n]=vals
 print(n,vals)
(p/'phases.json').write_text(json.dumps(out,indent=2))
