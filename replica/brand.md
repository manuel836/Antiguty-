# Brand Identity — IronLedger

Date: 2026-12-23
Config: `replica/brand.json`

## 1. Name Candidates & Screening Status

Selected brand: **IronLedger** (compound metaphor: iron training + immutable 3-tier workout ledger).

| Candidate | Style | USPTO / EUIPO / WIPO / IMPI | Domain | Stores & Handles | Contrast & Sweep |
| --- | --- | --- | --- | --- | --- |
| **IronLedger** | Compound | **to run** (legal clearance before paid launch) | **to run** | **to run** | **checked** (2026-12-23: 49/49 AA, sweep clean) |
| LoadLog | Descriptive | to run | to run | to run | n/a |
| BarMetric | Compound | to run | to run | to run | n/a |
| PlatePulse | Compound | to run | to run | to run | n/a |
| RepFoundry | Metaphor | to run | to run | to run | n/a |

> Screening checks are pending legal review before commercial spend or store submission. Never assume trademark availability without official registry searches.

## 2. Palette (Distinct from Competitor Green)

- **Light theme**: Ivory canvas (`#FAF9F5`), white surface (`#FFFFFF`), warm subtle (`#F0EFEA`), cobalt accent (`#1D4ED8`), slate teal positive (`#0F6B63`), burnt amber warning (`#8F4700`), crimson danger (`#B42318`).
- **Dark theme (default gym mode)**: Graphite canvas (`#111317`), surface (`#181B21`), subtle (`#21252D`), sky-cobalt accent (`#60A5FA`), teal positive (`#2DD4BF`), amber warning (`#FBBF24`), coral-crimson danger (`#F87171`).
- Audited by `python3 .agents/skills/replica-design/contrast.py replica/design/tokens.json`: **49 pairs, 0 failing AA**.
- Source of truth in code: OKLCH CSS variables in `src/app/globals.css` and `DESIGN.md` (zero `#hex` in `.tsx`).

## 3. Logo Brief

- **Idea in one line**: An immutable iron-plate ledger monogram (`IL`) representing precision logging with zero clutter.
- **Mark type**: Geometric monogram (`IL` in bold monospace) inside a cobalt rounded square (`public/icon.svg`).
- **Sizes / deliverables**: Vector SVG favicon/PWA icon (done), 1024×1024 opaque iOS App Store icon (to export before store launch), 1200×630 OpenGraph PNG (`src/app/opengraph-image.tsx`, done).
- **Clearance constraint**: Must never resemble any green shield, checkmark leaf, or competitor wordmark.

## 4. Voice Guide

Three words: **Preciso, sobrio, directo** (*Precision, not coldness; sober, not dull; direct, not abrasive*).

| Do | Don't |
| --- | --- |
| "Fuera de rango de precisión (INV-05): reps + RIR debe ser <= 12." | "¡Uy! Parece que pusiste demasiadas reps 😅" |
| "Guardada en IndexedDB · En cola local." | "¡Genial, serie sincronizada mágicamente!" |
| "Evitar · Hombro (no bloqueante)" | "PROHIBIDO entrenar este ejercicio" |
| "Mostrar opciones a evitar (56 ocultas)" | "Ignorar lesión" |
| "Aviso informativo: no constituye consejo médico." | "IA médica recomienda cambiar tu ejercicio" |

### Ten Core Rewritten UI Strings
1. Hero CTA: `"Entrenar gratis ahora"`
2. Empty session: `"Sesión vacía inmediata"`
3. Warmup toggle: `"Calentamiento"` / `"Trabajo"`
4. Autofill aria label: `"Autorrellenar serie desde previo"`
5. Progression banner: `"+2.5 kg → 82.5 kg · Objetivo 8 reps"`
6. Quick pain report: `"Me dolió"`
7. Smart Swap unknown tag: `"Cobertura desconocida"`
8. CSV preview action: `"Confirmar importación"`
9. Export button: `"Exportar respaldo JSON"`
10. Sync status: `"Local listo"` / `"Offline · cola"`
