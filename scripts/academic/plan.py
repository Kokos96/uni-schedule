"""Plan only. No credentials, external services or database writes."""
import json
import os
import resource
import subprocess
import time
from collections import Counter, defaultdict
from pathlib import Path
from convert import INVENTORY, convert, digest, ROOT
from parse import parse

ARCHIVE = Path('/home/kostia/backups/v433_academic_data')
OUT = Path(os.environ['U59'])
STAMP = '2026-12-15T00:00:00.000Z'  # deterministic local review stamp, not publication


def identify(data):
    if data.startswith(bytes.fromhex('d0cf11e0a1b11ae1')):
        return 'Word97' if 'WordDocument'.encode('utf-16le') in data else 'OLE'
    if data.startswith(b'PK'):
        return 'DOCX' if b'word/document.xml' in data else 'XLSX' if b'xl/workbook.xml' in data else 'ZIP'
    return 'PDF' if data.startswith(b'%PDF') else 'unknown'


def event_key(e):
    return e['group_id'], e['event_type'], e['event_date'], e['subject'].casefold()


def build(snapshot):
    files = INVENTORY['files']
    stats, delta, provenance = [], [], {}
    seen = {event_key(e):e for e in snapshot['events']}
    owners = defaultdict(set)
    for e in snapshot['events']:
        owners[e['group_id']].add(e['faculty_id'])
    for src in files:
        name, sha, fac = src['file'], src['sha'], src['faculty']
        p = ARCHIVE/'faculties'/fac/name
        if not p.exists():
            p = ARCHIVE/'pdfs'/name
        old = [e for e in snapshot['events'] if e['source_hash']==sha and
               (e['faculty_id']==fac or fac=='LNU' and e['scope_type']=='university')]
        r = dict(source=src['url'], file=name, sha256=sha, faculty=fac, actual='unknown',
                 extracted=None, validated=None, rejected=None, duplicates=None, warnings=[],
                 retained=len(old), planned=0, result='unchanged', status='unavailable')
        stats.append(r)
        try:
            if p.stat().st_size > 32*1024*1024:
                raise ValueError('oversize')
            data = p.read_bytes()
            r['actual'] = identify(data)
            if digest(data)!=sha:
                raise ValueError('checksum')
            if src['format']!='.doc':
                r['status'] = 'historical' if old else 'review'
                r['warnings'] = [i['reason'] for i in INVENTORY['review']
                                 if i['facultyId']==fac and i['source']==name]
                continue
            rows, footer = convert(data,src)
            candidates, issues = parse(rows,src,snapshot['groups'],footer)
            if '14.00' in footer:
                r['warnings'].append('two default slots, no implicit time')
            if name=='2-kurs.doc':
                r['warnings'].append('21 Dec translator cell has a room-specific exception, shared time omitted')
        except (ValueError,OSError,subprocess.SubprocessError) as exc:
            r.update(status='failure',warnings=[type(exc).__name__])
            continue
        if '2026/2026' in rows[0][1][0]:
            r['warnings'].append('header typo, only explicit full dates within term accepted')
        r.update(extracted=len(candidates),validated=0,rejected=len(issues),duplicates=0,review=issues)
        for x in candidates:
            group = x['group']
            e = dict(university_id='lnu',scope_type='group',faculty_id=fac,group_id=group,
                     applicable_groups_json=json.dumps([x['name']],ensure_ascii=False),
                     academic_year='2026-2027',semester_id='2026-autumn',event_type=x['kind'],
                     subject=x['subject'],event_date=x['date'],start_time=x['start'],
                     description=x['detail'],source_url=src['url'],source_hash=sha,
                     last_verified_at=STAMP,updated_at=STAMP,confirmation_status='confirmed')
            k = event_key(e)
            e['id']='acad_'+digest(json.dumps(k,ensure_ascii=False).encode())[:32]
            if owners[group]-{fac} or (k in seen and (seen[k]['start_time']!=x['start'] or
                                                     seen[k]['source_hash']!=sha)):
                r['rejected']+=1
                issues.append([x['row'],x['cell'],'conflict'])
                continue
            if k in seen:
                r['duplicates']+=1
                continue
            provenance[e['id']]=[name,x['row'],x['cell'],sha]
            seen[k]=e
            owners[group].add(fac)
            delta.append(e)
            r['validated']+=1
            r['planned']+=1
        r.update(status='partial' if issues and candidates else 'review' if not candidates else 'parsed',
                 result='dry-run' if r['planned'] else 'unchanged')
    return dict(documents=stats,delta=delta,provenance=provenance)


if __name__=='__main__':
    start=time.monotonic()
    plan=build(json.loads((OUT/'public.json').read_text()))
    print(Counter(d['status'] for d in plan['documents']))
    print(Counter((e['faculty_id'],e['event_type']) for e in plan['delta']))
    for d in plan['documents']:
        if d['status']=='failure':print(d['file'],d['warnings'])
    plan['metrics']=dict(seconds=time.monotonic()-start,
                         parentKiB=resource.getrusage(resource.RUSAGE_SELF).ru_maxrss,
                         peakChildKiB=resource.getrusage(resource.RUSAGE_CHILDREN).ru_maxrss)
    (OUT/'dry.json').write_text(json.dumps(plan,ensure_ascii=False))
    print(plan['metrics'])
