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
  assert.match(first, /^v48-[a-f0-9]{64}$/)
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

test('QA HTML requests opt out of toolbar injection without relaxing integrity', async () => {
  const { runInNewContext } = await import('node:vm')
  const source = readFileSync('public/sw.js', 'utf8')
  const body = source.slice(source.indexOf('async function fetchAndCacheStrict'), source.indexOf("self.addEventListener('install'"))
  for (const [origin, url, skip] of [
    ['https://uni-schedule-staging-qa.vercel.app', '/', true],
    ['https://uni-schedule-staging-qa.vercel.app', '/index.html', true],
    ['https://uni-schedule-staging-qa.vercel.app', '/offline.html', true],
    ['https://uni-schedule-staging-qa.vercel.app', '/assets/app.js', false],
    ['https://uni-schedule-opal.vercel.app', '/', false],
  ] as const) {
    let called = false
    const task = runInNewContext(body + '\nfetchAndCacheStrict({}, url)', {
      url, self: { location: { origin } }, BUILD_HASHES: { [url]: 'invalid' },
      crypto: globalThis.crypto,
      fetch: async (_: string, options: RequestInit) => {
        called = true
        assert.equal(new Headers(options.headers).has('x-vercel-skip-toolbar'), skip)
        return new Response('unexpected HTML')
      },
    })
    await assert.rejects(task, /failed integrity/)
    assert.ok(called)
  }
})
