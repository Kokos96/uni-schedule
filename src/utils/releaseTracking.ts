import { getPublishedReleases, type ReleaseEntry } from '../data/releases';
import {
  computeReleaseViewState,
  markReleaseSeen,
  mergeReleaseCatalogsCore,
  parseReleaseDeepLink,
  readCachedReleases,
  readLastInstalledVersion,
  readSeenReleaseIds,
  writeCachedReleases,
  writeLastInstalledVersion,
  type ReleaseViewState,
} from './releaseStateCore';

export {
  computeReleaseViewState,
  markReleaseSeen,
  parseReleaseDeepLink,
  readCachedReleases,
  readLastInstalledVersion,
  readSeenReleaseIds,
  writeCachedReleases,
  writeLastInstalledVersion,
  type ReleaseViewState,
};

/**
 * Merges remote published releases with the built-in offline catalog,
 * deduplicating by `version` (remote wins) and sorting newest-first by SemVer.
 */
export function mergeReleaseCatalogs(
  remote: readonly ReleaseEntry[] | null | undefined,
  builtin: readonly ReleaseEntry[] = getPublishedReleases()
): ReleaseEntry[] {
  return mergeReleaseCatalogsCore(remote, builtin);
}
