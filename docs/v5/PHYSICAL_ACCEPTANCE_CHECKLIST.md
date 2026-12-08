# UNI SCHEDULE v5.0.0 — PHYSICAL iOS ACCEPTANCE CHECKLIST (GATE G5)

> **CRITICAL:** Chromium/Playwright E2E is **NOT** a substitute for physical iPhone acceptance. Safe Migration remains **`BLOCKED FOR PRODUCTION`** until every item below is physically verified on iPhone Safari + Standalone Home-Screen PWA.

## 1. Safe Migration & Backup v3 (Physical iPhone)
- [ ] Export Backup v3 JSON via **Завантажити JSON** on physical iOS Safari & Standalone PWA (verifies `V5-043` 10s deferred `URL.revokeObjectURL`).
- [ ] Export Backup v3 JSON via **iOS Share Sheet** (`navigator.share`) and **Копіювати JSON** fallback.
- [ ] Install fresh Home-Screen PWA icon (NEW), import exported JSON via file picker & paste (`Replace` and `Merge`), verify full restoration of group, attendance, notes, deadlines, academic completions, and push prefs.
- [ ] Confirm **zero flash** of `"Параметри сповіщень відновлено з резервної копії"` on normal Push users (`V5-047`), and confirm it appears ONLY after backup import until re-subscribed.
- [ ] On H01 restricted-viewport icon (if available), confirm `ViewportMigrationCard` stays mounted across rapid taps/focus and recovers after keyboard dismiss (`V5-046`).

## 2. PWA Update, Offline & Native Gestures (Physical iPhone)
- [ ] Fresh install -> offline cold launch -> verify `/manifest.json`, `/icons/*`, and all 5 lazy tabs load offline (`V5-042`).
- [ ] Forward update (`SW39 -> SW40` on staging) via Update Banner tap -> zero reload loops, `localStorage` preserved (`V5-039`).
- [ ] Swipe-to-dismiss on `ModalDrawer` and `PremiumSelect`: instant touch release (`<=16ms`, `V5-035`), zero phantom touch block, native feel preserved.
- [ ] Visual confirmation: Graphite Glass, Christmas Signature Edition, Final Winter Polish splash, and `44x44px` close button (`V5-038`) intact.
