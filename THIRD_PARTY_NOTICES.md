# Third-Party Notices — Uni Schedule v5.0.0-rc.1

Updated: `2026-12-15`

Own first-party source code and original materials of **Uni Schedule** are proprietary:
`Copyright © 2026 Костянтин Чорний (K96 Labs). All rights reserved.` (see [`LICENSE`](./LICENSE)).

All third-party open-source libraries and fonts listed below remain governed strictly by their respective original licenses.

## Runtime Frontend Dependencies (Shipped in Client Bundle)
- **React** (`react`, `react-dom`) — MIT License — Meta Platforms, Inc. and affiliates
- **Framer Motion** (`framer-motion`) — MIT License — Framer B.V.
- **Phosphor Icons React** (`@phosphor-icons/react`) — MIT License — Phosphor Icons
- **clsx** (`clsx`) — MIT License — Luke Edwards
- **tailwind-merge** (`tailwind-merge`) — MIT License — Dany Castillo

## Runtime Backend Dependencies (`workers/api`)
- None (zero third-party runtime npm dependencies; uses Cloudflare Workers Web Standards & D1 bindings).

## Web Fonts (Loaded via Google Fonts)
- **Inter** — SIL Open Font License 1.1 — Rasmus Andersson
- **Literata** — SIL Open Font License 1.1 — TypeTogether
- **JetBrains Mono** — SIL Open Font License 1.1 — JetBrains s.r.o.

## Development & Build Tooling (Not Distributed in Production Runtime)
- **Vite** (`vite`, `@vitejs/plugin-react`) — MIT License
- **TypeScript** (`typescript`) — Apache-2.0 License
- **Tailwind CSS** (`tailwindcss`, `postcss`, `autoprefixer`) — MIT License
- **Cloudflare Wrangler** (`wrangler`, `@cloudflare/workers-types`) — MIT OR Apache-2.0 License
- **tsx / esbuild** (`tsx`, `esbuild`) — MIT License
- **LightningCSS** (`lightningcss`, transitive via Vite 8) — MPL-2.0 License (build-time CSS minification only)
- **sharp / libvips** (`@img/sharp-libvips-*`, optional transitive via Wrangler) — Apache-2.0 / LGPL-3.0-or-later (local CLI tooling only)

## Visual Assets Requiring Owner Rights Confirmation Before Public Publication

The following binary visual assets are present in the repository without an embedded third-party license file. The project owner must confirm original authorship or valid usage rights before public distribution:

| Asset Path | Usage | Status |
| --- | --- | --- |
| `public/icons/icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `icon-1024.png` | PWA app icons | Owner confirmation required |
| `public/icons/apple-touch-icon.png`, `favicon-32x32.png`, `favicon.ico` | Browser / iOS Home Screen icons | Owner confirmation required |
| `src/assets/cozy-room.webp`, `src/assets/cozy-santa.webp` | Winter seasonal theme illustrations | Owner confirmation required |
