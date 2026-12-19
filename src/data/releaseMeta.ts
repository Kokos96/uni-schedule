/**
 * Lightweight release version & SemVer utilities (no changelog prose).
 * Keeps the initial startup bundle free of historical release notes (~23 kB minified).
 */

export const INSTALLED_APP_VERSION = '5.2.0-rc.1';

export type ReleasePublicationStatus = 'draft' | 'published';

export interface ReleaseEntry {
  /** Stable unique release identifier (e.g. `rel_4_3_0`). */
  id: string;
  /** Strict SemVer string (`MAJOR.MINOR.PATCH`). */
  version: string;
  /** Short English/product release name. */
  title: string;
  /** User-facing Ukrainian headline. */
  ukTitle: string;
  /** Concise user-facing summary in Ukrainian. */
  summary: string;
  /** ISO date (`YYYY-MM-DD`) when published, or `null` while draft. */
  publishedAt: string | null;
  /** Publication lifecycle state: `draft` releases are hidden from end users until published. */
  publicationStatus: ReleasePublicationStatus;
  /** User-facing new features (empty array hides the section). */
  features: readonly string[];
  /** User-facing improvements (empty array hides the section). */
  improvements: readonly string[];
  /** User-facing fixes (empty array hides the section). */
  fixes: readonly string[];
  /** Web Push notification title template. */
  notificationTitle: string;
  /** Web Push notification body template. */
  notificationBody: string;
  /** Verified GitHub Release URL (only for actually published GitHub releases). */
  githubReleaseUrl?: string;
}

const SEMVER_RE = /^(\d+)\.(\d+)\.(\d+)(?:\.(\d+))?(?:-rc\.(\d+))?$/;

export function isValidSemver(version: string): boolean {
  return SEMVER_RE.test(version.trim());
}

export function parseSemver(version: string): [number, number, number, number, number] | null {
  const match = version.trim().match(SEMVER_RE);
  if (!match) return null;
  // Stable releases sort above -rc.N of the same core version (Infinity > rc number)
  const rcRank = match[5] !== undefined ? Number(match[5]) : Number.POSITIVE_INFINITY;
  return [
    Number(match[1]),
    Number(match[2]),
    Number(match[3]),
    match[4] ? Number(match[4]) : 0,
    rcRank,
  ];
}

export function compareSemver(a: string, b: string): number {
  const pa = parseSemver(a);
  const pb = parseSemver(b);
  if (!pa || !pb) return a.localeCompare(b);
  if (pa[0] !== pb[0]) return pa[0] - pb[0];
  if (pa[1] !== pb[1]) return pa[1] - pb[1];
  if (pa[2] !== pb[2]) return pa[2] - pb[2];
  if (pa[3] !== pb[3]) return pa[3] - pb[3];
  if (pa[4] === pb[4]) return 0;
  return pa[4] < pb[4] ? -1 : 1;
}

export function getReleasesFromCatalog(
  catalog: readonly ReleaseEntry[],
  includeDraft = false
): ReleaseEntry[] {
  const filtered = includeDraft
    ? [...catalog]
    : catalog.filter((r) => r.publicationStatus === 'published');
  return filtered.sort((a, b) => compareSemver(b.version, a.version));
}

export function getPublishedReleasesFromCatalog(catalog: readonly ReleaseEntry[]): ReleaseEntry[] {
  return getReleasesFromCatalog(catalog, false);
}

export function getLatestPublishedReleaseFromCatalog(
  catalog: readonly ReleaseEntry[]
): ReleaseEntry | null {
  return getPublishedReleasesFromCatalog(catalog)[0] ?? null;
}

export function getReleaseByVersionFromCatalog(
  version: string,
  catalog: readonly ReleaseEntry[],
  includeDraft = false
): ReleaseEntry | null {
  const clean = version.trim().replace(/^v/i, '');
  if (!isValidSemver(clean)) return null;
  const list = getReleasesFromCatalog(catalog, includeDraft);
  return list.find((r) => r.version === clean) ?? null;
}
