# Uni Schedule v5.0.0 — Physical iPhone / Android / Desktop Acceptance Checklist

- **Updated:** 2026-12-08
- **Safe Migration Status:** **`BLOCKED FOR PRODUCTION`** until every P0/P1 item below passes on physical hardware (Chromium/WebKit emulation is NOT physical iPhone acceptance).

## 1. Safe Migration / Backup v3 (iPhone Safari + Installed PWA + Android Chrome + Desktop)
- [ ] Export Backup v3 from OLD installation (verify file download / Web Share Sheet on iOS Safari & Standalone PWA; verify **zero** tokens/secrets in JSON).
- [ ] Import **Replace** on fresh NEW installation: verify profile, attendance, academic completions, notes, deadlines, settings, electives, tracks, and notification preferences — **AND verify old optional settings do NOT leak after `V5-048` fix**.
- [ ] Import **Merge** with legacy v1 undated attendance: verify dated local attendance wins (**after `V5-044` fix**).
- [ ] Simulate interrupted import & recovery journal rollback (both happy path and failed-rollback safe mode **after `V5-052` fix**).
- [ ] Verify offline import -> reconnect -> sync convergence without duplicate/resurrected records.
- [ ] Verify "Clear All" wipes attendance, notes, deadlines, AND academic completions in UI & backend (**after `V5-037` fix**).
- [ ] Verify push re-enrollment banner appears ONLY when prefs enabled + not subscribed + restored from backup.

## 2. Native Gestures, Visual & PWA Acceptance (Physical iPhone)
- [ ] Direct-manipulation swipe-to-dismiss on all bottom sheets (no scroll conflict, no ghost click).
- [ ] Winter splash (`ChristmasMagicSplash`), Desktop B (`>=700px`), classic light/dark theme switching, and reduced motion.
- [ ] Cold offline launch in Airplane Mode (all 5 tabs + Backup v3 accessible offline).
- [ ] SW update banner safe-area positioning (Dynamic Island / notch) and explicit user-triggered update without unsolicited reload.
