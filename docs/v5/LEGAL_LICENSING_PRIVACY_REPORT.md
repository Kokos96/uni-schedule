# UNI SCHEDULE v5.0.0 — AUTHORSHIP, LICENSING, PRIVACY & LEGAL READINESS REPORT

- **Date:** `2026-12-15`
- **Disclaimer:** This is a technical pre-release inventory, **NOT formal legal advice** and **NOT a guarantee of full legal/regulatory compliance**. No project license or binding legal policy has been selected on behalf of the owner.

---

## 1. Project Authorship & Licensing Status

- **Repository Authorship (`git shortlog -sne HEAD`):** `100%` single-author codebase (`Kokos96` / `Kostia Chornuy`, `193` commits).
- **Current Project License:** **NONE / UNLICENSED** (`private: true` in `package.json` and `workers/api/package.json`, no `LICENSE` file in root) → defaults to **All Rights Reserved** copyright by the author.
- **Owner Decision Required:** Keep private/proprietary (`All Rights Reserved`) OR add an explicit open-source license (e.g., `MIT` or `Apache-2.0`) before making the repository public.

---

## 2. Third-Party Dependency, Font & Asset Licenses

Full inventory in [`THIRD_PARTY_NOTICES.md`](../../THIRD_PARTY_NOTICES.md).

| Category | Packages / Assets | License | Production Bundle Risk |
|---|---|---|---|
| **Runtime Frontend Dependencies** | `react`, `react-dom`, `framer-motion`, `@phosphor-icons/react`, `clsx`, `tailwind-merge` | **MIT** (100% permissive) | **LOW** — zero GPL/AGPL/LGPL in shipped JS. |
| **Runtime Backend (Cloudflare Worker)** | Zero third-party runtime npm packages (`workers/api/package.json` has `devDependencies` only; uses native Web Crypto / D1 APIs) | First-party only | **LOW** — zero third-party runtime license obligations. |
| **Build / Dev-Only Copyleft** | `lightningcss` (`MPL-2.0`, Vite 8 CSS minifier); `@img/sharp-libvips-*` (`LGPL-3.0-or-later`, optional transitive dep of `wrangler`) | `MPL-2.0` / `LGPL-3.0-or-later` | **LOW** — dev/build tooling only, NOT distributed to end users. |
| **Web Fonts (Google Fonts)** | `Inter`, `Literata`, `JetBrains Mono` | **SIL Open Font License 1.1 (OFL-1.1)** | **LOW** — free web embedding permitted (commercial & non-commercial). |
| **Icons & Winter Illustrations** | `public/icons/*.png`, `src/assets/cozy-room.webp`, `src/assets/cozy-santa.webp` | **OWNER VERIFICATION REQUIRED** | Confirm original authorship / commercial-use rights of generated/custom artwork before public distribution; unused `christmas-*.png` icons are stripped from `dist/`. |

---

## 3. Academic Data Provenance & LNU Terms

- **Sources:** Publicly published LNU schedule endpoints (`dekanat.lnu.edu.ua`) and official faculty session documents (`*.lnu.edu.ua`).
- **Affiliation & Copyright Risk:** Uni Schedule is an **independent, unofficial student utility** — NOT an official LNU product.
- **Required Mitigations:**
  1. Display an explicit **non-affiliation disclaimer** ("Неофіційний студентський застосунок; офіційним джерелом є сайт ЛНУ ім. Івана Франка") in About / Terms.
  2. Never use official LNU trademarked coat-of-arms/logos without permission.
  3. Preserve source URL attribution (`sourceUrl`) and avoid aggressive scraping (protected by 6h/24h D1 caching + operator-only offline `.doc` import + `LIMIT 3` daily freshness probe).

---

## 4. Privacy Policy, Terms of Use, Retention & Deletion Readiness

| Area | Current Technical Reality | Pre-Release Action Needed |
|---|---|---|
| **Data Collected (Server / D1)** | Anonymous `user_id` UUID, `device_name`, SHA-256 peppered `syncToken` hash (raw token never stored), selected university/faculty/group/subgroup/electives profile, attendance status records, academic completion marks, Web Push subscription endpoint/keys (if opted in), ephemeral IP rate-limit bucket (60s–900s). **No name, email, phone, or student ID collected.** | Publish concise Ukrainian **Privacy Policy** & **Terms of Use** link in Settings/Footer before public launch. |
| **Data Stored Locally Only** | Lesson notes (`uni_schedule_notes_v1`), deadlines (`uni_schedule_deadlines_v1`), cached schedules/academic events (`v2`), theme/UI settings. | Clearly disclose local-only vs synced categories. |
| **Data Retention** | Operational tables pruned automatically by `pruneOperationalTables()` (`rate_limit_buckets`, `notification_logs`, `schedule_sync_logs`, `academic_notification_deliveries`, expired `notification_delivery_queue`). User profiles/attendance/completions retained until user deletes/revokes. | Document retention periods in Privacy Policy. |
| **User Data Deletion** | Pending owner decision on **`V5-037`** (device-local wipe vs explicit account-wide deletion). | Do NOT claim full GDPR/account-wide deletion until `V5-037` contract is finalized and implemented. |

---

## 5. Platform Terms of Service (`$0/month` Free Tier)

- **Vercel Hobby Plan (`vercel.com/legal/terms`, `vercel.com/docs/plans/hobby`):** **Strictly non-commercial use ONLY.** Any ads, paid tiers, donations tied to access, or institutional commercial contract violates Hobby terms and requires **Vercel Pro (`$20/mo`)** or migration to Cloudflare Pages Free.
- **Cloudflare Workers & D1 Free (`cloudflare.com/terms`):** Permitted for general apps within Free Tier quotas (`100k req/day`, `5M D1 reads/day`, `100k D1 writes/day`, `500 MB DB`). Do NOT attempt to circumvent quotas with multiple free accounts.
