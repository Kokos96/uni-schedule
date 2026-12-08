import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { normalizeExternalUrl } from '../../src/utils/url';

const ROOT = process.cwd();

describe('W1B-07 (V5-011): External URL scheme validation across all external link renderers', () => {
  it('rejects dangerous URL schemes and preserves valid http/https URLs', () => {
    assert.equal(normalizeExternalUrl('javascript:alert(1)'), null);
    assert.equal(normalizeExternalUrl('JAVASCRIPT:alert(document.domain)'), null);
    assert.equal(normalizeExternalUrl('data:text/html,<script>alert(1)</script>'), null);
    assert.equal(normalizeExternalUrl('vbscript:msgbox(1)'), null);
    assert.equal(normalizeExternalUrl('file:///etc/passwd'), null);
    assert.equal(normalizeExternalUrl('   '), null);

    assert.equal(
      normalizeExternalUrl('https://lnu.edu.ua/academic/calendar.pdf'),
      'https://lnu.edu.ua/academic/calendar.pdf'
    );
    assert.equal(
      normalizeExternalUrl('http://dekanat.lnu.edu.ua/cgi-bin/timetable.cgi'),
      'http://dekanat.lnu.edu.ua/cgi-bin/timetable.cgi'
    );
  });

  it('guards every external link component with normalizeExternalUrl before rendering <a href>', () => {
    const guardedComponents: Array<{ file: string; forbiddenRawHref: RegExp }> = [
      {
        file: 'src/components/schedule/AcademicEventDrawer.tsx',
        forbiddenRawHref: /href=\{event\.sourceUrl\}/,
      },
      {
        file: 'src/components/schedule/SessionOverviewCard.tsx',
        forbiddenRawHref: /href=\{sourceUrl\}/,
      },
      {
        file: 'src/components/directory/AcademicCalendarDirectory.tsx',
        forbiddenRawHref: /href=\{url\}/,
      },
      {
        file: 'src/components/releases/WhatsNewModal.tsx',
        forbiddenRawHref: /href=\{release\.githubReleaseUrl\}/,
      },
      {
        file: 'src/components/releases/UpdateHistoryModal.tsx',
        forbiddenRawHref: /href=\{rel\.githubReleaseUrl\}/,
      },
    ];

    for (const { file, forbiddenRawHref } of guardedComponents) {
      const content = fs.readFileSync(path.join(ROOT, file), 'utf8');
      assert.match(
        content,
        /normalizeExternalUrl/,
        `${file} must validate external URLs via normalizeExternalUrl`
      );
      assert.doesNotMatch(
        content,
        forbiddenRawHref,
        `${file} must not pass unvalidated API/catalog URL directly to href`
      );
    }
  });
});
