from pathlib import Path
import json
base=Path('work/w5b5');out=Path('outputs/w5b5/final-browser');out.mkdir(exist_ok=True)
for name in ['backup_recovery_behavior.py','release_behavior.py','ui_gestures.py','attendance_browser.py','run_domain_hooks.py','run_release_unmount.py']:
 s=(base/name).read_text(encoding='utf-8-sig').replace('work/w5b5/latest-dist','work/w5b5/final-dist').replace('outputs/w5b5','outputs/w5b5/final-browser').replace("'097612b'","'6cb64a4681b902d26182f756d4a73411a0631cf4'")
 if name=='ui_gestures.py':
  s=s.replace("('desktop',1366,768,'reduce')", "('desktop',1366,768,'reduce'),('mobile320',320,844,'reduce')")
  s=s.replace(".click();assert p.locator('html')", ".click();assert p.get_by_role('radio',name='День',exact=True).get_attribute('aria-checked')=='true';p.wait_for_timeout(300);assert p.locator('html')")
  s=s.replace("assert not errors,errors;p.screenshot", "assert not errors,errors;theme=p.get_by_role('button',name=re.compile('^Тема оформлення:'))\n   if theme.is_visible():\n    theme.click();p.wait_for_function(\"() => JSON.parse(localStorage.getItem('uni_schedule_settings_v2')).theme==='light'\");theme.click();theme.click();p.wait_for_function(\"() => JSON.parse(localStorage.getItem('uni_schedule_settings_v2')).theme==='dark'\")\n   p.wait_for_timeout(200);p.screenshot")
 (base/('final_'+name)).write_text(s,encoding='utf-8')
