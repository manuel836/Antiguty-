# Pricing Strategy — IronLedger

Date read: 2026-12-23 (public category benchmarks documented in `Web_de_Entrenamiento_en_Antigravity.pdf` p. 3).

## Category Benchmark Snapshot

| Product / Segment | Model (publicly documented) | Notes |
| --- | --- | --- |
| Reference coaching/tracking category | Free basic logging on mobile; web focused on coaching; Pro tier ~$11.99/mo for analytics & programming | Date noted: Nov–Dec 2026 |
| Typical indie strength loggers (Reddit feedback) | ~$5–$12/mo recurring subscription for basic progression graphs | Frequent user complaint: paywalled history/charts |
| **IronLedger** | **$0 Atleta Offline-First** (full local analytics, programs, CSV/JSON export) | Optional cloud/coaching tier deferred to final phase |

## Tiers (2 Max)

1. **Atleta Offline-First (`$0 / siempre`)**:
   - Unlimited workouts, `e1RM`, *Net Progression*, Double Progression, 2D muscle map, *Smart Swap*, periodized programs, Strong/Hevy CSV importer, full JSON/CSV export, and public calculators.
2. **Sync Nube y Coaching (`Próximamente · Fase final`)**:
   - Optional paid add-on once Supabase Auth + PostgreSQL RLS + multi-device sync ship: cloud backup, coaching roster, client check-ins, and program assignment.
   - Billing fairness commitments: 1-click cancel, no surprise per-seat jumps, and permanent local data ownership (`JSON`/`CSV` export never paywalled).

## Stripe Products to Create Later (Deferred Until User Approves Cloud Phase)
- None created yet — offline-first tier requires zero payment infrastructure.
