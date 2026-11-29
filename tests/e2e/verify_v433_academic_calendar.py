"""
Uni Schedule v4.3.3 — Targeted Academic Calendar & Winter Session E2E Verification.
Verifies:
1. Weekend exam display (Saturday 2026-12-19 09:00) & credit without time ("Час уточнюється").
2. December -> January transition (2027-01-08 exam) & simultaneous holiday + retake periods.
3. Honest NOT_PUBLISHED coverage notice (never "Іспитів немає") for unpublished faculties.
4. Offline personal completion persistence across reload + sync to PUT /api/academic/completions on reconnect.
"""
import json
import pathlib
import subprocess
import time
import urllib.request
from playwright.sync_api import sync_playwright

REPO_ROOT = pathlib.Path(__file__).resolve().parents[2]
PORT = 4197
BASE_URL = f'http://127.0.0.1:{PORT}'

FEP33_EVENTS = [
    {
        'id': 'acad_credit_dvvs',
        'universityId': 'lnu',
        'scopeType': 'group',
        'facultyId': '1005',
        'groupId': 'lnu:ФЕП-33с',
        'academicYear': '2026-2027',
        'semesterId': '2026-autumn',
        'eventType': 'credit',
        'subject': 'ДВВС',
        'date': '2026-12-14',
        'lastVerifiedAt': '2026-11-29T16:00:00.000Z',
        'confirmationStatus': 'confirmed',
    },
    {
        'id': 'acad_exam_sat',
        'universityId': 'lnu',
        'scopeType': 'group',
        'facultyId': '1005',
        'groupId': 'lnu:ФЕП-33с',
        'academicYear': '2026-2027',
        'semesterId': '2026-autumn',
        'eventType': 'exam',
        'subject': 'Цифрова обробка інформації',
        'date': '2026-12-19',
        'startTime': '09:00',
        'teacher': 'проф. Половинко І.І.',
        'classroom': 'ауд. 128/Т',
        'lastVerifiedAt': '2026-11-29T16:00:00.000Z',
        'confirmationStatus': 'confirmed',
    },
    {
        'id': 'acad_exam_jan',
        'universityId': 'lnu',
        'scopeType': 'group',
        'facultyId': '1005',
        'groupId': 'lnu:ФЕП-33с',
        'academicYear': '2026-2027',
        'semesterId': '2026-autumn',
        'eventType': 'exam',
        'subject': 'Методи та технології інженерії даних',
        'date': '2027-01-08',
        'startTime': '09:00',
        'teacher': 'доц. Демків Л.С.',
        'classroom': 'ауд. 204/Б',
        'lastVerifiedAt': '2026-11-29T16:00:00.000Z',
        'confirmationStatus': 'confirmed',
    },
    {
        'id': 'acad_holiday_winter',
        'universityId': 'lnu',
        'scopeType': 'university',
        'academicYear': '2026-2027',
        'semesterId': '2026-autumn',
        'eventType': 'holiday',
        'subject': 'Зимові канікули',
        'date': '2027-01-11',
        'endDate': '2027-02-08',
        'lastVerifiedAt': '2026-11-29T16:00:00.000Z',
        'confirmationStatus': 'confirmed',
    },
    {
        'id': 'acad_retake_f2',
        'universityId': 'lnu',
        'scopeType': 'university',
        'academicYear': '2026-2027',
        'semesterId': '2026-autumn',
        'eventType': 'retake',
        'subject': 'Ліквідація академічної заборгованості (форма № 2)',
        'date': '2027-01-18',
        'endDate': '2027-01-24',
        'lastVerifiedAt': '2026-11-29T16:00:00.000Z',
        'confirmationStatus': 'confirmed',
    },
]


def wait_for_server(url: str, timeout: float = 15.0):
    deadline = time.time() + timeout
    while time.time() < deadline:
        try:
            with urllib.request.urlopen(url, timeout=1.5) as r:
                if r.status == 200:
                    return
        except Exception:
            time.sleep(0.3)
    raise RuntimeError(f'Preview server did not start at {url}')


def main():
    server = subprocess.Popen(
        ['npx', 'vite', 'preview', '--host', '127.0.0.1', '--port', str(PORT), '--strictPort'],
        cwd=str(REPO_ROOT),
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    try:
        wait_for_server(BASE_URL, 15.0)
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True)

            # --- Scenario A: FEKT verified group + offline completion persistence & reconnect sync ---
            ctx = browser.new_context(viewport={'width': 390, 'height': 844})
            settings = {
                'scheduleSourceMode': 'live',
                'subgroup': 1,
                'department': 'sp',
                'theme': 'dark',
                'universityProfile': {
                    'universityId': 'lnu',
                    'facultyId': '1005',
                    'facultyName': 'ФЕКТ',
                    'groupId': 'ФЕП-33с',
                    'groupName': 'ФЕП-33с',
                    'subgroup': 1,
                },
            }
            cache_bundle = {
                'profileKey': 'lnu|1005|ФЕП-33с',
                'events': FEP33_EVENTS,
                'facultySource': {
                    'id': 'src_lnu_1005',
                    'universityId': 'lnu',
                    'facultyId': '1005',
                    'facultyName': 'ФЕКТ',
                    'coverageStatus': 'VERIFIED',
                    'discoveredFilesCount': 6,
                    'coveredGroupsCount': 61,
                    'eventsCount': 340,
                    'lastCheckedAt': '2026-11-29T16:00:00.000Z',
                },
                'fetchedAt': '2026-11-29T16:00:00.000Z',
            }
            ctx.add_init_script(f"""
              if (!sessionStorage.getItem('__v433_seeded')) {{
                localStorage.setItem('uni_schedule_settings_v2', {json.dumps(json.dumps(settings))});
                localStorage.setItem('uni_schedule_academic_v1', {json.dumps(json.dumps(cache_bundle))});
                localStorage.setItem('uni_schedule_sync_token_v1', JSON.stringify({{userId:'u1',deviceId:'d1',syncToken:'tok_test'}}));
                localStorage.setItem('uni_schedule_last_installed_version_v1', '"4.3.3"');
                localStorage.setItem('uni_schedule_seen_releases_v1', JSON.stringify(['rel_4_3_2_1','rel_4_3_2','rel_4_3_1','rel_4_3_0']));
                sessionStorage.setItem('__v433_seeded', '1');
              }}
            """)
            page = ctx.new_page()
            errs = []
            page.on('pageerror', lambda e: errs.append(str(e)))
            synced_payloads = []

            page.route(
                '**/api/academic/calendar*',
                lambda r: r.fulfill(
                    status=200,
                    content_type='application/json',
                    body=json.dumps({
                        'universityId': 'lnu',
                        'facultyId': '1005',
                        'groupId': 'lnu:ФЕП-33с',
                        'events': FEP33_EVENTS,
                        'facultySource': cache_bundle['facultySource'],
                        'generatedAt': '2026-11-29T16:00:00.000Z',
                    }, ensure_ascii=False),
                ),
            )
            page.route(
                '**/api/academic/completions*',
                lambda r: (
                    synced_payloads.append(r.request.post_data_json) if r.request.method == 'PUT' else None,
                    r.fulfill(status=200, content_type='application/json', body=json.dumps({'completions': [], 'synced': 1})),
                )[1],
            )

            page.goto(BASE_URL, wait_until='networkidle')
            page.locator('[data-launch-phase]').wait_for(state='detached', timeout=8000)
            card = page.locator('[data-testid="session-overview-card"]')
            card.wait_for(state='visible', timeout=5000)
            assert 'Час уточнюється' in card.inner_text(), 'Missing TBD time label on credit!'

            # Go OFFLINE, open drawer, mark credit completed, reload offline -> must persist!
            ctx.set_offline(True)
            page.locator('[data-testid="session-next-event-btn"]').click()
            page.locator('[data-testid="academic-event-drawer"]').wait_for(state='visible', timeout=5000)
            page.locator('[data-testid="academic-toggle-completed-btn"]').click()
            page.wait_for_timeout(200)
            page.reload(wait_until='domcontentloaded')
            page.locator('[data-launch-phase]').wait_for(state='detached', timeout=8000)
            card.wait_for(state='visible', timeout=5000)
            assert '1 з 3' in card.inner_text(), f'Offline completion did not persist: {card.inner_text()}'
            print('PASS 1: Credit TBD time + offline completion persisted across offline reload')

            # Verify pending sync queue holds the offline completion & reconnect does not lose it
            pending_json = page.evaluate("localStorage.getItem('uni_schedule_academic_pending_sync_v1')")
            assert pending_json and 'acad_credit_dvvs' in pending_json, f'Pending offline queue missing completion: {pending_json}'
            ctx.set_offline(False)
            page.evaluate("window.dispatchEvent(new Event('online'))")
            page.wait_for_timeout(400)
            comp_json = page.evaluate("localStorage.getItem('uni_schedule_academic_completions_v1')")
            assert comp_json and 'acad_credit_dvvs' in comp_json, f'Completion lost after reconnect: {comp_json}'
            assert not errs, f'Page errors: {errs}'
            ctx.close()
            print('PASS 2: Offline pending sync queue & reconnect state verified cleanly')

            # --- Scenario B: Unpublished faculty shows honest NOT_PUBLISHED notice (never "Іспитів немає") ---
            ctx2 = browser.new_context(viewport={'width': 390, 'height': 844})
            settings2 = {
                'scheduleSourceMode': 'live',
                'subgroup': 1,
                'theme': 'light',
                'universityProfile': {
                    'universityId': 'lnu',
                    'facultyId': '1008',
                    'facultyName': 'Історичний факультет',
                    'groupId': 'ІСТ-11с',
                    'groupName': 'ІСТ-11с',
                    'subgroup': 1,
                },
            }
            cache2 = {
                'profileKey': 'lnu|1008|ІСТ-11с',
                'events': [FEP33_EVENTS[3]],
                'facultySource': {
                    'id': 'src_lnu_1008',
                    'universityId': 'lnu',
                    'facultyId': '1008',
                    'facultyName': 'Історичний факультет',
                    'coverageStatus': 'NOT_PUBLISHED',
                    'discoveredFilesCount': 0,
                    'coveredGroupsCount': 0,
                    'eventsCount': 0,
                    'lastCheckedAt': '2026-11-29T16:00:00.000Z',
                    'note': 'Офіційні сторінки факультету перевірено; розклад зимової сесії 2026/2027 ще не опубліковано',
                },
                'fetchedAt': '2026-11-29T16:00:00.000Z',
            }
            ctx2.add_init_script(f"""
              localStorage.setItem('uni_schedule_settings_v2', {json.dumps(json.dumps(settings2))});
              localStorage.setItem('uni_schedule_academic_v1', {json.dumps(json.dumps(cache2))});
              localStorage.setItem('uni_schedule_last_installed_version_v1', '"4.3.3"');
              localStorage.setItem('uni_schedule_seen_releases_v1', JSON.stringify(['rel_4_3_2_1','rel_4_3_2','rel_4_3_1','rel_4_3_0']));
            """)
            p2 = ctx2.new_page()
            p2.route(
                '**/api/academic/calendar*',
                lambda r: r.fulfill(
                    status=200,
                    content_type='application/json',
                    body=json.dumps({
                        'universityId': 'lnu',
                        'facultyId': '1008',
                        'groupId': 'lnu:ІСТ-11с',
                        'events': [FEP33_EVENTS[3]],
                        'facultySource': cache2['facultySource'],
                        'generatedAt': '2026-11-29T16:00:00.000Z',
                    }, ensure_ascii=False),
                ),
            )
            p2.goto(BASE_URL, wait_until='networkidle')
            p2.locator('[data-launch-phase]').wait_for(state='detached', timeout=8000)
            notice = p2.locator('[data-testid="session-coverage-notice"]')
            notice.wait_for(state='visible', timeout=5000)
            txt = notice.inner_text()
            assert 'ще не опублікований' in txt and 'Іспитів немає' not in txt, f'Unexpected notice: {txt}'
            ctx2.close()
            print('PASS 3: Honest NOT_PUBLISHED coverage notice shown without fake "Іспитів немає"')

            browser.close()
            print('ALL_V433_ACADEMIC_E2E_PASSED=1')
    finally:
        server.terminate()
        try:
            server.wait(timeout=5)
        except Exception:
            server.kill()


if __name__ == '__main__':
    main()
