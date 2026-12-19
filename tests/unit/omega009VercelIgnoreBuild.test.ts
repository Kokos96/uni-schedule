import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateGitRangeForVercelBuild,
  isBuildRelevantPath,
  shouldSkipVercelBuild,
} from '../../scripts/vercel-ignore-build.mjs';

describe('OMEGA-009: Vercel Ignored Build Step Decision Matrix', () => {
  it('skips build ONLY for proven documentation / non-runtime changes', () => {
    assert.equal(shouldSkipVercelBuild(['README.md', 'README.uk.md', 'docs/ROLLBACK.md']), true);
    assert.equal(shouldSkipVercelBuild(['docs/assets/github/screens/01-mobile-day-dark.png', 'CHANGELOG.md']), true);
    assert.equal(shouldSkipVercelBuild(['workers/api/src/index.ts', 'workers/api/migrations/0015.sql']), true);
  });

  it('proceeds with build for runtime, build configs, lockfiles, and multi-commit mixed diffs', () => {
    const mustBuildFiles = [
      'src/App.tsx',
      'public/sw.js',
      'index.html',
      'package.json',
      'package-lock.json',
      'vite.config.ts',
      'vercel.json',
      'tailwind.config.js',
      'postcss.config.js',
      'tsconfig.json',
      '.nvmrc',
      'scripts/packageWorker.ts',
      'scripts/vercel-ignore-build.mjs',
    ];
    for (const file of mustBuildFiles) {
      assert.equal(isBuildRelevantPath(file), true, `${file} must trigger build`);
      assert.equal(
        shouldSkipVercelBuild(['README.md', file]),
        false,
        `Mixed docs + ${file} must NOT skip build`
      );
    }
  });

  it('fails open (proceeds with build) when baseline SHA is missing or unresolvable', () => {
    assert.equal(shouldSkipVercelBuild([]), false);
    const missingBase = evaluateGitRangeForVercelBuild({
      previousSha: '0000000000000000000000000000000000000000',
      currentRef: 'HEAD',
    });
    assert.equal(missingBase.skip, false, 'Unresolvable VERCEL_GIT_PREVIOUS_SHA must fail-open to build');

    const missingPrevOnVercel = evaluateGitRangeForVercelBuild({
      previousSha: '',
      currentRef: 'HEAD',
      isVercelEnv: true,
    });
    assert.equal(missingPrevOnVercel.skip, false, 'Empty VERCEL_GIT_PREVIOUS_SHA on Vercel must fail-open to build');
  });
});
