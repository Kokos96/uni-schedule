from pathlib import Path
import re,os,json,collections
u=Path(__file__).parent
out=u.parents[1]
d=Path(os.environ['U59'])
def load(p):return json.loads(p.read_text())
a=load(d/'public.json')
b=load(d/'api.json')
i=load(u/'inventory.json')
ui=load(u/'browser.json')
assert len(ui)==6
for x in ui:
 from urllib.parse import parse_qs
 g=x['group']
 q=parse_qs(x['requests'][0])
 assert len(x['requests'])==1 and q['group']==[g] and q['facultyId']==[next(z['facultyId'] for z in b['groups'] if z['group']==g)]
 for k in ['online','offline']:
  y=x[k]
  assert y['day'] and y['week'] and y['session']==('absent' if g=='ІНА-35с' else True)
names=dict(re.findall(r"""{ id: '(\d+)', name: ['"](.+)['"] }""",Path('src/integrations/universities/lnu/lnuAdapter.ts').read_text()))
assert len(names)==23
groups=b['groups']
files=i['files']
assert len(files)==121 and all(x['verified'] for x in files)
r=dict(asOf='2026-12-14',basis='v433 local archive, a54e39a handler. Not live. Fields inherit shared defaults.',shared=dict(courses=list(range(1,7)),timetable='https://dekanat.lnu.edu.ua/cgi-bin/timetable.cgi',ordinary='lnuAdapter + lnuParser, HTML and group JSON',calendar=[x for x in files if x['faculty']=='LNU'],ingestion='external extract_university_wide_v433.py → reviewed import → SQLite snapshot',lastSuccessfulSync='UNKNOWN',liveAvailability='UNKNOWN',unlistedSpecialties='UNKNOWN',sourceEvidence='benchmarks/u59/inventory.json',uiEvidence='benchmarks/u59/browser.json',apiEvidence='benchmarks/u59/replay.mjs + probes.json. API keyed by catalog faculty else event owner else unassigned. No real accounts.',groupFields=['group','catalogFaculty','eventFaculty','course','apiExams','apiCredits','upcomingDec1','statements','returnedRows']),units=[])
def pack(g):return [g.get(k) for k in 'group catalog owner course exams credits upcoming calls rows'.split()]
r['unassigned']=list(map(pack,[g for g in groups if not g['facultyId']]))
md=['# U59 • ЛНУ • локальний зріз 14.12.2026','','19 факультетів у реєстрі джерел, ще 4 підрозділи адаптера. Усі інвентаризовано. І та З означають кількість імпортованих іспитів та заліків за власником події. API рахує групи за факультетом запиту. Числа не доводять повноти або поточної публікації.','', '|ID|Підрозділ / джерело|Файли|І / З|Групи БД|API груп|UI та офлайн / не перевірено в UI|Статус|','|---|---|---|---|---|---|---|---|']
for f,n in sorted(names.items()):
 s=next((s for s in a['sources'] if s['faculty_id']==f),{})
 fs=[x for x in files if x['faculty']==f]
 es=[e for e in a['events'] if e['faculty_id']==f]
 gs=[g for g in groups if g['facultyId']==f]
 shown=[g['group'] for g in gs if any(z['group']==g['group'] for z in ui)]
 missed=[g['group'] for g in gs if g['group'] not in shown]
 formats=sorted(set(x['format'][1:] for x in fs))
 unsupported=[x['file'] for x in fs if x['format'] in ['.xls','.doc']]
 assert all(any(e['source_hash']==x['sha'] for x in fs) for e in es)
 counts=collections.Counter(e['event_type'] for e in es)
 ex,cr=counts['exam'],counts['credit']
 ng=len(set(e['group_id'] for e in es))
 partial='PARTIALLY_VERIFIED'
 unknown='UNKNOWN'
 nt='NOT_TESTED'
 status='DATA_MAPPING_FAILURE' if f in ('1010','1021') else 'PUBLISHED_BUT_MISSING' if f=='1007' else 'UNSUPPORTED_FORMAT' if unsupported else partial if es else unknown
 url=s.get('source_url') or (fs[0]['url'] if fs else None)
 screen=partial if shown else nt
 def published(t):
  return dict(status=partial if counts[t] or f=='1007' else unknown,matchedDocuments=sorted(set(e['source_url'] for e in es if e['event_type']==t)),additionalSkippedExamples=([('3-kurs.doc' if t=='exam' else 'Hrafik_zal_anhl-nimfrants-ispan.-zyma_2026-1.doc')] if f=='1007' else []))
 row=dict(id=f,name=n,status=status,source=url,archiveAvailability=partial if fs else unknown,formats=formats,files=[x['file'] for x in fs],publishedExams=published('exam'),publishedCredits=published('credit'),parser='FEKT' if f=='1005' else 'geology' if f=='1003' else 'generic candidate' if fs else unknown,unsupported=unsupported,parserSupport=partial if es else unknown,importSupport=partial if es else unknown,sourceLabel=s.get('coverage_status'),lastChecked=s.get('last_checked_at'),specialties=[x for x in b['programs'] if x['facultyId']==f],coursesSeen=sorted(set(g['course'] for g in gs if g['course'])),database=dict(groups=ng,exams=ex,credits=cr,status=partial if es else unknown),api=partial if gs else nt,apiTested=list(map(pack,gs)),apiUntestedKnown=[],schedule=screen,session=screen,offline=screen,uiTested=shown,uiUntested=missed,limitations=s.get('note') or 'No faculty source record. Live scope unknown.',reviewCount=sum(t['facultyId']==f for t in i['review']))
 r['units'].append(row)
 label=f'[{n}]({url})' if url else n
 md.append(f"|{f}|{label}|{len(fs)} {', '.join(formats)}|{ex} / {cr}|{ng}|{len(gs)}|{', '.join(shown) or '—'} / {len(missed)}|{status}|")
units=r['units'][:19]
r['denominators']=dict(faculties=len(units),otherUnits=4,archive=sum(bool(x['files']) for x in units),apiFaculties=sum(bool(x['apiTested']) for x in units),uiFaculties=sum(bool(x['uiTested']) for x in units),apiGroups=len(groups),withEvents=sum(bool(x['personal']) for x in groups),withoutAttribution=len(r['unassigned']),uiGroups=len(set(x['group'] for x in ui)))
print(r['denominators'])
md+=['','Для 19 факультетів є файли та групові рядки у 15, запити з конкретними групами у 16, браузерні приклади у 2. Окремо перевірено конфлікт коледжу 1021 з 1010. Для 1008, 1009, 1014 і 1018 статус публікації невідомий. Нуль рядків не доводить відсутності розкладу. UNSUPPORTED_FORMAT стосується окремого файлу. Для 1007 бракує частини даних, зокрема іспитів.','', 'Усі 1 752 ключі історичного каталогу перевірені в локальному handler. 277 мають факультет у каталозі, для решти використовували власника події за наявності. 773 запити прив’язані до 19 факультетів, один до коледжу, 978 без факультету. 567 груп мають події. UI перевірено для 4 груп, 1 748 поза браузерною вибіркою. Фактичний повний перелік чинних груп невідомий.','', 'У [JSON](academic-coverage-matrix.json) shared містить спільні джерела та порядок полів для apiTested і unassigned. Курс 1–6 є вибором адаптера. Спеціальності й префікси наведені лише за локальним каталогом. Порожній список означає брак доказів. Джерела подій наведено окремо за типами, повний список файлів і SHA у [інвентарі](benchmarks/u59/inventory.json). lastChecked є історичною міткою джерела. sourceLabel та limitations відтворюють старі метадані без повторної сертифікації.','']
(out/'ACADEMIC_COVERAGE_MATRIX.md').write_text('\n'.join(md))
(out/'academic-coverage-matrix.json').write_text(json.dumps(r,ensure_ascii=False,indent=1)+'\n')
