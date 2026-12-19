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

import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

it('builds unknown inputs and changes to all environment and packaging files', () => {
  for (const path of ['.env.preview','.npmrc','scripts/gen.ts','workers/api/package.json',
    'tsconfig.app.json','unknown','docs/../src/file','docs/file\n.ts']) {
    assert.equal(shouldSkipVercelBuild([path]), false, path);
  }
});

it('compares complete push, merge and squash trees including renamed runtime files', () => {
  const cwd = mkdtempSync(join(tmpdir(), 'omega-ignore-'));
  const git = (...args: string[]) => execFileSync('git', ['-c','user.name=QA','-c','user.email=qa@example.invalid',
    '-c','commit.gpgsign=false',...args], {cwd, encoding:'utf8'}).trim();
  const change = (path: string) => {
    writeFileSync(join(cwd,path),path);
    git('add',path); git('commit','-qm','change');
    return git('rev-parse','HEAD');
  };
  const skip = (previousSha: string) => evaluateGitRangeForVercelBuild({cwd,previousSha,isVercelEnv:true}).skip;
  try {
    git('init','-q','-b','primary');
    const base=change('README.md');
    assert.equal(skip(''),false);
    assert.equal(skip('HEAD'),false);
    assert.equal(skip('a'.repeat(40)),false);
    change('CHANGELOG.md');
    assert.equal(skip(base),true);
    git('switch','-qc','feature');
    change('index.html');change('README.uk.md');
    assert.equal(skip(base),false);
    git('switch','-q','primary');git('merge','--no-ff','-qm','merge','feature');
    assert.equal(skip(base),false);
    const merged=git('rev-parse','HEAD');
    git('switch','-qc','move');git('mv','index.html','renamed');git('rm','README.uk.md');git('mv','renamed','README.uk.md');
    git('commit','-qm','move');git('switch','-q','primary');
    git('merge','--squash','move');git('commit','-qm','squash');
    assert.equal(skip(merged),false);
  } finally { rmSync(cwd,{recursive:true,force:true}); }
});
