import fs from 'node:fs';
import assert from 'node:assert/strict';
// Guard the exact upstream D1 excerpt used by cross-runtime frontend tests.
const upstream = fs.readFileSync('workers/api/node_modules/@cloudflare/workers-types/index.d.ts', 'utf8');
const start = upstream.indexOf('interface D1Meta {');
const end = upstream.indexOf('// `Disposable`', start);
assert.ok(start >= 0 && end > start, 'Pinned Cloudflare D1 declaration boundaries changed');
const header = '// D1-only excerpt of the pinned Cloudflare worker types; avoids replacing browser DOM globals.\n// Must match the installed package verbatim (validated by test-types check).\n';
assert.equal(fs.readFileSync('tests/types/cloudflare.d.ts', 'utf8'), header + upstream.slice(start, end), 'Regenerate exact D1 test types from pinned Worker package; do not weaken signatures');
