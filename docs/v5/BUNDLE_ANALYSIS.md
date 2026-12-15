# Wave5B.5 final local evidence — 2026-12-13

| Artifact | Entry bytes / gzip9 | Total JS | CSS bytes / gzip9 | Cold / warm / offline median ms |
|---|---:|---:|---:|---:|
| A | 555669 / 156145 | 1110921 | 81346 / 16027 | 610.5 / 496.7 / 501.8 |
| B | 413033 / 116462 | 1159812 | 81423 / 16320 | 604.0 / 480.3 / 475.2 |
| C | 389223 / 105289 | 1156143 | 78122 / 15929 | 599.3 / 496.7 / 461.1 |
| D | 390649 / 105745 | 1157137 | 78003 / 15891 | 673.3 / 528.9 / 510.0 |

BytesUTF8/gzip9; totalprecache/FCP/requests inperformance-comparison-final.json. Vite5rawunitdifferenceexplicitinreport.

FullcurrentOwnerGate: [WAVE5B5_REPORT.md](WAVE5B5_REPORT.md); [independentreview](INDEPENDENT_WAVE5B5_REVIEW.md). Oldercontentbelowhistorical, notcurrentstatus.

---

# Wave 4 — Vite Production Bundle Analysis

- **Build Tool:** `vite v5.4.21` (`tsc --noEmit && vite build`)
- **Chunks Generated (`dist/assets/`):**

| Chunk | Size (Raw) | Size (Gzip) | Loading Strategy |
| :--- | :---: | :---: | :--- |
| `index-*.js` (Entry) | **`395.56 kB`** | **`115.28 kB`** | Eager (down from `578.07 kB` / `171.36 kB` gz) |
| `react-vendor-*.js` | `133.94 kB` | `43.13 kB` | Vendor chunk (unchanged) |
| `motion-vendor-*.js` | `129.18 kB` | `43.14 kB` | Vendor chunk (unchanged) |
| `index-*.css` | **`74.48 kB`** | **`14.98 kB`** | Eager (down from `81.19 kB` / `16.16 kB` gz) |
| `SettingsView-*.js` | `168.47 kB` | `44.39 kB` | Lazy (Settings tab + Backup v3) |
| `StatsView-*.js` | `39.12 kB` | `11.76 kB` | Lazy (Stats tab) |
| `DirectoryView-*.js` | `31.33 kB` | `8.94 kB` | Lazy (Directory tab) |
| `UniversitySelectorCard-*.js` | `30.29 kB` | `10.15 kB` | Lazy (Settings / Onboarding) |
| `releases-*.js` | `20.73 kB` | `8.60 kB` | Lazy (Hydrated post-mount) |
| `LessonNotesDrawer-*.js` | `19.45 kB` | `5.85 kB` | Lazy (On note tap) |
| `DeadlinesView-*.js` | `17.92 kB` | `6.31 kB` | Lazy (Deadlines tab) |
| `WeekGrid-*.js` | `15.18 kB` | `5.13 kB` | Lazy (Desktop week grid) |
| `registry-*.js` (`lnuAdapter` + `lnuParser`) | `12.06 kB` | `5.00 kB` | Lazy (On async sync/history) |
| `DesktopWinterFrame-*.js` + `.css` | `9.40 kB` + `6.71 kB` | `4.03 kB` + `1.43 kB` | Lazy (`>= 1024px` winter only) |
| `WhatsNewModal-*.js` / `UpdateHistoryModal-*.js` | `8.45 kB` / `3.79 kB` | `2.97 kB` / `1.44 kB` | Lazy (On modal open) |
| `AcademicEventDrawer-*.js` / `AcademicSessionSheet-*.js` | `7.27 kB` / `3.09 kB` | `2.97 kB` / `1.52 kB` | Lazy (On event/session tap) |
| `ModalDrawer-*.js` + `useBottomSheetSwipe-*.js` | `5.55 kB` + `4.73 kB` | `2.36 kB` + `1.95 kB` | Lazy shared modal core |
| `HistoricalAttendanceSection-*.js` | `5.48 kB` | `2.18 kB` | Lazy (Past dates with orphans only) |
| `SnowfallLayer-*.js` / `CozyWinterScene-*.js` | `5.20 kB` / `4.64 kB` | `2.24 kB` / `2.35 kB` | Lazy (Winter season only) |
| `FirstLaunchOnboarding-*.js` | `2.09 kB` | `1.22 kB` | Lazy (Unconfigured first launch only) |
