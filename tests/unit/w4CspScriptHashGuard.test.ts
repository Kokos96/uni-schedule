import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { buildSync } from 'esbuild';

const ROOT = process.cwd();

function sha256Csp(content: string): string {
  return `'sha256-${crypto.createHash('sha256').update(content, 'utf8').digest('base64')}'`;
}

function getInlineScripts(html: string): string[] {
  return [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]);
}

test('V5-008: vercel.json CSP script-src removes unsafe-inline and pins exact SHA-256 hashes of all inline scripts', () => {
  const vercelCfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8')) as {
    headers: Array<{ source: string; headers: Array<{ key: string; value: string }> }>;
  };

  const globalHeaders = vercelCfg.headers.find((h) => h.source === '/(.*)')?.headers ?? [];
  const cspHeader = globalHeaders.find((h) => h.key === 'Content-Security-Policy')?.value ?? '';
  assert.ok(cspHeader.length > 0, 'Content-Security-Policy header must exist in vercel.json');

  const scriptSrc = cspHeader
    .split(';')
    .map((d) => d.trim())
    .find((d) => d.startsWith('script-src '));
  assert.ok(scriptSrc, 'CSP must define script-src');
  assert.equal(
    scriptSrc.includes("'unsafe-inline'"),
    false,
    'script-src must NOT contain unsafe-inline'
  );
  assert.equal(
    scriptSrc.includes("'unsafe-eval'"),
    false,
    'script-src must NOT contain unsafe-eval'
  );

  // 1. Deterministic theme bootstrap script (identical to vite.config.ts themeBootstrapPlugin)
  const bootstrapBuild = buildSync({
    entryPoints: [path.resolve(ROOT, 'src/themeBootstrap.ts')],
    bundle: true,
    write: false,
    format: 'iife',
    target: 'es2020',
    minify: true,
  });
  const themeBootstrapCode = bootstrapBuild.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
  const themeHash = sha256Csp(themeBootstrapCode);
  assert.ok(
    scriptSrc.includes(themeHash),
    `vercel.json script-src missing current theme-bootstrap hash ${themeHash}`
  );

  // 2. Inline scripts in index.html (Service Worker registration)
  const indexScripts = getInlineScripts(fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8'));
  assert.equal(indexScripts.length, 1, 'index.html should contain only the SW registration inline script');
  const swRegHash = sha256Csp(indexScripts[0]);
  assert.ok(
    scriptSrc.includes(swRegHash),
    `vercel.json script-src missing index.html SW registration hash ${swRegHash}`
  );

  // 3. Inline script in public/offline.html
  const offlineScripts = getInlineScripts(fs.readFileSync(path.join(ROOT, 'public/offline.html'), 'utf8'));
  assert.equal(offlineScripts.length, 1, 'public/offline.html should contain 1 inline script');
  const offlineHash = sha256Csp(offlineScripts[0]);
  assert.ok(
    scriptSrc.includes(offlineHash),
    `vercel.json script-src missing public/offline.html hash ${offlineHash}`
  );
});
