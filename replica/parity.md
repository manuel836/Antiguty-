# Parity Report — IronLedger

Date: 2026-12-30
Source: `python3 .agents/skills/replica-diff/parity.py replica/features.csv --markdown`

## Overall Verdict

- **Offline-first Athlete & Coaching PWA + Public SEO**: **100% functional** across `workout`, `exercises`, `settings`, `analytics`, `muscles`, `limitations`, `programs`, `data`, `seo`, `coaching`, and `nutrition`, with **0 open S1/S2 bugs** (`replica/bugs.md`).
- **Cloud Sync (`must` parity gate)**: **Partial (50.0%)** — DDL + RLS `0000` SQL, Drizzle schema, and idempotent client `drainOutboxWithTransport` engine are built and tested; live Supabase Auth + multi-device cloud sync is intentionally deferred to the final project milestone per user decision.
- **Scorecard Verdict**: `not shippable` for multi-device cloud accounts until live Supabase Auth + RLS integration test (`AUTH-N1`) runs; **ready for local offline-first athlete & coaching beta**.

## Feature Parity Score

`Parity: 97.1 / 100` (`features 97.1`, 20 counted, must-haves 12 of 13 done)

### By area, weakest first
- `backend`: 50.0 (1 feature — `must`, partial; Supabase deferred to final step)
- `workout`: 100.0 (6 features)
- `exercises`: 100.0 (1 feature)
- `settings`: 100.0 (1 feature)
- `analytics`: 100.0 (3 features)
- `muscles`: 100.0 (1 feature)
- `limitations`: 100.0 (1 feature)
- `programs`: 100.0 (1 feature)
- `data`: 100.0 (2 features)
- `seo`: 100.0 (1 feature)
- `coaching`: 100.0 (1 feature)
- `nutrition`: 100.0 (1 feature)

### Missing, in build order
- `[must] backend`: PostgreSQL + Supabase Auth + RLS + real `syncOutbox` reconciliation — `partial` (final milestone).

### Left out on purpose (not scored)
- Native Apple Watch / Wear OS companion app (out of scope for Fase 1 web PWA)
- Public social feed and video sharing (out of scope for Fase 1)
- Native barcode nutrition scanner (out of scope for Fase 1)
- Voice/video chat with telestration (out of scope for Fase 1)
- Cloud LLM conversational coach requiring paid API keys (out of scope for Fase 1)

### Added differentiators (`original=no`, not scored)
- Full offline-first web PWA logger for self-coached athletes (not coach-only web)
- Unpaywalled core progression analytics (`e1RM`, *Net Progression*, 2D muscle map) and full history ownership

## Flow & Behaviour Diff (`F01..F10`)

| Flow | Target Clicks (`recon.md`) | IronLedger Actual Clicks | Behaviour Advantage / Note |
| --- | --- | --- | --- |
| `F01` Confirm set with autofill & timer | 2 | 2 (tap set `#` → tap `Guardar`) | Non-destructive autofill, synchronous double-click lock (`BUG-001`), drift-free wall-clock timer |
| `F02` Start offline session | 1 | 1 (`Sesión vacía` or template button) | Survives airplane mode reload via Serwist + IndexedDB (`INV-01`) |
| `F03` View progression & e1RM | 2 | 2 (`Progresión` tab or post-session link) | Unpaywalled Recharts SVG + `sr-only` table + `INV-05` 12-rep cap |
| `F04` Review weekly muscle stimulus | 2 | 2 (`Progresión` → `Mapa muscular 2D`) | `1.0`/`0.5` weighting, deduplicated sessions, keyboard-accessible SVG flip |
| `F05` Limitation warning & Smart Swap | 2 | 2 (`Cambiar ejercicio` → pick safe swap) | Non-blocking, `avoid` hidden by default, `coverage_unknown` flagged (`INV-06`) |
| `F06` Clone periodized program | 3 | 2 (`Programas` → `Clonar programa`) | Deep UUID clone; edits/deletes never alter historical sessions (`INV-02`) |
| `F07` Import Strong/Hevy CSV (`kg`) | 3 | 3 (`Ajustes` → upload CSV → `Confirmar`) | 200-row `lb→kg` preview, null semantics (`INV-04`), full JSON/CSV export |
| `F08` Bodyweight EMA, macros & safety assessment | 3 | 2–3 (`Peso y Macros` → save / `Configurar plan`) | EMA trendline (`alpha=0.2`), 4/4/9 macros, 12+12 safety survey, Spanish SCOFF, BMI `<18.5`/`<20` guards, number-free portions mode |
| `F09` Session readiness & weighted calisthenics | 2 | 2 (expand readiness → save; log `Lastre`) | 1–5 sleep/energy/soreness score, reflection notes (`≤600`), `added_bodyweight_kg` + bodyweight snapshot e1RM |
| `F10` Offline coaching desk (`INV-02`) | 3 | 2 (`Coaching` → `Asignar copia`) | Local athlete roster, independent cloned programs (`INV-02`), check-ins, and coach feedback |
