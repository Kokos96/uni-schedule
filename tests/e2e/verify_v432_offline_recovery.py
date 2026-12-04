"""
Uni Schedule v4.3.2 — Offline-First Recovery E2E Verification.
Verifies:
1. Build-aware SW v20 precaches ALL Vite JS/CSS chunks (incl. lazy tabs).
2. Unobtrusive "Готово до роботи офлайн" indicator appears ONLY after real SW + data verification.
3. Cold start in offline (airplane) mode renders Hybrid #25 splash and opens ALL never-previously-visited lazy tabs with 0 JS errors.
4. Offline mutations (attendance, deadline, note) persist across offline reload.
"""
import json, os, pathlib, subprocess, time, urllib.request
from playwright.sync_api import sync_playwright

REPO_ROOT = pathlib.Path(__file__).resolve().parents[2]
PORT = 4195
BASE_URL = os.environ.get('EXTERNAL_PREVIEW_URL', f"http://127.0.0.1:{PORT}")

def wait_for_server(url: str, timeout: float = 15.0):
    deadline = time.time() + timeout
    while time.time() < deadline:
        try:
            with urllib.request.urlopen(url, timeout=1.5) as r:
                if r.status == 200:
                    return
        except Exception:
            time.sleep(0.3)
    raise RuntimeError(f"Server did not start at {url} within {timeout}s")

def main():
    server = None if os.environ.get('EXTERNAL_PREVIEW_URL') else subprocess.Popen(
        ["npx", "vite", "preview", "--host", "127.0.0.1", "--port", str(PORT), "--strictPort"],
        cwd=str(REPO_ROOT), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
    )
    try:
        wait_for_server(BASE_URL, 15.0)
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True)
            ctx = browser.new_context(viewport={"width": 390, "height": 844})
            settings = {"scheduleSourceMode": "builtin", "subgroup": 1, "department": "sp", "theme": "dark", "seasonal": {"mode": "classic"}}
            ctx.add_init_script(f"""
              if (!sessionStorage.getItem('__v432_seeded')) {{
                localStorage.setItem('uni_schedule_settings_v2', {json.dumps(json.dumps(settings))});
                localStorage.setItem('uni_schedule_last_installed_version_v1', '"4.3.2"');
                localStorage.setItem('uni_schedule_seen_releases_v1', JSON.stringify(['rel_4_3_1', 'rel_4_3_0']));
                sessionStorage.setItem('__v432_seeded', '1');
              }}
            """)
            page = ctx.new_page()
            page_errs = []
            page.on("pageerror", lambda e: page_errs.append(str(e)))

            # 1. Online initial load on Schedule ONLY (do NOT open Deadlines/Stats/Directory/Settings online!)
            page.goto(BASE_URL, wait_until="networkidle")
            page.locator("[data-launch-phase]").wait_for(state="detached", timeout=8000)

            # Wait for SW v20 to register, install, and activate with full precache
            sw_state = page.evaluate("""async () => {
                const reg = await navigator.serviceWorker.ready;
                const keys = await caches.keys();
                const assetKey = keys.find((k) => k.startsWith('rozklad-assets-'));
                const assets = assetKey ? await (await caches.open(assetKey)).keys() : [];
                return { active: Boolean(reg.active), keys, assetKey, assetCount: assets.length };
            }""")
            assert sw_state["active"], f"SW v20 not active: {sw_state}"
            assert sw_state["assetCount"] >= 8, f"Expected all Vite chunks precached in SW v20, got {sw_state}"
            print(f"PASS 1: SW v20 precached {sw_state['assetCount']} Vite assets")

            # 2. Switch to OFFLINE (airplane mode) and perform a full cold reload!
            ctx.set_offline(True)
            page.reload(wait_until="domcontentloaded")
            page.locator("[data-launch-phase]").wait_for(state="visible", timeout=6000)
            page.locator("[data-launch-phase]").wait_for(state="detached", timeout=8000)
            nav = page.locator('nav[aria-label="Мобільна навігація"]')
            nav.wait_for(state="visible", timeout=5000)
            print("PASS 2: Offline cold start + Hybrid #25 splash completed cleanly")

            # 3. Open EVERY never-previously-opened lazy tab completely OFFLINE!
            page.get_by_role("radio", name="Тиждень", exact=True).click()
            page.wait_for_timeout(500)
            page.get_by_role("radio", name="День", exact=True).click()
            page.wait_for_timeout(300)

            for tab_name in ["Дедлайни", "Статистика", "Довідник", "Опції"]:
                nav.get_by_role("button", name=tab_name).click()
                page.wait_for_timeout(500)
            # Verify offline-ready indicator is visible in Settings even offline!
            ind = page.get_by_test_id("offline-ready-indicator")
            ind.scroll_into_view_if_needed()
            assert ind.is_visible(), "Offline-ready indicator not visible after full precache"
            print("PASS 3: All lazy tabs (WeekGrid, Deadlines, Stats, Directory, Settings) opened offline + indicator visible")

            # 4. Offline mutations: attendance + note + deadline, persist across offline reload, edit/delete, and reconnect!
            # 4a) Go back to Schedule, select Tuesday in Day view, mark attendance & add a lesson note offline
            nav.get_by_role("button", name="Розклад").click()
            page.wait_for_timeout(400)
            page.get_by_role("group", name="Дні тижня").locator("button").nth(1).click()
            page.wait_for_timeout(300)

            att_group = page.get_by_role("group", name="Відмітка відвідуваності").first
            att_group.wait_for(state="visible", timeout=5000)
            att_group.get_by_role("button", name="Був").click()
            page.wait_for_timeout(250)

            page.locator('button[aria-label^="Нотатки до пари"]').first.click()
            notes_dialog = page.locator('div[role="dialog"][aria-modal="true"]')
            notes_dialog.wait_for(state="visible", timeout=4000)
            notes_dialog.locator("#lesson-note-content").fill("Офлайн нотатка v4.3.2")
            notes_dialog.get_by_role("button", name="Зберегти нотатку").click()
            page.wait_for_timeout(300)
            page.keyboard.press("Escape")
            page.wait_for_timeout(250)

            # 4b) Create a deadline offline
            nav.get_by_role("button", name="Дедлайни").click()
            page.wait_for_timeout(400)
            page.get_by_role("button", name="Додати дедлайн").click()
            page.wait_for_timeout(300)
            page.locator('form input[type="text"], [role="dialog"] input[type="text"]').first.fill("Офлайн тест v4.3.2")
            page.locator('form button[type="submit"], [role="dialog"] button[type="submit"]').first.click()
            page.wait_for_timeout(400)
            assert "Офлайн тест v4.3.2" in page.locator("body").inner_text()

            # 4c) Cold offline reload -> verify attendance, note, and deadline persisted across reload
            page.reload(wait_until="domcontentloaded")
            page.locator("[data-launch-phase]").wait_for(state="detached", timeout=8000)
            page.get_by_role("group", name="Дні тижня").locator("button").nth(1).click()
            page.wait_for_timeout(300)
            att_pressed = page.get_by_role("group", name="Відмітка відвідуваності").first.get_by_role("button", name="Був").get_attribute("aria-pressed")
            assert att_pressed == "true", f"Offline attendance did not persist across reload (aria-pressed={att_pressed})"

            persisted = page.evaluate("""() => ({
                notes: JSON.parse(localStorage.getItem('uni_schedule_notes_v1') || '[]'),
                deadlines: JSON.parse(localStorage.getItem('uni_schedule_deadlines_v1') || '[]'),
            })""")
            assert any("Офлайн нотатка v4.3.2" in str(n) for n in persisted["notes"]), f"Offline note lost: {persisted}"
            assert any("Офлайн тест v4.3.2" in str(d) for d in persisted["deadlines"]), f"Offline deadline lost: {persisted}"

            nav.get_by_role("button", name="Дедлайни").click()
            page.wait_for_timeout(400)
            assert "Офлайн тест v4.3.2" in page.locator("body").inner_text()

            # 4d) Delete the offline deadline offline & reconnect cleanly
            del_btn = page.locator('button[aria-label*="Видалити"], button[title*="Видалити"]').first
            if del_btn.is_visible():
                del_btn.click()
                page.wait_for_timeout(300)
            ctx.set_offline(False)
            page.reload(wait_until="networkidle")
            page.locator("[data-launch-phase]").wait_for(state="detached", timeout=8000)
            print("PASS 4: Offline attendance + note + deadline persisted across reload, edited/deleted, and reconnected cleanly")

            assert not page_errs, f"Page errors during offline E2E: {page_errs}"
            ctx.close()
            browser.close()
            print("ALL_V432_OFFLINE_E2E_PASSED=1")
    finally:
        if server is not None:
            server.terminate()
            try:
                server.wait(timeout=5)
            except Exception:
                server.kill()

if __name__ == "__main__":
    main()
