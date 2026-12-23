# Bug Log — IronLedger

Format follows `.agents/skills/replica-test/bug-report.md`. Open S1: **0**. Open S2: **0**.

### BUG-001: Rapid double-click on async confirm-set/session mutations could enqueue duplicate writes

- Severity: S2
- Flow / case: F01 / F01-E1
- Screen: S05 (`/app/workout`), S11 (`/app/limitations`), `/app/programs`, S12 (`/app/settings`)
- Build: `7a7d646`  Browser / device: Chrome (`390×844` / `1440×900`)

Steps
1. Open `/app/workout`, start a session, enter weight/reps/effort.
2. Tap "Guardar" twice in quick succession before the async IndexedDB transaction resolves.

Expected: Exactly one set recorded and one `syncOutbox` mutation enqueued.
Actual: Without a synchronous ref guard, both clicks could enter `handleConfirmSet` before React re-rendered cleared inputs.
Evidence: Guarded via `inFlightExercisesRef`, `sessionTransitionRef`, `submittingRef`, `busyActionRef`, and `importingRef`; verified by `e2e/phase4-gym-stress-seo.spec.ts` asserting `toHaveCount(1)` after synchronous dual click.
Suspected cause: React state updates are asynchronous across `await` boundaries.
Status: fixed in Phase 4 commit (pending hash in git log)

### BUG-002: Smart Swap truncated candidates at 40 items, hiding revealed `avoid` options

- Severity: S2
- Flow / case: F05 / F05-E1
- Screen: S05 (`/app/workout` Smart Swap dialog)
- Build: pre-`75b9230`  Browser / device: Chrome (`390×844` / `1440×900`)

Steps
1. Add an `avoid` limitation on `shoulder` (93 safe + 10 unknown + 56 avoid exercises).
2. Open Smart Swap and click "Mostrar opciones a evitar".

Expected: Avoid candidates appear in the dialog list.
Actual: `.slice(0, 40)` cut off the list before index 102, so toggled `avoid` items never rendered.
Evidence: Verified by `e2e/slice3-muscles-limitations.spec.ts`.
Status: fixed in `75b9230`

### BUG-003: Offline RSC prefetch race caused `net::ERR_FAILED` console errors

- Severity: S3
- Flow / case: F02 / F03
- Screen: `AppShell` (`/app/*`)
- Build: pre-`7a7d646`  Browser / device: Chrome (`390×844` / `1440×900`)

Steps
1. Load `/app/workout` online, toggle offline, reload or navigate to `/app/analytics`.

Expected: Zero console errors offline and smooth navigation to precached routes.
Actual: Initializing `isOnline` via `useState(true)` fired eager RSC prefetches on the first offline tick; setting `prefetch={false}` unconditionally prevented warming `/app/analytics?_rsc=...` while online.
Evidence: Fixed using `useSyncExternalStore` for `navigator.onLine` + `prefetch={isOnline ? undefined : false}`; 34/34 Playwright tests green.
Status: fixed in `7a7d646`

### BUG-004: Static app icon query hash missed Serwist offline precache

- Severity: S3
- Flow / case: F02 / F03
- Screen: All routes
- Build: pre-`50642eb`  Browser / device: Chrome (`390×844`)

Steps
1. Go offline and navigate client-side to `/app/analytics`.

Expected: App icon loads from cache with zero network error.
Actual: `src/app/icon.svg` emitted `/icon.svg?icon.<hash>.svg` which missed Serwist precache matching.
Evidence: Moved to `public/icon.svg` with static `icons` metadata.
Status: fixed in `50642eb`

### BUG-005: `scrollable-region-focusable` WCAG violation on narrow mobile tables & header overflow

- Severity: S3
- Flow / case: SEO / S03 / S01
- Screen: `/` and `/calculators`
- Build: pre-`7a7d646`  Browser / device: Chrome (`390×844`)

Steps
1. Run `@axe-core/playwright` and horizontal overflow check at `390×844`.

Expected: Zero overflow and zero serious/critical axe violations.
Actual: Header on `/` overflowed `390px` and scrollable table wrappers lacked keyboard focusability.
Evidence: Added `tabIndex={0}`, `role="region"`, and `aria-label` on scrollable table wrappers and tightened header padding.
Status: fixed in `7a7d646`
