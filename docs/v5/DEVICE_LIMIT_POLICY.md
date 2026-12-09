# UNI SCHEDULE v5.0.0 — DEVICE LIMIT POLICY (`V5-063`)

**OWNER DECISION REQUIRED** — Current numeric cap (`MAX_ACTIVE_DEVICES_PER_USER = 10`) is preserved unchanged in Wave 5B.2 pending Owner approval.

## 1. Current Technical Behavior (Wave 5B.2 — `92589fe`)

- **Scope:** Maximum `10` **active** (`revoked_at IS NULL`) devices **per single user account** (NOT a global limit on total Uni Schedule users!).
- **Atomic Enforcement:** `handleLinkDevice` (`workers/api/src/routes/authDevices.ts`) now executes a single-statement conditional `INSERT INTO user_devices ... SELECT ... WHERE (SELECT COUNT(*) FROM user_devices WHERE user_id = ? AND revoked_at IS NULL) < 10`, eliminating check-then-insert TOCTOU races.
- **Legacy Preservation:** Existing accounts with `>10` devices are **NEVER** auto-revoked or deleted; they simply cannot link device #11+ until revoking an old device.
- **Revoked Device Visibility:** `GET /api/push/subscriptions` filters out subscriptions belonging to revoked devices (`JOIN user_devices ud ON ud.id = ps.device_id AND ud.revoked_at IS NULL`).

## 2. Rationale for a Per-User Cap

- Prevents unbounded push-fanout amplification (1 compromised sync token linking 10,000 phantom devices to exhaust Worker Cron subrequest budgets).
- Bounds per-user `user_devices` and `push_subscriptions` storage growth.

## 3. Risks for Legitimate Students

- **PWA Reinstallations / iOS Safari Clearing:** A student who reinstalls the iOS PWA multiple times or switches between OLD/NEW PWA + laptop + tablet without revoking old entries could accumulate stale active device rows over 1–2 academic years.
- **Error UX:** Currently returns `400 DEVICE_LIMIT_EXCEEDED` instructing the student to revoke an old device in Settings.

## 4. Alternatives for Owner Decision

| Option | Description | Pros | Cons |
|---|---|---|---|
| **A (Recommended)** | Keep `MAX_ACTIVE_DEVICES_PER_USER = 10` (or raise to `15`) + add clear in-app Device Management UI prompt when limit is reached | Simple, predictable anti-abuse bound; zero surprise auto-revocations | Rare reinstall-heavy users must manually revoke old entries |
| **B** | Soft LRU eviction of devices inactive `>180 days` when linking #11 | Zero friction for reinstall-heavy students | Implicit revocation may surprise users with an old tablet |
| **C** | Rate-limit device linking (e.g., 5 links/day) with higher cap (`25`) | Eliminates reinstall friction while blocking rapid abuse | Slightly larger push fanout per account |

**Recommendation:** Approve **Option A** (`10` active devices/user) for v5.0.0, and optionally clean up orphaned `push_subscriptions` inside `handleRevokeDevice` in a future maintenance pass.
