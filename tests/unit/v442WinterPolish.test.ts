import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { computeSheetDragY, shouldDismissBottomSheet } from '../../src/hooks/useBottomSheetSwipe';

const ROOT = process.cwd();

describe('v4.4.2 Final Winter Polish — W01 Bottom Sheet Swipe & W02–W04 Splash Alignment', () => {
  it('W01: dismisses bottom sheet on sufficient distance or downward velocity, snaps back on short drag', () => {
    // Zero or negative offset never dismisses
    assert.equal(shouldDismissBottomSheet(0, 1.2, 500), false);
    assert.equal(shouldDismissBottomSheet(-20, 1.2, 500), false);

    // Short slow drag snaps back
    assert.equal(shouldDismissBottomSheet(45, 0.15, 500), false);
    assert.equal(shouldDismissBottomSheet(80, 0.2, 500), false);

    // Long drag past proportional threshold (~130px for 500px panel) dismisses even at low velocity
    assert.equal(shouldDismissBottomSheet(135, 0.05, 500), true);

    // Fast flick past minimum velocity offset (36px) dismisses cleanly
    assert.equal(shouldDismissBottomSheet(48, 0.72, 500), true);
    // Very tiny flick (<32px) does not accidentally dismiss
    assert.equal(shouldDismissBottomSheet(24, 0.9, 500), false);

    // Direct-manipulation 1:1 displacement + damped upward rubber-band resistance
    assert.equal(computeSheetDragY(25, true), 25);
    assert.equal(computeSheetDragY(75, true), 75);
    assert.equal(computeSheetDragY(150, true), 150);
    assert.equal(computeSheetDragY(-50, true), -6);
    assert.equal(computeSheetDragY(-200, true), -14);
    assert.equal(computeSheetDragY(-50, false), 0);
  });

  it('W01: wires shared useBottomSheetSwipe into both ModalDrawer and PremiumSelect without desktop activation', () => {
    const modal = fs.readFileSync(path.join(ROOT, 'src/components/ui/ModalDrawer.tsx'), 'utf8');
    const select = fs.readFileSync(path.join(ROOT, 'src/components/ui/PremiumSelect.tsx'), 'utf8');
    assert.match(modal, /useBottomSheetSwipe/);
    assert.match(modal, /enabled:\s*open && !isDesktop && closeOnBackdrop/);
    assert.match(modal, /data-sheet-drag-handle="true"/);
    assert.match(select, /useBottomSheetSwipe/);
    assert.match(select, /enabled:\s*open && isMobile/);
    assert.match(select, /data-sheet-drag-handle="true"/);
  });

  it('W02–W04: lowers splash top decor via safe-area without hardcoded 62px and grounds bottom trees onto snow banks', () => {
    const css = fs.readFileSync(path.join(ROOT, 'src/index.css'), 'utf8');
    const splash = fs.readFileSync(path.join(ROOT, 'src/components/seasonal/ChristmasMagicSplash.tsx'), 'utf8');
    assert.match(css, /\.christmas-splash-top\s*\{[\s\S]*?var\(--app-safe-top\)/);
    assert.doesNotMatch(css, /62px/);
    assert.match(splash, /data-testid="christmas-splash-snow-banks"/);
    assert.match(splash, /christmas-splash-footer/);
    assert.match(splash, /pb-\[11px\]/);
  });
});
