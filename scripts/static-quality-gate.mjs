#!/usr/bin/env node
/**
 * Strict zero-dependency static quality gate for Uni Schedule v5.0.0 (W1A-11 / V5-002).
 * Enforces zero unsafe DOM sinks, zero explicit `any`, zero `@ts-ignore`/`@ts-nocheck`,
 * zero `console.log` in production source, and zero SQL template interpolation in workers/api/src.
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const SCAN_DIRS = ['src', 'workers/api/src'];
const CODE_EXTS = new Set(['.ts', '.tsx', '.js', '.mjs', '.cjs']);

const RULES = [
  { id: 'no-dangerously-set-inner-html', re: /dangerouslySetInnerHTML/ },
  { id: 'no-inner-html', re: /\.(?:inner|outer)HTML\b/ },
  { id: 'no-eval', re: /\beval\s*\(|new\s+Function\s*\(/ },
  { id: 'no-ts-suppression', re: /@ts-(?:ignore|nocheck)\b/ },
  { id: 'no-explicit-any', re: /:\s*any\b|\bas\s+any\b/ },
  { id: 'no-console-log', re: /\bconsole\.log\s*\(/ },
];

const SQL_INTERP_RE = /(?:SELECT|INSERT|UPDATE|DELETE)\b.*\$\{/i;

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'dist') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (CODE_EXTS.has(path.extname(entry.name))) out.push(full);
  }
  return out;
}

const violations = [];
let scannedFiles = 0;

for (const relDir of SCAN_DIRS) {
  const files = walk(path.join(ROOT, relDir));
  for (const file of files) {
    scannedFiles += 1;
    const rel = path.relative(ROOT, file).replace(/\\/g, '/');
    const lines = fs.readFileSync(file, 'utf-8').split(/\r?\n/);
    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i];
      for (const rule of RULES) {
        if (rule.re.test(line)) {
          violations.push(`${rel}:${i + 1} [${rule.id}] ${line.trim().slice(0, 120)}`);
        }
      }
      if (rel.startsWith('workers/api/src/') && SQL_INTERP_RE.test(line)) {
        violations.push(`${rel}:${i + 1} [no-sql-template-interp] ${line.trim().slice(0, 120)}`);
      }
    }
  }
}

if (violations.length > 0) {
  console.error(`Static quality gate FAILED (${violations.length} violation(s) across ${scannedFiles} files):`);
  for (const v of violations) console.error(`  - ${v}`);
  process.exit(1);
}

console.log(`Static quality gate PASS (${scannedFiles} production source files scanned, 0 violations).`);
