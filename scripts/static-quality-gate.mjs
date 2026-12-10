#!/usr/bin/env node
/**
 * Strict zero-dependency static quality gate for Uni Schedule v5.0.0 (W1A-11 / V5-002 / V5-057).
 * Enforces zero unsafe DOM sinks, zero explicit `any`, zero `@ts-ignore`/`@ts-nocheck`,
 * zero `console.log` in production source (including `public/sw.js`),
 * and zero single-line OR multi-line SQL template interpolation in `workers/api/src`.
 *
 * NOTE: Static pattern checks supplement — never replace — manual security review and runtime tests.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = process.cwd();
const SCAN_DIRS = ['src', 'workers/api/src'];
const SCAN_FILES = ['public/sw.js'];
const CODE_EXTS = new Set(['.ts', '.tsx', '.js', '.mjs', '.cjs']);

const RULES = [
  { id: 'no-dangerously-set-inner-html', re: /dangerouslySetInnerHTML/ },
  { id: 'no-inner-html', re: /\.(?:inner|outer)HTML\b/ },
  { id: 'no-eval', re: /\beval\s*\(|new\s+Function\s*\(/ },
  { id: 'no-ts-suppression', re: /@ts-(?:ignore|nocheck)\b/ },
  { id: 'no-explicit-any', re: /:\s*any\b|\bas\s+any\b/ },
  { id: 'no-console-log', re: /\bconsole\.log\s*\(/ },
];

const SQL_VERB_RE = /\b(?:SELECT|INSERT|UPDATE|DELETE)\b/i;
const TEMPLATE_LITERAL_RE = /`([^`]*\$\{[^`]*)`/gs;

/** @param {string} relPath @param {string} content */
export function scanSourceContent(relPath, content) {
  const rel = relPath.replace(/\\/g, '/');
  const violations = [];
  const lines = content.split(/\r?\n/);

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    for (const rule of RULES) {
      if (rule.re.test(line)) {
        violations.push(`${rel}:${i + 1} [${rule.id}] ${line.trim().slice(0, 120)}`);
      }
    }
  }

  // V5-057: Scan BOTH single-line and multi-line template literals in workers/api/src for SQL interpolation.
  if (rel.startsWith('workers/api/src/')) {
    TEMPLATE_LITERAL_RE.lastIndex = 0;
    let match;
    while ((match = TEMPLATE_LITERAL_RE.exec(content)) !== null) {
      const body = match[1];
      if (!SQL_VERB_RE.test(body)) continue;
      const startLine = content.slice(0, match.index).split(/\r?\n/).length;
      const nearbyHeader = lines.slice(Math.max(0, startLine - 4), startLine).join('\n');
      // Allow ONLY explicitly audited static SQL clause joins annotated with `// sql-safe-clause`
      if (nearbyHeader.includes('sql-safe-clause')) {
        continue;
      }
      const snippet = body.replace(/\s+/g, ' ').trim().slice(0, 120);
      violations.push(`${rel}:${startLine} [no-sql-template-interp] ${snippet}`);
    }
  }

  return violations;
}

/** @param {string} dir @param {string[]} out @returns {string[]} */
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

export function runStaticQualityGate(rootDir = ROOT) {
  const targets = [];
  for (const relDir of SCAN_DIRS) {
    targets.push(...walk(path.join(rootDir, relDir)));
  }
  for (const relFile of SCAN_FILES) {
    const full = path.join(rootDir, relFile);
    if (fs.existsSync(full)) targets.push(full);
  }

  const violations = [];
  for (const file of targets) {
    const rel = path.relative(rootDir, file).replace(/\\/g, '/');
    const content = fs.readFileSync(file, 'utf-8');
    violations.push(...scanSourceContent(rel, content));
  }
  return { scannedFiles: targets.length, violations };
}

const isCliEntry = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isCliEntry) {
  const { scannedFiles, violations } = runStaticQualityGate(ROOT);
  if (violations.length > 0) {
    console.error(`Static quality gate FAILED (${violations.length} violation(s) across ${scannedFiles} files):`);
    for (const v of violations) console.error(`  - ${v}`);
    process.exit(1);
  }
  console.log(`Static quality gate PASS (${scannedFiles} production source files scanned, 0 violations).`);
}
