#!/usr/bin/env node
/**
 * OMEGA-009: Deterministic, fail-open Vercel Ignored Build Step script.
 *
 * Vercel exit-code contract:
 *   exit 0 -> SKIP build (proven documentation/non-runtime changes only)
 *   exit 1 -> PROCEED with build (runtime, build config, lockfile, or unknown baseline)
 */
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Skip only known non-frontend paths. New build inputs must default to build.
 * @param {unknown} filePath
 */
export function isBuildRelevantPath(filePath) {
  if (typeof filePath !== 'string' || /[\\\r\n]/.test(filePath)) return true;
  const name = filePath.replace(/^\.\//, '');
  if (!name || name.split('/').some(part => !part || part === '..' || part === '.')) return true;
  return !/^(?:docs\/|workers\/api\/(?:src|migrations)\/|(?:README(?:\.uk)?|CHANGELOG)\.md$)/.test(name);
}

/** @param {readonly string[]} changedFiles */
export function shouldSkipVercelBuild(changedFiles) {
  if (!Array.isArray(changedFiles) || changedFiles.length === 0) {
    // Unknown or empty diff without verified baseline -> fail-open (build)
    return false;
  }
  return changedFiles.every((file) => !isBuildRelevantPath(file));
}

export function evaluateGitRangeForVercelBuild({
  cwd = process.cwd(),
  previousSha = process.env.VERCEL_GIT_PREVIOUS_SHA || '',
  currentRef = 'HEAD',
  isVercelEnv = Boolean(process.env.VERCEL),
} = {}) {
  const trimmedPrev = previousSha.trim();
  // On Vercel, an empty VERCEL_GIT_PREVIOUS_SHA (first branch deploy or manual redeploy)
  // must fail-open to build so multi-commit pushes are never truncated to HEAD^.
  if ((!trimmedPrev && isVercelEnv) || (trimmedPrev && !/^[a-f0-9]{40}$/i.test(trimmedPrev))) {
    return { skip: false, baseRef: '', changedFiles: null };
  }
  const baseRef = trimmedPrev || `${currentRef}^`;
  try {
    // Verify both base and head commits exist locally (handles shallow clones safely)
    execFileSync('git', ['cat-file', '-e', `${baseRef}^{commit}`], { cwd, stdio: 'ignore' });
    execFileSync('git', ['cat-file', '-e', `${currentRef}^{commit}`], { cwd, stdio: 'ignore' });
    const diffOut = execFileSync('git', ['diff', '--name-only', '-z', '--no-renames', `${baseRef}..${currentRef}`], {
      cwd,
      encoding: 'utf8',
    });
    const changedFiles = diffOut
      .split('\0')
      .filter(Boolean);
    if (changedFiles.length === 0) {
      // Empty commits may intentionally trigger a rebuild.
      return { skip: false, baseRef, changedFiles };
    }
    return { skip: shouldSkipVercelBuild(changedFiles), baseRef, changedFiles };
  } catch {
    // Missing baseline (first deploy, shallow clone, force-rebuilt ref) -> fail-open (PROCEED with build)
    return { skip: false, baseRef, changedFiles: null };
  }
}

const isDirectExecution =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectExecution) {
  const result = evaluateGitRangeForVercelBuild();
  if (result.skip) {
    console.log(
      `[vercel-ignore-build] Skipping build: docs/non-runtime changes only (${result.changedFiles?.length ?? 0} files vs ${result.baseRef}).`
    );
    process.exit(0);
  }
  console.log(
    `[vercel-ignore-build] Proceeding with build (${result.changedFiles ? `${result.changedFiles.length} changed files` : 'baseline unavailable'} vs ${result.baseRef}).`
  );
  process.exit(1);
}
