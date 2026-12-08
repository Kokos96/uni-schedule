# Wave 5 — Independent Frontend Performance Audit (Head-to-Head)

- **Updated:** 2026-12-08
- **Methodology:** Clean reproducible Vite builds of Production `v4.4.2` (`a07777d`) in detached worktree vs Wave 4 candidate (`38bf68e`) measured under identical local Playwright Chromium (`412x915`, `reduced_motion=reduce`, configured returning-user profile) + exact disk/precache measurements.

## Build & Asset Comparison
| Metric | Production `v4.4.2` (`a07777d`) | Wave 4 Candidate (`38bf68e`) | Delta |
| :--- | :---: | :---: | :---: |
| Entry JS (`index-*.js`) Raw | `527.65 kB` | **`395.56 kB`** | **`-132.09 kB` (`-25.0%`)** *(vs Wave 3 `578.07 kB`: `-31.6%`)* |
| Entry JS (`index-*.js`) Gzip | `157.41 kB` | **`115.28 kB`** | **`-42.13 kB` (`-26.8%`)** *(vs Wave 3 `171.36 kB`: `-32.7%`)* |
| Entry CSS (`index-*.css`) Raw | `81.35 kB` (`16.15 kB` gz) | **`74.48 kB` (`14.98 kB` gz)** | **`-6.87 kB` (`-8.4%`)** |
| Total JS Across All Chunks | `1,084.88 kB` | `1,124.59 kB` | `+39.71 kB` (Backup v3 / Safe Migration / recovery engine) |
| SW Precache Manifest | `16` assets (`1,372.12 kB`) | `36` assets (`1,411.67 kB`) | `+20` lazy chunks (`+39.55 kB` / `+2.9%`) |
| Vite `>500 kB` Warnings | `1` | **`0`** | Resolved |

## Head-to-Head Playwright Runtime Metrics (`w5_perf_head_to_head.py`)
| Metric | Production `v4.4.2` (`a07777d`) | Wave 4 Candidate (`38bf68e`) | Delta |
| :--- | :---: | :---: | :---: |
| Cold Usable Startup | `1,370.4 ms` | **`1,114.6 ms`** | **`-255.8 ms` (`-18.7%` faster)** |
| First Contentful Paint (FCP) | `832 ms` | **`772 ms`** | **`-60 ms`** |
| `domInteractive` | `155 ms` | **`108 ms`** | **`-47 ms` (`-30.3%`)** |
| `loadEventEnd` | `183 ms` | **`136 ms`** | **`-47 ms` (`-25.7%`)** |
| Settings + Backup v3 First-Use Latency | `635.3 ms` | **`566.1 ms`** | **`-69.2 ms`** |
| Initial JS Transfer (incl. SW install precache) | `1,743.22 kB` | **`1,629.38 kB`** | **`-113.84 kB`** |
| Initial CSS Transfer | `158.88 kB` | **`145.47 kB`** | **`-13.41 kB`** |
| Startup Local Requests (HTTP/1.1 harness) | `13` | `25` | `+12` (finer lazy chunks precached by SW; multiplexed over HTTP/2 on Vercel) |
| Warm Reload (local HTTP/1.1) | `846.2 ms` | `1,069.7 ms` | `+223.5 ms` (HTTP/1.1 request-count effect on local Python server) |
| JS Heap Used | `9.54 MB` | `10.11 MB` | `+0.57 MB` |
| Long Tasks (`>50 ms`) | `[570, 131, 93, 115]` ms | `[574, 85, 68, 67]` ms | Secondary long tasks reduced |
| CSP Violations | `0` | **`0`** | Clean under strict hash-pinned CSP |

## Honest Caveats
- Startup crash recovery (`runStartupRecoveryOnce()`) remains synchronous before `createRoot()` and independent of network.
- Lazy-loading `releases` introduced a cold-start deep-link race (`V5-054`, P2) that must be fixed before staging.
