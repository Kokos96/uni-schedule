"""Local v4.3.4 browser acceptance and visual capture; start Vite preview first.

Run with a local BASE_URL and OUTPUT_DIR. All API responses are browser-stubbed.
"""
import json
import os
from datetime import date
from pathlib import Path
from playwright.sync_api import sync_playwright

BASE_URL = os.environ.get('BASE_URL', 'http://127.0.0.1:4197')
OUTPUT_DIR = Path(os.environ.get('OUTPUT_DIR', 'outputs'))
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

def event(event_id, kind, subject, day, **extra):
    return dict(id=event_id, universityId='lnu', scopeType='group',
                academicYear='2026-2027', semesterId='2026-autumn',
                eventType=kind, subject=subject, date=day,
                lastVerifiedAt='2026-11-29T16:00:00.000Z',
                confirmationStatus='confirmed', **extra)

EVENTS = [
    event('credit_dvvs', 'credit', 'Вибіркова дисципліна (ДВВС)', '2026-12-14'),
    event('exam_sat', 'exam', 'Цифрова обробка інформації', '2026-12-19', startTime='09:00', classroom='128/Т'),
    event('exam_dec', 'exam', 'Методи інженерії даних', '2026-12-23', startTime='14:00'),
    event('holiday', 'holiday', 'Святкова перерва', '2026-12-24', endDate='2026-12-25'),
    event('exam_jan', 'exam', 'Технології даних', '2027-01-08', startTime='09:00'),
    event('vacation', 'holiday', 'Зимові канікули', '2027-01-11', endDate='2027-02-08'),
    event('retakes', 'retake', 'Період перескладань', '2027-01-18', endDate='2027-01-24'),
    event('semester', 'semester_start', 'Початок семестру', '2027-02-09'),
]

# Prefer the read-only official-source import artifact for release visuals.
academic_source = os.environ.get('ACADEMIC_EVENTS_PATH')
if academic_source:
    raw_events = json.loads(Path(academic_source).read_text(encoding='utf-8'))
    EVENTS = [item for item in raw_events if item.get('groupId') == 'lnu:ФЕП-33с' or item.get('scopeType') == 'university']
    assert sum(item['eventType'] == 'credit' for item in EVENTS) == 6
    assert sum(item['eventType'] == 'exam' for item in EVENTS) == 3

def go_date(page, iso):
    target = date.fromisoformat(iso)
    for _ in range(35):
        visible = page.locator('[data-weekstrip-iso]').all()
        assert visible, f'No week strip: {page.locator("[data-weekstrip-row]").count()} / {page.locator("body").inner_html()[:2000]}'
        first = date.fromisoformat(visible[0].get_attribute('data-weekstrip-iso'))
        if (target - first).days < 0:
            page.get_by_role('button', name='Попередній тиждень').first.click()
        elif (target - first).days >= 7:
            page.get_by_role('button', name='Наступний тиждень').first.click()
        else:
            item = page.locator(f'[data-weekstrip-iso="{iso}"]')
            assert item.count() == 1, f'{iso} not discoverable in week strip'
            item.click()
            page.wait_for_timeout(100)
            return
    raise AssertionError(f'Could not navigate to {iso}')

def shot(page, name):
    if 'sheet' in name:
        page.wait_for_timeout(500)
    page.screenshot(path=str(OUTPUT_DIR / f'{name}.png'), full_page='sheet' not in name)

def main():
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(headless=True)
        context = browser.new_context(viewport={'width': 390, 'height': 844},
                                      record_video_dir=str(OUTPUT_DIR),
                                      record_video_size={'width': 390, 'height': 844},
                                      service_workers='allow')
        settings = {'scheduleSourceMode': 'builtin', 'subgroup': 1, 'department': 'sp',
                    'theme': 'dark', 'showWeekends': False, 'electiveCourse': 'space'}
        records = [
            {'lessonId': 'mon_5_eng_data', 'date': '2026-09-07', 'status': 'present'},
            {'lessonId': 'mon_3_freelance_lec', 'date': '2026-09-07', 'status': 'excused'},
            {'lessonId': 'unknown_legacy_id', 'date': '2026-09-07', 'status': 'absent'},
        ]
        bundle = {'profileKey': 'lnu||', 'events': EVENTS, 'facultySource': None,
                  'fetchedAt': '2026-11-29T16:00:00.000Z'}
        context.add_init_script(f"""
          if (!sessionStorage.getItem('__v434_seeded')) {{
            localStorage.setItem('uni_schedule_settings_v2', {json.dumps(json.dumps(settings))});
            localStorage.setItem('uni_schedule_attendance_v1', {json.dumps(json.dumps(records))});
            localStorage.setItem('uni_schedule_academic_v1', {json.dumps(json.dumps(bundle))});
            localStorage.setItem('uni_schedule_last_installed_version_v1', '"4.3.4"');
            localStorage.setItem('uni_schedule_seen_releases_v1', JSON.stringify(['rel_4_3_4']));
            sessionStorage.setItem('__v434_seeded', '1');
          }}
        """)
        page = context.new_page()
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.route('**/api/academic/calendar*', lambda route: route.fulfill(
            status=200, content_type='application/json',
            body=json.dumps({'events': EVENTS, 'facultySource': None}, ensure_ascii=False)))
        page.route('**/api/academic/completions*', lambda route: route.fulfill(
            status=200, content_type='application/json', body='{"completions":[]}'))
        page.goto(BASE_URL, wait_until='domcontentloaded')
        page.locator('[data-launch-phase]').wait_for(state='visible', timeout=10000)
        page.locator('[data-launch-phase]').wait_for(state='detached', timeout=10000)

        go_date(page, '2026-09-08')
        assert page.get_by_test_id('adaptive-session-row').count() == 0
        shot(page, '00-september-ordinary-dark')
        go_date(page, '2026-09-07')
        assert page.get_by_test_id('archived-attendance').count() == 1
        assert page.get_by_test_id('unmatched-attendance').count() == 1
        assert page.get_by_test_id('adaptive-session-row').count() == 0
        shot(page, '01-september-history-dark')
        context.set_offline(True)
        page.reload(wait_until='domcontentloaded')
        page.locator('[data-launch-phase]').wait_for(state='visible', timeout=10000)
        page.locator('[data-launch-phase]').wait_for(state='detached', timeout=10000)
        go_date(page, '2026-09-07')
        assert page.get_by_test_id('archived-attendance').count() == 1
        archive = page.get_by_test_id('archived-attendance')
        archive.get_by_role('button', name='Не був').click()
        assert any(r['lessonId'] == 'mon_3_freelance_lec' and r['status'] == 'absent'
                   for r in page.evaluate("JSON.parse(localStorage.getItem('uni_schedule_attendance_v1'))"))
        archive.get_by_role('button', name='Не був').click()
        assert not any(r['lessonId'] == 'mon_3_freelance_lec'
                       for r in page.evaluate("JSON.parse(localStorage.getItem('uni_schedule_attendance_v1'))"))
        shot(page, '02-history-offline-edited-dark')
        context.set_offline(False)

        go_date(page, '2026-12-08')
        assert page.get_by_test_id('adaptive-session-row').count() == 1
        shot(page, '03-upcoming-session-dark')
        page.get_by_test_id('adaptive-session-row').click()
        page.get_by_test_id('academic-session-sheet').wait_for()
        if academic_source:
            assert '0 із 9 складено' in page.get_by_test_id('academic-session-sheet').inner_text()
        shot(page, '04-session-sheet-dark')
        last_event = page.get_by_test_id('academic-session-sheet').locator('button').last
        last_event.scroll_into_view_if_needed()
        assert last_event.is_visible(), 'Last session event is inaccessible by internal scrolling'
        page.keyboard.press('Escape')
        page.wait_for_timeout(250)
        assert page.evaluate("document.activeElement?.getAttribute('data-testid')") == 'adaptive-session-row'
        go_date(page, '2026-12-14')
        assert page.get_by_test_id('academic-event-card-credit').count() == 1
        shot(page, '05-credit-day-dark')
        page.get_by_test_id('academic-event-card-credit').click()
        page.get_by_test_id('academic-toggle-completed-btn').click()
        page.keyboard.press('Escape')
        shot(page, '06-completed-credit-dark')
        go_date(page, '2026-12-19')
        assert page.get_by_test_id('academic-event-card-exam').count() == 1
        if academic_source:
            assert '09:00' in page.get_by_test_id('academic-event-card-exam').inner_text()
        shot(page, '07-saturday-exam-dark')
        go_date(page, '2026-12-23')
        shot(page, '08-exam-day-dark')
        go_date(page, '2026-12-24')
        shot(page, '09-holiday-dark')
        go_date(page, '2027-01-08')
        assert page.get_by_test_id('academic-event-card-exam').count() == 1
        shot(page, '10-january-exam-dark')
        go_date(page, '2027-01-11')
        shot(page, '11-vacation-dark')
        go_date(page, '2027-01-20')
        shot(page, '12-retake-vacation-dark')
        go_date(page, '2027-02-09')
        shot(page, '13-new-semester-dark')
        assert not errors, errors
        video = page.video
        context.close()
        if video:
            video_path = Path(video.path())
            video_path.replace(OUTPUT_DIR / 'v434-local-transitions.webm')

        light = browser.new_context(viewport={'width': 320, 'height': 700})
        light_settings = {**settings, 'theme': 'light'}
        light.add_init_script(f"""
          localStorage.setItem('uni_schedule_settings_v2', {json.dumps(json.dumps(light_settings))});
          localStorage.setItem('uni_schedule_attendance_v1', {json.dumps(json.dumps(records))});
          localStorage.setItem('uni_schedule_academic_v1', {json.dumps(json.dumps(bundle))});
          localStorage.setItem('uni_schedule_last_installed_version_v1', '"4.3.4"');
          localStorage.setItem('uni_schedule_seen_releases_v1', JSON.stringify(['rel_4_3_4']));
        """)
        light_page = light.new_page()
        light_page.route('**/api/academic/calendar*', lambda route: route.fulfill(
            status=200, content_type='application/json',
            body=json.dumps({'events': EVENTS, 'facultySource': None}, ensure_ascii=False)))
        light_page.goto(BASE_URL, wait_until='domcontentloaded')
        light_page.locator('[data-launch-phase]').wait_for(state='visible', timeout=10000)
        light_page.locator('[data-launch-phase]').wait_for(state='detached', timeout=10000)
        go_date(light_page, '2026-09-07')
        shot(light_page, '14-september-history-light-320')
        go_date(light_page, '2026-12-14')
        shot(light_page, '15-credit-day-light-320')
        light_page.get_by_role('button', name='Відкрити план зимової сесії').click()
        light_page.get_by_test_id('academic-session-sheet').wait_for()
        shot(light_page, '16-session-sheet-light-320')
        light_page.keyboard.press('Escape')
        go_date(light_page, '2026-12-19')
        light_page.get_by_role('radio', name='Тиждень').click()
        light_page.get_by_test_id('week-academic-events').wait_for(state='visible', timeout=5000)
        assert 'Цифрова обробка інформації' in light_page.get_by_test_id('week-academic-events').inner_text()
        shot(light_page, '17-saturday-week-light-320')
        light.close()
        browser.close()
        print('PASS v4.3.4 local academic and historical browser scenarios')

if __name__ == '__main__':
    main()
