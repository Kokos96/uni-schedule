# Wave 5B.3 — LNU Parser Integrity Report (`V5-022`)

- **Updated:** 2026-12-09
- **Commit:** `30a882e`
- **Fix:** `src/integrations/universities/lnu/lnuParser.ts:260-271` buffers metadata spans (`gr2_name`, `p_type_name`, `t_name`, `room_name`) preceding the first `p_name`/`wish_gr_2` and prepends them to the first lesson block, while preserving distinct parallel `p_name` + `wish_gr_2` blocks in the same slot.
- **Verification:** `20/20` parser & normalizer tests PASS (`w5b3ParserIntegrity.test.ts`, `lnuParser.test.ts`, `w3GroupBParserTzSw.test.ts`) + independent reviewer `e61900ca` (`VERIFIED_FIXED_LOCAL`).
- **Wave 5C / U59 Note:** Parser fix handles timetable HTML cells; faculty exam/credit calendar availability remains separate and deferred to Wave 5C (`U59`).
