import fs from 'node:fs'
import path from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { buildSync } from 'esbuild'

/** Use the exact runtime palette engine before the first body paint, without a network hop. */
function themeBootstrapPlugin(): Plugin {
  return {
    name: 'uni-schedule-theme-bootstrap',
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        const result = buildSync({
          entryPoints: [path.resolve(process.cwd(), 'src/themeBootstrap.ts')],
          bundle: true, write: false, format: 'iife', target: 'es2020', minify: true,
        })
        const script = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script')
        return html.replace('<!-- __UNI_THEME_BOOTSTRAP__ -->', `<script id="theme-bootstrap">${script}</script>`)
      },
    },
  }
}

/**
 * Injects all built Vite assets (JS/CSS chunks including lazy-loaded routes)
 * into `dist/sw.js` so cold offline start and never-opened tabs work 100% offline.
 */
function swPrecacheManifestPlugin(): Plugin {
  return {
    name: 'uni-schedule-sw-precache',
    apply: 'build',
    closeBundle() {
      const distDir = path.resolve(process.cwd(), 'dist')
      const assetsDir = path.join(distDir, 'assets')
      const swPath = path.join(distDir, 'sw.js')
      if (!fs.existsSync(swPath) || !fs.existsSync(assetsDir)) return

      const assetUrls = fs
        .readdirSync(assetsDir)
        .filter((file) => /\.(js|css|woff2?)$/i.test(file) || /^cozy-(room|santa)-.*\.webp$/i.test(file))
        .sort()
        .map((file) => `/assets/${file}`)

      // Keep unused seasonal icon experiments out of the published build.
      for (const icon of ['christmas-icon-192.png', 'christmas-icon-512.png', 'christmas-icon-maskable-512.png', 'christmas-apple-touch-icon.png']) {
        fs.rmSync(path.join(distDir, 'icons', icon), { force: true })
      }

      const swSource = fs.readFileSync(swPath, 'utf8')
      const marker = '/* __PRECACHE_MANIFEST__ */ []'
      if (!swSource.includes(marker)) return

      const updated = swSource.replace(marker, JSON.stringify(assetUrls))
      fs.writeFileSync(swPath, updated, 'utf8')
      fs.writeFileSync(
        path.join(distDir, 'precache-manifest.json'),
        JSON.stringify({ assets: assetUrls }, null, 2),
        'utf8'
      )
    },
  }
}

export default defineConfig({
  plugins: [themeBootstrapPlugin(), react(), swPrecacheManifestPlugin()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("node_modules/react-dom/") || id.includes("node_modules/react/")) {
            return "react-vendor";
          }
          if (id.includes("node_modules/framer-motion/")) {
            return "motion-vendor";
          }
        },
      },
    },
  },
})
