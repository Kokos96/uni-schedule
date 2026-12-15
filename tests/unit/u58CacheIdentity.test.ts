import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { packageWorker } from '../../scripts/packageWorker'

test('V5-042 immutable cache identity covers shell, manifest, lazy assets and worker policy', () => {
  const dir = mkdtempSync(join(tmpdir(), 'u58-cache-'))
  const put = (key: string, value: string) => writeFileSync(join(dir, key), value)
  const template = readFileSync('public/sw.js', 'utf8')
  mkdirSync(join(dir, 'assets'))
  put('index.html', '<script src="/assets/main.js"></script>')
  put('offline.html', 'offline')
  put('manifest.json', '{}')
  put('assets/main.js', 'main')
  put('assets/lazy.js', 'lazy')
  const current = () => packageWorker(dir, template)
  const first = current()
  assert.match(first, /^v42-[a-f0-9]{64}$/)
  assert.equal(current(), first)
  const ids = new Set([first, packageWorker(dir, template + '\n// next policy')])
  for (const [file, content] of [
    ['assets/lazy.js', 'changed'], ['manifest.json', '{"name":"test"}'],
    ['index.html', '<script src="/assets/main.js"></script>new'], ['offline.html', 'fallback'],
  ]) {
    put(file, content)
    ids.add(current())
  }
  assert.equal(ids.size, 6)
  assert.throws(() => packageWorker(dir, readFileSync(join(dir, 'sw.js'), 'utf8')), /marker/)
  put('index.html', '<script src="/assets/missing.js"></script>')
  assert.throws(current, /Missing entry/)
})
