from pathlib import Path
import sqlite3,json,collections,hashlib,re,os
u=Path(__file__).parent
a=Path('/home/kostia/backups/v433_academic_data')
def load(f):return json.loads((a/(f+'.json')).read_text())
def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def save(p,x):p.write_text(json.dumps(x,indent=2,ensure_ascii=False)+'\n')
c=sqlite3.connect('file:'+str(a/'dry_run_v433.sqlite')+'?mode=ro&immutable=1',uri=True)
c.row_factory=sqlite3.Row
def query(sql):return [dict(r) for r in c.execute(sql)]
groups=query("select id,faculty_id,group_name,course,last_synced_at from university_groups where university_id='lnu' and id!='lnu:__directory__' order by id")
events=query('select id,university_id,scope_type,faculty_id,group_id,applicable_groups_json,academic_year,semester_id,event_type,subject,event_date,end_date,start_time,end_time,source_url,source_hash,last_verified_at,confirmation_status,updated_at from academic_events order by id')
sources=query('select * from academic_sources order by faculty_id')
assert {e['id'] for e in events}=={e['id'] for e in load('academic_events_v433')}
save(Path(os.environ['U59'])/'public.json',dict(groups=groups,events=events,sources=sources))
files=[]
for meta in load('faculties_downloaded_meta')+load('downloaded_pdfs_meta'):
 f=meta.get('facultyId','LNU' if 'nakaz' in meta['file'] else '1005')
 p=Path(meta['path']) if 'path' in meta else a/'pdfs'/meta['file']
 files.append(dict(faculty=f,file=p.name,url=meta['url'],format=p.suffix.lower(),verified=p.is_file() and digest(p)==meta.get('sha256'),sha=meta.get('sha256')))
review=load('needs_review_v433')
doc=a/'faculties/1007/3-kurs.doc'
raw=doc.read_bytes()[2560:].decode('utf-16le','ignore')
assert 'зимову сесію 2026/2027' in raw and 'денного навчання' in raw
head,row=raw.split('\x07\x07',1)
assert head.split('\x07')[1]=='Іна-31' and head.split('\x07')[5]=='Іна-35'
assert row.startswith('19.12') and row.split('\x07')[1].startswith('Історія мови')
assert any(r['source']==doc.name and r['reason']=='legacy_binary_doc' for r in review)
assert not any(e['source_hash']==digest(doc) for e in events)
report=dict(files=files,review=[{k:z.get(k) for k in ['facultyId','source','reason']} for z in review],extractorSha=digest(a/'extract_university_wide_v433.py'),examProbe=dict(file=doc.name,sha=digest(doc),offset=2560,header=['Іна-31','Іна-35'],date='19.12',firstCellSubject='Історія мови',stage='legacy_binary_doc'),duplicates=query('select count(*) clusters from (select 1 from academic_events group by faculty_id,group_id,event_type,subject,event_date,start_time having count(*)>1)'),sourceCounts=collections.Counter(e['confirmation_status'] for e in events),year=collections.Counter((e['academic_year']+' '+str(e['semester_id'])) for e in events))
save(u/'inventory.json',report)
print(len(groups),len(events),len(files),sum(f['verified'] for f in files),report['duplicates'],report['sourceCounts'],report['year'])

