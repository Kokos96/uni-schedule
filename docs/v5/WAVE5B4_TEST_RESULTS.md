# UNI SCHEDULE v5.0.0 — WAVE 5B.4 TEST RESULTS

## 1. Main Branch `v5/wave5b4-security-ci-toolchain` @ `da8c8534dd1d91e3cea16d636794f5157c283112`
- `npm ci` (root & `workers/api`): **PASS** (clean install, local `tsx v4.23.15`)
- `npm run typecheck`: **PASS**
- `npm run typecheck:tests`: **PASS**
- `npm run typecheck:api`: **PASS**
- `npm run lint:static`: **PASS** (`148` production source files incl. `public/sw.js`, `0` violations)
- `npm run test:unit`: **300/300 PASS** (54 suites; +6 new Wave 5B.4 tests)
- `npm run test:api`: **88/88 PASS** (28 suites)
- **Combined Total:** **388/388 PASS** (baseline was 382/382)
- `npm run build`: **PASS** (`index-CaqBWEDY.js`: `401.63 kB` raw / `117.30 kB` gzip)
- `git diff --check`: **PASS**

## 2. Isolated Backend Candidate `v5/toolchain-backend-wrangler` @ `9bb532d`
- `npm ci`: **PASS** | `npm audit`: **0/0 advisories** (down from 6 high)
- `typecheck`: **PASS** | Backend tests: **88/88 PASS** | `wrangler deploy --dry-run`: **PASS** (`361.94 KiB` / `69.85 KiB` gz)

## 3. Isolated Frontend Candidate `v5/toolchain-frontend-vite8` @ `29a4eee`
- `npm ci`: **PASS** | `npm audit`: **0/0 advisories** (down from 2: 1 high, 1 moderate)
- `typecheck` + `typecheck:tests` + `lint:static`: **PASS**
- Frontend unit tests: **300/300 PASS**
- Rolldown `vite build`: **PASS in `2.00s`** (vs `9.44s`–`19.49s` on Vite 5!)
- Main JS `index-CaZdZaCt.js`: **`389.22 kB` raw / `106.82 kB` gzip** (`-12.41 kB` raw / `-10.48 kB` gzip smaller!)
- SW precache manifest injection: **PASS** | Both `dist/index.html` inline script SHA-256 hashes match `vercel.json` CSP: **PASS**

## 4. Updated Contingency Hotfix `hotfix/v4.4.3-academic-2027` @ `b25c37c96575b677b0d26c6544d71150af0c3436`
- Parent `480868380ad73c6dad6383765b060ac95e6e787a` preserved; minimal 17-line `V5-017` empty-window gap guard added.
- `tsc --noEmit` (FE + BE): **PASS** | Academic & winter cache tests: **7/7 PASS**.
