# Recon map: Strength & Hypertrophy PWA (Web Offline-First)

Scope: Fase 1 MVP (atleta autodidacta en navegador móvil `390×844` y escritorio `1440×900`, con operación offline-first)
For: Atletas de fuerza e hipertrofia autodidactas que entrenan en gimnasios con cobertura inestable sin depender de app nativa ni suscripción para analítica básica
Date: 2026-12-22

## Sources

| # | source | URL | notes |
| --- | --- | --- | --- |
| 1 | Public docs & specs | `docs/PRD.md`, `docs/DATA_MODEL.md` | Síntesis clean-room sin scraping ni copia de código, textos o activos |
| 2 | Public domain dataset | `https://github.com/yuhonas/free-exercise-db` | Solo JSON (`dist/exercises.json`, The Unlicense); imágenes estrictamente excluidas |

## Core loop

Iniciar una sesión desde plantilla o vacía en segundos, registrar series de trabajo (peso, repeticiones y esfuerzo `RIR`/`RPE`) con persistencia local inmediata y temporizador en cascada sin deriva, y obtener métricas deterministas de sobrecarga progresiva sin esperar red.

## Screens

| ID | screen | route / how to reach | purpose | key components | states seen |
| --- | --- | --- | --- | --- | --- |
| S01 | Landing pública | `/` | Presentación del producto, acceso directo a entrenamiento y sistema UI | Hero, pilares, CTA, aviso informativo | filled |
| S02 | Sistema de diseño | `/design` | Auditoría visual de tokens OKLCH, controles `44×44 px` y badges multi-señal | Token swatches, `Button`, `StatusBadge`, skeleton | filled |
| S03 | Calculadoras SEO | `/calculators` | Hub SSR público sin registro (`1RM`, discos, volumen semanal) | Formularios SSR, resultados tabulares, JSON-LD | empty, filled, error |
| S04 | Panel atleta | `/app` | Resumen local, estado `syncOutbox`, acceso a sesión activa y métricas | Tarjeta sesión activa, accesos rápidos, badges offline | empty, filled, offline |
| S05 | Sesión activa | `/app/workout` | Registro a una mano con autorrelleno, unilateral `L/R`, calentamientos y timer | Tarjeta ejercicio, fila de serie, picker catálogo, `RestTimerDock` | loading, empty, filled, offline |
| S06 | Catálogo de ejercicios | `/app/exercises` | Búsqueda offline en semilla JSON y creación de ejercicios personalizados | Buscador, filtros, badge `coverage_unknown`, modal alta | loading, empty, filled |
| S07 | Historial de sesiones | `/app/history` | Libro mayor inmutable de sesiones completadas con volumen excluyendo calentamientos | Tarjetas sesión, resumen `INV-03`, conteo series | loading, empty, filled |
| S08 | Detalle de sesión | `/app/history/[id]` | Desglose serie por serie y *Net Progression* (Slice 2) | Tabla series, desglose `L/R`, badge mejora/retroceso | loading, filled |
| S09 | Progresión y e1RM | `/app/analytics` | Gráficos Recharts, PRs por rango y Doble Progresión offline (Slice 2) | Gráficos, tabla PRs, aviso informativo | loading, empty, filled |
| S10 | Analítica muscular 2D | `/app/muscles` | Mapa anatómico SVG frontal/posterior con crédito `1.0`/`0.5` (Slice 3) | Mapa SVG accesible por teclado, resumen semanal | loading, empty, filled |
| S11 | Lesiones y Smart Swap | `/app/limitations` | Limitaciones `avoid`/`caution` con reemplazos seguros (Slice 3) | Formulario limitación, badges multi-señal, lista reemplazos | loading, empty, filled |
| S12 | Ajustes y datos | `/app/settings` | Preferencias (`kg`/`lb`, `RIR`/`RPE`, descansos 5 prioridades, Wake Lock, audio) + import/export (Slice 5) | Toggles `44×44 px`, inputs numéricos, aviso médico | filled, offline |

## Flows

```
F01 Confirmar serie con autorrelleno no destructivo y temporizador automático
    S05 (fila activa con placeholder previo) -> tocar nº serie (rellena solo vacíos) -> tocar Confirmar
    happy path clicks: 2
    edge: modo avión, peso escrito manualmente conservado, esfuerzo vacío = NULL, unilateral L/R independiente

F02 Iniciar sesión offline desde plantilla o vacía
    S04 / S05 -> elegir "Sesión vacía inmediata" o plantilla inicial
    happy path clicks: 1
    edge: sin conexión tras primera carga SW, recarga completa sin perder series en IndexedDB

F03 Consultar progresión y e1RM (Slice 2)
    S04 -> S09
    happy path clicks: 2
    edge: reps + RIR > 12 excluido de pico e1RM (INV-05), calentamientos excluidos (INV-03)

F04 Revisar estímulo muscular semanal (Slice 3)
    S04 -> S10
    happy path clicks: 2
    edge: múltiples series del mismo músculo en una sesión cuentan como 1 sesión semanal

F05 Advertencia de lesión y reemplazo Smart Swap (Slice 3)
    S05 (badge advertencia no bloqueante) -> abrir "Cambiar ejercicio" -> seleccionar sustituto seguro
    happy path clicks: 2
    edge: ejercicios avoid ocultos por defecto, metadatos incompletos marcados como coverage_unknown (INV-06)

F06 Clonar programa periodizado sin alterar historial (Slice 4)
    S04 -> /app/programs -> clonar o editar plantilla
    happy path clicks: 3
    edge: instantánea independiente (INV-02)

F07 Importar CSV Strong/Hevy normalizado a kg (Slice 5)
    S12 -> subir CSV -> previsualizar unidad kg/lb -> confirmar importación
    happy path clicks: 3
    edge: normalización estricta a kg (INV-04) antes de persistir
```

## Components

| component | variants | states | used on |
| --- | --- | --- | --- |
| `Button` | primary, secondary, subtle, danger, ghost | default, hover, focus-visible, disabled | all |
| `StatusBadge` | positive, warning, danger, neutral, accent, offline | static (icon + symbol + label) | all |
| `AppShell` | top bar + bottom nav 5 tabs + outbox indicator | online, offline, pending-queue | `/app/*` |
| `RestTimerDock` | countdown, completed, sound-off/on | running, adjusted (`±15 s`), skipped, done | `/app/*` |
| `WorkoutLogger` | starter picker, active session, post-session summary | loading, empty, filled, offline | `/app/workout` |

## Inferred data model

```
UserPreferences       weightUnit (kg|lb), effortScale (rir|rpe), defaultRestSeconds,
                      warmupRestSeconds (nullable), defaultUnilateralRestSeconds,
                      hidePreviousRepsEffort, restTimerSoundEnabled, keepScreenAwake
                      evidence: docs/DATA_MODEL.md (user_profiles)
                      confidence: high

Exercise              id, ownerUserId (nullable), slug, name, category, equipment,
                      mechanic, forceType, isUnilateral, isBodyweight, weightIncrementKg,
                      primaryMuscles[], secondaryMuscles[], jointsInvolved[],
                      movementPattern, anatomicalCoverageComplete, instructions[]
                      evidence: docs/DATA_MODEL.md + free-exercise-db JSON (no images)
                      confidence: high

WorkoutSession        id, templateId (nullable), templateSnapshotName, status,
                      exercises[] (snapshot), startedAt, completedAt, durationSeconds,
                      clientMutationId, syncStatus
                      evidence: S05, S07, INV-01, INV-02
                      confidence: high

WorkoutSet            id, sessionId, exerciseId, exerciseOrder, setNumber, isWarmup,
                      limbSide (both|left|right), weightKg (nullable), reps (nullable),
                      effortScale (nullable), effortValue (nullable), reachedFailure,
                      performedAt, clientMutationId, syncStatus
                      evidence: S05, S07, INV-03, INV-04, INV-07
                      confidence: high

OutboxMutation        id (UUID v4), entity, operation, payload, createdAt, retryCount, lastError
                      evidence: docs/DATA_MODEL.md (syncOutbox)
                      confidence: high
```

Relationships: `Program 1-n WorkoutTemplate`, `WorkoutTemplate 1-n TemplateExercise`, `WorkoutSession 1-n WorkoutSet`, `Exercise 1-n WorkoutSet`, `WorkoutSession/WorkoutSet -> OutboxMutation (idempotent)`.

## Feature matrix

See `replica/features.csv`. Must: 11, should: 6, could: 2, skip: 5, extras (`original=no`): 2.

## Out of scope (cannot or should not be cloned)

- Aplicaciones nativas para Apple Watch / Wear OS.
- Red social pública o feed de vídeo.
- Escáner nativo de códigos de barras para nutrición.
- Chat de voz/vídeo con telestración para coaching.
- Coach conversacional LLM dependiente de APIs externas de pago.
- Imágenes del repositorio `free-exercise-db` (excluidas por incertidumbre de licencia).

## Size

Screens 12, flows 7, entities 6. Hard parts: offline-first persistence with atomic Outbox + Serwist SW reload, drift-free wall-clock timer with 5-priority cascade, iOS-safe default-off audio + WakeLock lifecycle, unilateral `L/R` matching, and non-blocking injury Smart Swap. Size: L (delivered in 5 vertical slices).
