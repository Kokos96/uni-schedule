"""2026 autumn LNU overlay. Uncertain assignments stay in the review ledger."""
import datetime as dt
import re
import unicodedata
from collections import defaultdict

SUBJECTS = (
    'Вступ до літературознавства|Вступ до мовознавства|Старогрецька мова і автори|'
    'Перша іноземна мова|Латинська мова і автори|Вступ до спеціальності|'
    'Історія української культури|Друга іноземна мова|Історія мови|Стилістика|'
    'Філософія|Стилістика німецької мови|Теоретична граматика|Англійська мова|'
    'Друга іноз.мова|Методика навчання іноземної мови|Теорія перекладу|Педагогіка|'
    'Теоретична граматика німецької мови|Практика перекладу з 1-ої іноземної мови|'
    'Практика перекладу з 2-ої іноземної мови|Теорія та історія усного перекладу|'
    'Літературні студії|Переклад і цифрові технології|Методології та методи перекладознавчих досліджень|'
    'Актуальні проблеми філології|Педагогіка і психологія вищої школи|Практика публічного мовлення'
).split('|')


def clean(s):
    return ' '.join(unicodedata.normalize('NFC', s).split())


def key(s):
    return re.sub(r'\s+', '', clean(s)).upper().translate(str.maketrans('IAHMPKC–—', 'ІАНМРКС--'))


def expand(s):
    m = re.fullmatch(r'([А-ЯІЇЄ]+)-(\d\d)((?:,\d\d)*|-\d\d)С?', key(s))
    if not m:
        return []
    prefix, first, tail = m.groups()
    numbers = range(int(first), int(tail[1:])+1) if tail.startswith('-') else [int(n) for n in (first+tail).split(',')]
    return [f'{prefix}-{n}С' for n in numbers if str(n)[0] == first[0]]


def classify(label):
    s = clean(label).lower()
    if 'консультац' in s:
        return 'consultation', None
    if 'залік' in s:
        return 'credit', 'Диференційований залік' if 'диференц' in s else None
    if 'іспит' in s:
        return 'exam', None
    raise ValueError('unclassified document')


def resolve_day(value):
    m = re.fullmatch(r'(\d\d)\.(\d\d)(?:\.(\d{4}))?', value)
    if not m:
        raise ValueError('invalid date')
    day, month, year = m.groups()
    date = dt.date(int(year or (2027 if month == '01' else 2026)), int(month), int(day))
    if not dt.date(2026,11,1) <= date <= dt.date(2027,1,31):
        raise ValueError('out of season')
    return str(date)


def parse(rows, source, groups, footer):
    default = '09:00' if clean(footer) == 'Початок іспитів о 9.00 год.' else None
    faculty = source['faculty']
    head, titles, _ = rows[0]
    kind, detail = classify(titles[0])
    directory = defaultdict(list)
    for g in groups:
        directory[key(g['group_name'])].append(g)
    issues, events = [], []

    def reject(i, j, reason):
        issues.append([i, j, reason])

    def emit(i, j, labels, date, subject, start=None, course=None):
        if not labels:
            reject(i, j, 'missing explicit group')
            return
        for label in labels:
            matches = directory[label]
            if len(matches) != 1 or matches[0]['faculty_id'] not in (faculty, None):
                reject(i, j, 'unknown or conflicting group')
                continue
            g = matches[0]
            if g['course'] != (course or int(label.split('-')[1][0])):
                reject(i, j, 'course mismatch')
                continue
            events.append(dict(faculty=faculty, group=g['id'], name=g['group_name'], date=date,
                               subject=subject, kind=kind, start=start, detail=detail, row=i, cell=j))

    if kind == 'credit':
        previous = None
        course = None
        for i, (_, cells, flags) in enumerate(rows[1:], 1):
            _, title, level, _, dates = map(str.strip, cells)
            numeral = clean(level).replace('І','I').split(' ')[0]
            if numeral in ('I','II','III','IV'):
                course = ('','I','II','III','IV').index(numeral)
            subject = clean(title) or (previous if flags[1] & 32 else None)
            previous = subject if flags[1] & 32 else None
            for line in filter(None, map(str.strip, dates.splitlines())):
                m = re.fullmatch(r'(\d\d\.\d\d\.\d{4})\s*\(([^()]+)\)', line)
                if not m or not subject or not course or re.search(r'[/;]|ДВВС',subject):
                    reject(i,4,'course only, electives or ambiguous cell')
                    continue
                emit(i,4,expand(m[2]),resolve_day(m[1]),subject,course=course)
            if not dates:
                reject(i,4,'no date')
    else:
        for i,(edges,cells,_) in enumerate(rows[1:],1):
            date = resolve_day(cells[0].strip()[:5])
            for j, raw in enumerate(cells[1:],1):
                text = clean(raw)
                if not text:
                    continue
                left,right = [[k for k,h in enumerate(head) if abs(h-v)<=32] for v in edges[j:j+2]]
                if len(left)!=1 or len(right)!=1 or left[0]>=right[0]:
                    reject(i,j,'irregular column boundary')
                    continue
                labels = [expand(t) for t in titles[left[0]:right[0]]]
                if not all(labels):
                    reject(i,j,'unresolved header')
                    continue
                time = re.search(r'(?:^|поч\.\s*о\s*)([01]?\d|2[0-3])[.:]([0-5]\d)\b',text)
                start = f'{int(time[1]):02}:{time[2]}' if time else default
                text = re.sub(r'^\d\d\.\d\d ', '', text)
                subject = next((s for s in sorted(SUBJECTS,key=len,reverse=True)
                                if text == s or text.startswith(s+' ')), None)
                if not subject:
                    reject(i,j,'unreviewed subject')
                    continue
                lang = re.match(r' \((англ|нім|фр|ісп|н)[. м]*\)',text[len(subject):])
                if lang:
                    subject += lang[0]
                # A time after the staff/room list cannot be assigned to the entire merged cell.
                if time and time.start() > len(subject)+3:
                    start = None
                emit(i,j,sum(labels,[]),date,subject,start)
    dates = defaultdict(set)
    for event in events:
        dates[event['group'],event['subject']].add(event['date'])
    validated = []
    for event in events:
        if len(dates[event['group'],event['subject']]) > 1:
            reject(event['row'],event['cell'],'conflicting dates, subgroup unknown')
        else:
            validated.append(event)
    return validated, issues
