import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getLatestPublishedRelease,
  getPublishedReleases,
  getReleaseByVersion,
  RELEASES_CATALOG,
} from '../../src/data/releases';
import {
  parseReleaseDeepLink,
  shouldDeferReleaseDeepLink,
} from '../../src/utils/releaseStateCore';

test('W5B3-C (V5-054): shouldDeferReleaseDeepLink prevents swallowing cold-start deep links before lazy catalog hydrates', () => {
  const link442 = parseReleaseDeepLink('?view=release&version=4.4.2');
  assert.deepEqual(link442, { version: '4.4.2' });

  // Cold start with empty cache & catalog not yet hydrated -> MUST defer!
  assert.equal(
    shouldDeferReleaseDeepLink({
      pendingDeepLink: link442,
      publishedReleases: [],
      catalogHydrated: false,
    }),
    true
  );

  // History deep link with empty cache & not yet hydrated -> MUST defer!
  assert.equal(
    shouldDeferReleaseDeepLink({
      pendingDeepLink: parseReleaseDeepLink('?view=release-history'),
      publishedReleases: [],
      catalogHydrated: false,
    }),
    true
  );

  // Once catalog hydrates -> MUST NOT defer (proceed to resolve & open modal)
  assert.equal(
    shouldDeferReleaseDeepLink({
      pendingDeepLink: link442,
      publishedReleases: getPublishedReleases(),
      catalogHydrated: true,
    }),
    false
  );

  // If cached releases ALREADY contain requested version 4.4.2 -> no need to defer!
  assert.equal(
    shouldDeferReleaseDeepLink({
      pendingDeepLink: link442,
      publishedReleases: getPublishedReleases(),
      catalogHydrated: false,
    }),
    false
  );

  // If cached releases do NOT contain requested version 4.4.2 yet and catalog is still hydrating -> defer!
  const olderOnly = getPublishedReleases().filter((r) => r.version !== '4.4.2');
  assert.equal(
    shouldDeferReleaseDeepLink({
      pendingDeepLink: link442,
      publishedReleases: olderOnly,
      catalogHydrated: false,
    }),
    true
  );
});

test('W5B3-C / V5-001 Option B: archived 4.4.0/4.4.0.1 are published (2026-12-03), 5.0.0-rc.1 is hidden draft, and 4.4.2 is latest published', () => {
  const published = getPublishedReleases();
  assert.equal(getLatestPublishedRelease()?.version, '5.0.0');
  assert.equal(published.some((r) => r.version === '4.4.0'), true);
  assert.equal(published.some((r) => r.version === '4.4.0.1'), true);
  assert.equal(getReleaseByVersion('4.4.0', { includeDraft: false })?.publishedAt, '2026-12-03');
  assert.equal(getReleaseByVersion('4.4.0.1', { includeDraft: false })?.publishedAt, '2026-12-03');
  assert.equal(published.some((r) => r.version === '5.0.0-rc.1'), false);
  assert.equal(getReleaseByVersion('5.0.0-rc.1', { includeDraft: false }), null);
  assert.ok(getReleaseByVersion('5.0.0-rc.1', { includeDraft: true, catalog: RELEASES_CATALOG }));
});
