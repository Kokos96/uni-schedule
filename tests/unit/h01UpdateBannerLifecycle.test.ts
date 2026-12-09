import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';

const ROOT = path.resolve(process.cwd());

describe('H01-UPDATE-01 / H01-UPDATE-02 — Update Banner Safe-Area & Lifecycle Regressions', () => {
  it('interactive banner slot uses env(safe-area-inset-top) with zero hardcoded 62px offset and defers until launchPhase === done', () => {
    const appSrc = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf-8');
    assert.ok(
      appSrc.includes('pt-[calc(env(safe-area-inset-top,0px)+0.75rem)]'),
      'Interactive banner slot must respect env(safe-area-inset-top, 0px)'
    );
    assert.ok(
      !appSrc.includes('62px'),
      'Must not hardcode 62px Dynamic Island offset in production code'
    );
    assert.ok(
      appSrc.includes("updateAvailable={updateAvailable && launchPhase === 'done'}"),
      'Update banner must defer display until startup splash completes'
    );
  });

  it('OfflineBanner uses opacity-only transitions (no vertical y transform drift) and 44px touch targets', () => {
    const bannerSrc = fs.readFileSync(
      path.join(ROOT, 'src/components/layout/OfflineBanner.tsx'),
      'utf-8'
    );
    assert.ok(bannerSrc.includes('data-testid="update-banner"'));
    assert.ok(bannerSrc.includes('data-testid="update-banner-apply-btn"'));
    assert.ok(bannerSrc.includes('min-h-[44px]'));
    assert.ok(
      !bannerSrc.includes('glassPanelVariants'),
      'Banner must not use vertical translateY motion variants that drift into top chrome'
    );
  });

  it('useOnlineStatus gates controllerchange reload on explicit user update confirmation and deduplicates dismissed worker', () => {
    const hookSrc = fs.readFileSync(path.join(ROOT, 'src/hooks/useOnlineStatus.ts'), 'utf-8');
    assert.ok(hookSrc.includes('userRequestedUpdateRef'));
    assert.ok(hookSrc.includes('dismissedWorkerRef'));
    assert.ok(hookSrc.includes('__pendingSwUpdate'));
    assert.ok(hookSrc.includes('ignored:unsolicited-controllerchange'));
  });

  it('index.html deduplicates notifyUpdate per waiting worker and preserves black-translucent edge-to-edge', () => {
    const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf-8');
    assert.ok(html.includes('lastNotifiedWorker'));
    assert.ok(html.includes('window.__pendingSwUpdate = detail'));
    assert.ok(!html.includes('uni-schedule-test-build'), 'Stale v4.4.2 test-build meta marker must be absent (V5-064)');
    assert.ok(html.includes('content="black-translucent"'));
  });
});
