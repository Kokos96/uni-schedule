# UNI SCHEDULE v5.0.0 — REMAINING ACADEMIC SOURCES & QUARANTINE TRIAGE (`U59_QUARANTINE_TRIAGE.md`)

- **Date:** `2026-12-15`
- **Provenance Artifact:** `/home/kostia/.cache/uni-u59-e6186eb/dry.json` (`121` archive documents inspected, `10` Word97 `.doc` files)
- **Status:** **TRIAGED — ZERO INVENTED DATA, ZERO PRODUCTION IMPORT**

---

## 1. Separation: Confirmed vs Quarantined Records

| Category | Count | Source Scope | Eligibility for v5.0.0 Import |
|---|---:|---|---|
| **Validated & Confirmed New Events** | **423** | `8` `.doc` files (`2` `parsed` + `6` `partial`, `1007`: +285 exams / +136 credits; `1006`: +2 exams) | **READY** (pending owner backfill authorization) |
| **Quarantined Course-Only `.doc` Files (`review`)** | **2 files (`41` rejected rows)** | `1007` (Faculty of Foreign Languages) | **HOLD IN QUARANTINE** (no explicit group codes in source!) |
| **Quarantined Ambiguous Cells (`partial` docs)** | **64 cells** | Across `6` `partial` `.doc` files (`1006`: `1`, `1007`: `63`) | **HOLD IN QUARANTINE** (ambiguous dates/times/group labels) |
| **Total Quarantined / Rejected Cells** | **105** | `41 + 64 = 105` | **0 auto-promoted** (prevents fabricating academic dates) |

---

## 2. Exact Breakdown of All 10 Word97 `.doc` Documents

| Faculty | File | Status | Validated | Rejected | Triage Reason & Required Owner Action |
|---|---|---|---:|---:|---|
| `1007` | `1-kurs.doc` | `parsed` | `64` | `0` | Clean — ready for authorized backfill. |
| `1007` | `2-kurs.doc` | `parsed` | `66` | `0` | Clean — ready for authorized backfill. |
| `1007` | `3-kurs.doc` | `partial` | `71` | `5` | `71` confirmed; `5` cells missing unambiguous date/group → keep `5` quarantined. |
| `1007` | `4-kurs.doc` | `partial` | `61` | `2` | `61` confirmed; `2` cells ambiguous → keep `2` quarantined. |
| `1007` | `5-kurs.doc` | `partial` | `23` | `3` | `23` confirmed; `3` cells ambiguous → keep `3` quarantined. |
| `1007` | `Hrafik_zal_anhl-nimfrants-ispan.-zyma_2026-1.doc` | `partial` | `108` | `30` | `108` confirmed; `30` cells ambiguous/merged-cell layout → keep `30` quarantined. |
| `1007` | `Hrafik-zal-perekl.-zyma_2026.doc` | `partial` | `28` | `23` | `28` confirmed; `23` cells ambiguous → keep `23` quarantined. |
| `1006` | `ispyty-zyma-26-6-kurs.doc` | `partial` | `2` | `1` | `2` confirmed; `1` cell ambiguous → keep `1` quarantined. |
| `1007` | **`Hrafik-zal-klasyky-zyma_2026.doc`** | **`review`** | **`0`** | **`17`** | **Course-only schedule (no explicit group codes).** Cannot safely assign to specific groups without official faculty mapping. |
| `1007` | **`Hrafik-zal-mizhkult.-zyma_2026.doc`** | **`review`** | **`0`** | **`24`** | **Course-only schedule (no explicit group codes).** Cannot safely assign to specific groups without official faculty mapping. |

---

## 3. Recommendation for Owner Decision (`OWNER_DECISION_CARDS.md` #5)
- **Recommended Option A:** Authorize importing ONLY the **423 validated events** at RC/Production cutover; keep the 2 course-only `.doc` files (`41` rows) and `64` ambiguous cells quarantined until manual dean's-office confirmation. Zero fabricated dates or guessed group assignments.
