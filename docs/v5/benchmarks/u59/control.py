from pathlib import Path
import hashlib,os,json,re,subprocess
u=Path(__file__).parent
a=Path('/home/kostia/backups/v433_academic_data')
events=json.loads((Path(os.environ['U59'])/'public.json').read_text())['events']
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
p=next((a/'faculties/1007').glob('Hrafik_zal*.doc'))
text=p.read_bytes().decode('utf-16le','ignore')
assert 'Іна-35,36)' in text and 'заліків зимової сесії' in text
assert not any(e['source_hash']==sha(p) for e in events)
doc=a/'pdfs/Ispyty-3-kurs.pdf'
t=subprocess.check_output(['pdftotext','-layout',str(doc),'-']).decode()
header=next(l for l in t.splitlines() if 'ФЕП-33с' in l)
row=next(l for l in t.splitlines() if '19.12.26' in l and 'Цифрова обробка інформації' in l)
assert abs(row.index('Цифрова')+12-header.index('ФЕП-33с')-3)<9
assert any(e['source_hash']==sha(doc) and e['group_id']=='lnu:ФЕП-33с' and e['event_date']=='2026-12-19' and e['subject']=='Цифрова обробка інформації' and e['event_type']=='exam' for e in events)
print(p.name,sha(p),'Іна-35,36) unmatched')
print(doc.name,sha(doc),'ФЕП-33с 19.12.26 matched')
raw=json.loads((Path(os.environ['U59'])/'public.json').read_text())
owners={}
for e in events:
 if e['scope_type']=='group':owners.setdefault(e['group_id'],set()).add(e['faculty_id'])
assert len(owners)==567 and all(len(v)==1 and None not in v for v in owners.values())
conflicts=[g['id'] for g in raw['groups'] if g['faculty_id'] and g['id'] in owners and g['faculty_id'] not in owners[g['id']]]
print('distinct event owners per group = 1 across',len(owners),'catalog conflicts',conflicts)
print('missing catalog faculty with events',sum(not g['faculty_id'] and g['id'] in owners for g in raw['groups']))
