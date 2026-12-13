import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

function digest(value: string | Buffer) {
  return createHash('sha256').update(value).digest('hex')
}

/** Use the same packer for the current UI and a verified, separately copied rollback UI. */
export function packageWorker(dir: string, template: string) {
  const read = (name: string) => fs.readFileSync(path.join(dir, name))
  const assets = fs.readdirSync(path.join(dir, 'assets'))
    .filter(file => /\.(js|css|woff2?)$/i.test(file) || /^cozy-(room|santa)-.*\.webp$/i.test(file))
    .sort().map(file => '/assets/' + file)
  const html = read('index.html').toString()
  const linked = [...html.matchAll(/(?:src|href)=["'](\/assets\/[^"'?#]+)/g)].map(m => m[1])
  if (!linked.some(url => url.endsWith('.js')) || linked.some(url => !assets.includes(url))) {
    throw Error('Missing entry or HTML asset outside precache')
  }
  JSON.parse(read('manifest.json').toString())
  const hashes: Record<string, string> = {}
  for (const url of ['/index.html', '/offline.html', '/manifest.json', ...assets]) {
    const bytes = read(url)
    if (!bytes.length) throw Error('Empty precache file ' + url)
    hashes[url] = digest(bytes)
  }
  hashes['/'] = hashes['/index.html']
  const revision = 'v39-' + digest(JSON.stringify([template, hashes]))
  let worker = template
  for (const [marker, value] of [
    ["const CACHE_VERSION = 'v39';", "const CACHE_VERSION = '" + revision + "';"],
    ['/* __PRECACHE_MANIFEST__ */ []', JSON.stringify(assets)],
    ['/* __PRECACHE_HASHES__ */ {}', JSON.stringify(hashes)],
  ]) {
    if (worker.split(marker).length !== 2) throw Error('Missing or ambiguous worker marker ' + marker)
    worker = worker.replace(marker, () => value)
  }
  fs.writeFileSync(path.join(dir, 'sw.js'), worker)
  fs.writeFileSync(path.join(dir, 'precache-manifest.json'), JSON.stringify({ revision, assets, hashes }, null, 2))
  return revision
}
