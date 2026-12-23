# Positioning & Fix Plan — IronLedger

Date: 2026-12-23
Sources: `docs/PRD.md`, `replica/recon.md`, public pricing & documentation summary in `Web_de_Entrenamiento_en_Antigravity.pdf`.

## Positioning Angle

**Offline-first strength & hypertrophy web PWA built for self-coached lifters** — zero mandatory native app, zero paywall over core progression analytics (`e1RM`, *Net Progression*, weighted 2D muscle map, *Smart Swap*), and full data portability (`kg`-normalized CSV/JSON).

## Ranked Fixes Over Category Baseline

| Rank | Gap / Friction Observed | Fix Built in IronLedger | Evidence / Status |
| --- | --- | --- | --- |
| 1 | Web interfaces reserved primarily for coaching dashboards rather than self-coached athletes | Full mobile-first (`390×844`) & desktop (`1440×900`) athlete web PWA installed via Serwist + IndexedDB | Shipped in Slices 1–5 (`12` precached app/SEO routes) |
| 2 | Core progression charts, muscle analytics & programming locked behind recurring subscriptions (~$5–$12/mo across competing apps) | Unpaywalled `$0` offline-first tier with `e1RM`, *Net Progression*, Double Progression, 2D muscle map, and periodized programs | Shipped in Slices 2–4A (`INV-02`, `INV-03`, `INV-05`) |
| 3 | Flaky gym connectivity causes silent save failures, reloads, or duplicate sets on impatient taps | Atomic Dexie + `syncOutbox` writes (`INV-01`), `reloadOnOnline={false}`, `useSyncExternalStore` online state, and synchronous `useRef` submit locks | Shipped in Slice 1 & hardened in Phase 4 (`BUG-001`) |
| 4 | Lock-in & missing unit integrity when migrating from Strong or Hevy | RFC-4180 Strong/Hevy CSV importer with live preview, `kg`/`lb` normalization (`INV-04`), `coverage_unknown` tagging (`INV-06`), and 1-click JSON/CSV export | Shipped in Slice 5 (`AC-05.1`) |
