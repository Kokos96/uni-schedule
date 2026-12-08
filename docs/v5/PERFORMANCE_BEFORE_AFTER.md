# Wave 4 — Performance Before vs After

| Metric | Baseline (Wave 3 `f217b2e`) | Wave 4 (`e51187f`) | Delta |
| :--- | :---: | :---: | :---: |
| Entry JS (`index-*.js`) Raw | `578.07 kB` | **`395.56 kB`** | **`-182.51 kB` (`-31.6%`)** |
| Entry JS (`index-*.js`) Gzip | `171.36 kB` | **`115.28 kB`** | **`-56.08 kB` (`-32.7%`)** |
| Entry CSS (`index-*.css`) Raw | `81.19 kB` | **`74.48 kB`** | **`-6.71 kB` (`-8.3%`)** |
| Vite `>500 kB` Chunk Warnings | `1` | **`0`** | Resolved |
| Backend Cron Benchmark (`100` subs, SQLite 3) | `265` D1 stmts | `265` D1 stmts (`93.41 ms`) | `0` regression |
| Backend Cron Benchmark (`1,000` subs, SQLite 3) | `2,101` D1 stmts | `2,101` D1 stmts (`910.70 ms`) | `0` regression |
| Backend Cron Benchmark (`5,000` subs, SQLite 3) | `10,261` D1 stmts | `10,261` D1 stmts (`3,248.07 ms`) | `0` regression |
