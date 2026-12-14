from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from functools import partial
import json
import threading
import time
from urllib.parse import quote
from playwright.sync_api import sync_playwright

U59 = Path(r'\\wsl.localhost\Ubuntu\home\kostia\.cache\uni-u59-e6186eb')
REPO = Path(r'\\wsl.localhost\Ubuntu\home\kostia\projects\rozklad')
OUT_DIR = REPO / 'docs' / 'v5' / 'benchmarks' / 'u59' / 'remediation'
OUT_DIR.mkdir(parents=True, exist_ok=True)

fixtures = json.loads((U59 / 'afterFixtures.json').read_text(encoding='utf8'))
release_wsl = (U59 / 'release').read_text(encoding='utf8').strip()
dist_dir = Path(r'\\wsl.localhost\Ubuntu' + release_wsl.replace('/', '\\') + r'\dist')
assert dist_dir.exists(), f'Release dist directory not found: {dist_dir}'

class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

server = ThreadingHTTPServer(('127.0.0.1', 4389), partial(QuietHandler, directory=str(dist_dir)))
threading.Thread(target=server.serve_forever, daemon=True).start()
URL = 'http://127.0.0.1:4389/'

def make_settings(group_name: str, faculty_id: str, course: int = 3):
    return {
        'scheduleSourceMode': 'live',
        'subgroup': 1,
        'department': 'sp',
        'theme': 'dark',
        'universityProfile': {
            'universityId': 'lnu',
            'facultyId': faculty_id,
            'groupId': group_name,
            'groupName': group_name,
            'subgroup': 1,
            'course': course,
        },
    }

def v2_key(profile_key: str) -> str:
    return 'uni_schedule_academic_v2:' + quote(profile_key, safe='')

def freeze_date_script(iso_date: str) -> str:
    return (
        "const RD=Date;globalThis.Date=class extends RD{"
        f"constructor(...a){{super(...(a.length?a:['{iso_date}T10:35:00+02:00']))}}"
        f"static now(){{return new RD('{iso_date}T10:35:00+02:00').getTime()}}"
        "};"
    )

def run_all():
    results = {'releaseDist': release_wsl, 'scenarios': [], 'passed': 0, 'failed': 0}

    with sync_playwright() as pw:
        browser = pw.chromium.launch(
            args=['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1', '--no-proxy-server']
        )

        # 1. Core group/date online + offline Day/Week/Session + v2 cache scenarios
        core_cases = [
            ('ІНА-35с', '1007', 3, '2026-12-15', 'valid'),
            ('ІНА-35с', '1007', 3, '2026-12-19', 'valid'),
            ('ІНА-35с', '1007', 3, '2027-01-08', 'valid'),
            ('ФЕП-33с', '1005', 3, '2026-12-15', 'valid'),
            ('ФЕП-33с', '1005', 3, '2026-12-19', 'valid'),
            ('ФЕП-33с', '1005', 3, '2027-01-08', 'valid'),
            ('ІНАМ-21с', '1007', 2, '2026-11-12', 'valid'),
            ('МВП-33с', '1021', 3, '2026-12-19', 'invalid'),
        ]

        for name, fac, course, date, kind in core_cases:
            data = fixtures[name]
            profile_key = f'lnu|{fac}|{name}'
            seed = {
                'uni_schedule_settings_v2': make_settings(name, fac, course),
                'uni_schedule_last_installed_version_v1': '4.4.2',
                'uni_schedule_seen_releases_v1': ['rel_4_4_2'],
            }
            ctx = browser.new_context(
                viewport={'width': 390, 'height': 844},
                timezone_id='Europe/Kyiv',
                reduced_motion='reduce',
                storage_state={
                    'cookies': [],
                    'origins': [{
                        'origin': URL[:-1],
                        'localStorage': [{'name': k, 'value': json.dumps(v)} for k, v in seed.items()],
                    }],
                },
            )
            ctx.add_init_script(freeze_date_script(date))
            row = {'scenario': f'{name}@{date}', 'kind': kind, 'facultyId': fac, 'requests': [], 'pageErrors': []}
            offline_flag = [False]

            def make_route_handler(_data, _off, _row):
                def _handler(route):
                    req = route.request
                    if '/api/academic/calendar?' in req.url:
                        _row['requests'].append(req.url.split('?', 1)[1])
                        if _off[0]:
                            route.abort()
                        else:
                            route.fulfill(json=_data, headers={'Access-Control-Allow-Origin': '*'})
                    elif req.url.startswith(URL) and '/api/' not in req.url:
                        route.continue_()
                    elif '/api/' in req.url:
                        route.fulfill(status=503, json={}, headers={'Access-Control-Allow-Origin': '*'})
                    else:
                        route.abort()
                return _handler

            ctx.route('**/*', make_route_handler(data, offline_flag, row))
            page = ctx.new_page()
            page.set_default_timeout(7000)
            page.on('pageerror', lambda err, _r=row: _r['pageErrors'].append(str(err)))

            try:
                page.goto(URL)
                page.wait_for_function('() => !!navigator.serviceWorker.controller')
                for off in [False, True]:
                    offline_flag[0] = off
                    if off:
                        ctx.set_offline(True)
                        page.reload()
                    page.wait_for_function("() => !!document.querySelector('#main-content') && !document.querySelector('[inert]')")
                    page.wait_for_timeout(650)

                    cache = page.evaluate(
                        'key => { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : null; }',
                        v2_key(profile_key),
                    )
                    if kind == 'invalid':
                        # Invalid scope must NOT be cached in v2 and must show 0 events
                        assert cache is None, f'Invalid scope {name} must not write v2 cache, got {cache}'
                        expected = []
                        cache_count = 0
                    else:
                        assert cache and cache['profileKey'] == profile_key, f'Missing/mismatched v2 cache for {profile_key}'
                        assert len(cache['events']) == len(data['events']), 'Cached event count mismatch'
                        expected = [e['subject'] for e in data['events'] if e['eventType'] in ('exam', 'credit') and e['date'] == date]
                        cache_count = len(cache['events'])

                    obs = {'expectedItems': len(expected), 'cacheCount': cache_count}

                    def matches_testid(tid):
                        el = page.get_by_test_id(tid)
                        if expected:
                            return el.count() > 0 and all(x in el.inner_text() for x in expected)
                        return el.count() == 0

                    obs['day'] = matches_testid('academic-day-events')
                    entry = page.get_by_test_id('adaptive-session-row')
                    if entry.count():
                        entry.click()
                        page.wait_for_timeout(250)
                        obs['session'] = matches_testid('academic-session-sheet')
                        page.keyboard.press('Escape')
                        page.wait_for_timeout(250)
                    else:
                        obs['session'] = 'absent' if not expected else False

                    page.get_by_text('Тиждень', exact=True).first.click()
                    page.wait_for_timeout(650)
                    obs['week'] = matches_testid('week-academic-events')
                    page.get_by_text('День', exact=True).first.click()
                    page.wait_for_timeout(350)

                    assert obs['day'] is True, f'Day view mismatch on {name}@{date} off={off}: {obs}'
                    assert obs['week'] is True, f'Week view mismatch on {name}@{date} off={off}: {obs}'
                    if expected:
                        assert obs['session'] is True, f'Session view mismatch on {name}@{date} off={off}: {obs}'
                    row['offline' if off else 'online'] = obs

                assert len(row['pageErrors']) == 0, f'Page errors: {row["pageErrors"]}'
                row['status'] = 'PASS'
                results['passed'] += 1
            except Exception as exc:
                row['status'] = 'FAIL'
                row['error'] = repr(exc)[:300]
                results['failed'] += 1
            finally:
                ctx.close()
                results['scenarios'].append(row)
                print(row['scenario'], row['status'], row.get('online'), row.get('offline'), row.get('error', ''), flush=True)

        # 2. Cross-faculty poisoned payload rejection (ФЕП-33с with facultyId=1007)
        row_cf = {'scenario': 'cross-faculty-poison-rejection', 'status': 'PENDING', 'pageErrors': []}
        ctx = browser.new_context(
            viewport={'width': 390, 'height': 844},
            timezone_id='Europe/Kyiv',
            reduced_motion='reduce',
            storage_state={
                'cookies': [],
                'origins': [{
                    'origin': URL[:-1],
                    'localStorage': [
                        {'name': 'uni_schedule_settings_v2', 'value': json.dumps(make_settings('ФЕП-33с', '1007', 3))},
                        {'name': 'uni_schedule_last_installed_version_v1', 'value': json.dumps('4.4.2')},
                        {'name': 'uni_schedule_seen_releases_v1', 'value': json.dumps(['rel_4_4_2'])},
                    ],
                }],
            },
        )
        ctx.add_init_script(freeze_date_script('2026-12-19'))
        # Deliberately return FEKT (1005) payload to a 1007 profile request!
        poisoned_payload = fixtures['ФЕП-33с']
        def route_cf(route):
            req = route.request
            if '/api/academic/calendar?' in req.url:
                route.fulfill(json=poisoned_payload, headers={'Access-Control-Allow-Origin': '*'})
            elif req.url.startswith(URL) and '/api/' not in req.url:
                route.continue_()
            elif '/api/' in req.url:
                route.fulfill(status=503, json={}, headers={'Access-Control-Allow-Origin': '*'})
            else:
                route.abort()
        ctx.route('**/*', route_cf)
        page = ctx.new_page()
        page.set_default_timeout(7000)
        page.on('pageerror', lambda err: row_cf['pageErrors'].append(str(err)))
        try:
            page.goto(URL)
            page.wait_for_function("() => !!document.querySelector('#main-content') && !document.querySelector('[inert]')")
            page.wait_for_timeout(650)
            cache = page.evaluate('k => localStorage.getItem(k)', v2_key('lnu|1007|ФЕП-33с'))
            day_el = page.get_by_test_id('academic-day-events')
            assert cache is None, f'Poisoned cross-faculty payload must NOT be cached: {cache}'
            assert day_el.count() == 0, 'Poisoned cross-faculty events must NOT render'
            assert len(row_cf['pageErrors']) == 0
            row_cf['status'] = 'PASS'
            results['passed'] += 1
        except Exception as exc:
            row_cf['status'] = 'FAIL'
            row_cf['error'] = repr(exc)[:300]
            results['failed'] += 1
        finally:
            ctx.close()
            results['scenarios'].append(row_cf)
            print(row_cf['scenario'], row_cf['status'], row_cf.get('error', ''), flush=True)

        # 3. Legacy v1 academic cache quarantine + user data preservation (notes/deadlines untouched)
        row_leg = {'scenario': 'legacy-v1-cache-quarantine-and-user-data', 'status': 'PENDING', 'pageErrors': []}
        v1_poison_key = 'uni_schedule_academic_v1:' + quote('lnu|1007|ІНА-35с', safe='')
        user_notes = [{'id': 'n1', 'lessonId': 'l1', 'date': '2026-12-19', 'content': 'Keep my note', 'updatedAt': '2026-12-15T10:00:00.000Z'}]
        ctx = browser.new_context(
            viewport={'width': 390, 'height': 844},
            timezone_id='Europe/Kyiv',
            reduced_motion='reduce',
            storage_state={
                'cookies': [],
                'origins': [{
                    'origin': URL[:-1],
                    'localStorage': [
                        {'name': 'uni_schedule_settings_v2', 'value': json.dumps(make_settings('ІНА-35с', '1007', 3))},
                        {'name': 'uni_schedule_last_installed_version_v1', 'value': json.dumps('4.4.2')},
                        {'name': 'uni_schedule_seen_releases_v1', 'value': json.dumps(['rel_4_4_2'])},
                        {'name': v1_poison_key, 'value': json.dumps({'profileKey': 'lnu|1007|ІНА-35с', 'events': fixtures['ФЕП-33с']['events'], 'facultySource': None, 'fetchedAt': '2026-12-14T00:00:00Z'})},
                        {'name': 'uni_schedule_notes_v1', 'value': json.dumps(user_notes)},
                    ],
                }],
            },
        )
        ctx.add_init_script(freeze_date_script('2026-12-19'))
        def route_leg(route):
            req = route.request
            if req.url.startswith(URL) and '/api/' not in req.url:
                route.continue_()
            else:
                route.fulfill(status=503, json={}, headers={'Access-Control-Allow-Origin': '*'})
        ctx.route('**/*', route_leg)
        page = ctx.new_page()
        page.set_default_timeout(7000)
        page.on('pageerror', lambda err: row_leg['pageErrors'].append(str(err)))
        try:
            page.goto(URL)
            page.wait_for_function("() => !!document.querySelector('#main-content') && !document.querySelector('[inert]')")
            page.wait_for_timeout(650)
            day_el = page.get_by_test_id('academic-day-events')
            assert day_el.count() == 0, 'Legacy unverified v1 cache must NOT hydrate poisoned FEKT events'
            notes_after = page.evaluate("() => JSON.parse(localStorage.getItem('uni_schedule_notes_v1') || '[]')")
            assert len(notes_after) == 1 and notes_after[0]['content'] == 'Keep my note', 'User notes must remain untouched'
            assert len(row_leg['pageErrors']) == 0
            row_leg['status'] = 'PASS'
            results['passed'] += 1
        except Exception as exc:
            row_leg['status'] = 'FAIL'
            row_leg['error'] = repr(exc)[:300]
            results['failed'] += 1
        finally:
            ctx.close()
            results['scenarios'].append(row_leg)
            print(row_leg['scenario'], row_leg['status'], row_leg.get('error', ''), flush=True)

        # 4. Failed API (503) preserves real app-written valid v2 cached academic events
        row_err = {'scenario': 'api-503-preserves-v2-cache', 'status': 'PENDING', 'pageErrors': []}
        ctx = browser.new_context(
            viewport={'width': 390, 'height': 844},
            timezone_id='Europe/Kyiv',
            reduced_motion='reduce',
            storage_state={
                'cookies': [],
                'origins': [{
                    'origin': URL[:-1],
                    'localStorage': [
                        {'name': 'uni_schedule_settings_v2', 'value': json.dumps(make_settings('ІНА-35с', '1007', 3))},
                        {'name': 'uni_schedule_last_installed_version_v1', 'value': json.dumps('4.4.2')},
                        {'name': 'uni_schedule_seen_releases_v1', 'value': json.dumps(['rel_4_4_2'])},
                    ],
                }],
            },
        )
        ctx.add_init_script(freeze_date_script('2026-12-19'))
        fail_503 = [False]
        def route_err(route):
            req = route.request
            if '/api/academic/calendar?' in req.url:
                if fail_503[0]:
                    route.fulfill(status=503, json={'error': {'code': 'DATABASE_UNAVAILABLE'}}, headers={'Access-Control-Allow-Origin': '*'})
                else:
                    route.fulfill(json=fixtures['ІНА-35с'], headers={'Access-Control-Allow-Origin': '*'})
            elif req.url.startswith(URL) and '/api/' not in req.url:
                route.continue_()
            elif '/api/' in req.url:
                route.fulfill(status=503, json={}, headers={'Access-Control-Allow-Origin': '*'})
            else:
                route.abort()
        ctx.route('**/*', route_err)
        page = ctx.new_page()
        page.set_default_timeout(7000)
        page.on('pageerror', lambda err: row_err['pageErrors'].append(str(err)))
        try:
            # Load online first so app writes its real v2 cache
            page.goto(URL)
            page.wait_for_function("() => !!document.querySelector('#main-content') && !document.querySelector('[inert]')")
            page.wait_for_timeout(650)
            assert 'Стилістика' in page.get_by_test_id('academic-day-events').inner_text()
            # Now simulate 503 D1 outage on reload -> cached v2 exam must remain visible!
            fail_503[0] = True
            page.reload()
            page.wait_for_function("() => !!document.querySelector('#main-content') && !document.querySelector('[inert]')")
            page.wait_for_timeout(650)
            day_el = page.get_by_test_id('academic-day-events')
            assert day_el.count() > 0 and 'Стилістика' in day_el.inner_text(), '503 API outage must preserve cached v2 ІНА-35с exam'
            assert len(row_err['pageErrors']) == 0
            row_err['status'] = 'PASS'
            results['passed'] += 1
        except Exception as exc:
            row_err['status'] = 'FAIL'
            row_err['error'] = repr(exc)[:300]
            results['failed'] += 1
        finally:
            ctx.close()
            results['scenarios'].append(row_err)
            print(row_err['scenario'], row_err['status'], row_err.get('error', ''), flush=True)

        # 6. Stale delayed API response after profile switching (ФЕП-33с -> ІНА-35с)
        row_sw = {'scenario': 'profile-switch-delayed-stale-response', 'status': 'PENDING', 'pageErrors': []}
        ctx = browser.new_context(
            viewport={'width': 390, 'height': 844},
            timezone_id='Europe/Kyiv',
            reduced_motion='reduce',
            storage_state={
                'cookies': [],
                'origins': [{
                    'origin': URL[:-1],
                    'localStorage': [
                        {'name': 'uni_schedule_settings_v2', 'value': json.dumps(make_settings('ФЕП-33с', '1005', 3))},
                        {'name': 'uni_schedule_last_installed_version_v1', 'value': json.dumps('4.4.2')},
                        {'name': 'uni_schedule_seen_releases_v1', 'value': json.dumps(['rel_4_4_2'])},
                    ],
                }],
            },
        )
        ctx.add_init_script(freeze_date_script('2026-12-19'))
        def route_sw(route):
            req = route.request
            if '/api/academic/calendar?' in req.url:
                if 'facultyId=1005' in req.url:
                    time.sleep(0.5)
                    route.fulfill(json=fixtures['ФЕП-33с'], headers={'Access-Control-Allow-Origin': '*'})
                else:
                    route.fulfill(json=fixtures['ІНА-35с'], headers={'Access-Control-Allow-Origin': '*'})
            elif req.url.startswith(URL) and '/api/' not in req.url:
                route.continue_()
            elif '/api/' in req.url:
                route.fulfill(status=503, json={}, headers={'Access-Control-Allow-Origin': '*'})
            else:
                route.abort()
        ctx.route('**/*', route_sw)
        page = ctx.new_page()
        page.set_default_timeout(7000)
        page.on('pageerror', lambda err: row_sw['pageErrors'].append(str(err)))
        try:
            page.goto(URL)
            page.wait_for_function("() => !!document.querySelector('#main-content') && !document.querySelector('[inert]')")
            # Immediately switch profile in localStorage + reload to ІНА-35с while 1005 request was slow
            page.evaluate(
                "s => localStorage.setItem('uni_schedule_settings_v2', JSON.stringify(s))",
                make_settings('ІНА-35с', '1007', 3),
            )
            page.reload()
            page.wait_for_function("() => !!document.querySelector('#main-content') && !document.querySelector('[inert]')")
            page.wait_for_timeout(800)
            day_text = page.get_by_test_id('academic-day-events').inner_text()
            assert 'Стилістика' in day_text, f'Expected ІНА-35с exam after switch, got: {day_text}'
            fekt_subjects = [e['subject'] for e in fixtures['ФЕП-33с']['events'] if e['date'] == '2026-12-19' and e['eventType'] in ('exam', 'credit')]
            for fs in fekt_subjects:
                assert fs not in day_text, f'Stale FEKT subject {fs} leaked into ІНА-35с!'
            assert len(row_sw['pageErrors']) == 0
            row_sw['status'] = 'PASS'
            results['passed'] += 1
        except Exception as exc:
            row_sw['status'] = 'FAIL'
            row_sw['error'] = repr(exc)[:300]
            results['failed'] += 1
        finally:
            ctx.close()
            results['scenarios'].append(row_sw)
            print(row_sw['scenario'], row_sw['status'], row_sw.get('error', ''), flush=True)

        # 5. Valid empty NOT_PUBLISHED source renders cleanly with 0 errors
        row_empty = {'scenario': 'valid-empty-not-published-source', 'status': 'PENDING', 'pageErrors': []}
        empty_payload = {
            'universityId': 'lnu',
            'facultyId': '1001',
            'groupId': 'lnu:БІО-11',
            'events': [],
            'facultySource': {
                'universityId': 'lnu',
                'facultyId': '1001',
                'facultyName': 'Біологічний факультет',
                'coverageStatus': 'NOT_PUBLISHED',
                'discoveredFilesCount': 0,
                'coveredGroupsCount': 0,
                'eventsCount': 0,
                'changeDetected': False,
                'lastCheckedAt': '2026-12-15T08:00:00.000Z',
            },
            'generatedAt': '2026-12-15T08:00:00.000Z',
        }
        ctx = browser.new_context(
            viewport={'width': 390, 'height': 844},
            timezone_id='Europe/Kyiv',
            reduced_motion='reduce',
            storage_state={
                'cookies': [],
                'origins': [{
                    'origin': URL[:-1],
                    'localStorage': [
                        {'name': 'uni_schedule_settings_v2', 'value': json.dumps(make_settings('БІО-11', '1001', 1))},
                        {'name': 'uni_schedule_last_installed_version_v1', 'value': json.dumps('4.4.2')},
                        {'name': 'uni_schedule_seen_releases_v1', 'value': json.dumps(['rel_4_4_2'])},
                    ],
                }],
            },
        )
        ctx.add_init_script(freeze_date_script('2026-12-19'))
        def route_empty(route):
            req = route.request
            if '/api/academic/calendar?' in req.url:
                route.fulfill(json=empty_payload, headers={'Access-Control-Allow-Origin': '*'})
            elif req.url.startswith(URL) and '/api/' not in req.url:
                route.continue_()
            elif '/api/' in req.url:
                route.fulfill(status=503, json={}, headers={'Access-Control-Allow-Origin': '*'})
            else:
                route.abort()
        ctx.route('**/*', route_empty)
        page = ctx.new_page()
        page.set_default_timeout(7000)
        page.on('pageerror', lambda err: row_empty['pageErrors'].append(str(err)))
        try:
            page.goto(URL)
            page.wait_for_function("() => !!document.querySelector('#main-content') && !document.querySelector('[inert]')")
            page.wait_for_timeout(650)
            assert page.get_by_test_id('academic-day-events').count() == 0
            assert len(row_empty['pageErrors']) == 0
            row_empty['status'] = 'PASS'
            results['passed'] += 1
        except Exception as exc:
            row_empty['status'] = 'FAIL'
            row_empty['error'] = repr(exc)[:300]
            results['failed'] += 1
        finally:
            ctx.close()
            results['scenarios'].append(row_empty)
            print(row_empty['scenario'], row_empty['status'], row_empty.get('error', ''), flush=True)

        browser.close()

    server.shutdown()
    out_file = OUT_DIR / 'browser-acceptance.json'
    out_file.write_text(json.dumps(results, indent=2, ensure_ascii=False) + '\n', encoding='utf8', newline='\n')
    print(f'TOTAL: {results["passed"]}/{results["passed"] + results["failed"]} PASS -> {out_file}')
    if results['failed'] > 0:
        raise SystemExit(1)

if __name__ == '__main__':
    run_all()
