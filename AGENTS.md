---
description: "Constitución maestra del proyecto IronLedger (web de entrenamiento PWA offline-first): stack congelado, límites operacionales, rutas de skills y puertas obligatorias de verificación."
---

# AGENTS.md — Constitución del Proyecto (IronLedger PWA)

## 1. Misión y Fuentes de Verdad

Construimos **IronLedger**, una aplicación web progresiva (PWA) **offline-first** de seguimiento de entrenamiento de fuerza, analítica muscular, programación periodizada y gestión de lesiones, diseñada para uso con una mano en el gimnasio sin dependencia de cobertura.

- Especificación funcional (el QUÉ): `@docs/PRD.md`
- Modelo de datos, Sync Offline y Motores Matemáticos (el CÓMO): `@docs/DATA_MODEL.md`
- Sistema de diseño y tokens visuales: `@DESIGN.md`
- Registro de decisiones arquitectónicas: `@docs/adr/0001-stack-selection.md` y `@docs/adr/0002-firebase-cloud-run-backend.md`
- Artefactos de investigación y paridad clean-room: `@replica/`

## 2. Stack Congelado (No sustituir sin aprobación explícita)

- **Framework**: Next.js 16 (App Router, Turbopack), React 19, TypeScript (`strict: true`, `noUncheckedIndexedAccess: true`).
- **Estilos y UI**: Tailwind CSS v4 (tokens CSS semánticos + OKLCH), primitivas accesibles estilo `shadcn/ui`, iconos Lucide (`lucide-react`).
- **PWA y Offline-First**: Serwist (`@serwist/turbopack` v9.6+ o `@serwist/next` si se compila con `--webpack`; **NUNCA** `next-pwa`), `Dexie.js` sobre IndexedDB con cola Outbox persistente (`syncOutbox`).
- **Backend, Hosting y DB**: Google Cloud Run (`us-east1`) + Firebase Auth (Google Sign-In) + Cloud Firestore Enterprise (`ironledger-db`, reglas en `firestore.rules`) + Zod para validación de entrada/salida.
- **Analítica visual**: Recharts para gráficos de progresión; `body-muscles` o `react-muscle-highlighter` para mapa anatómico SVG 2D.
- **Testing**: Vitest (lógica pura y persistencia local) + Playwright + `@axe-core/playwright` (E2E y accesibilidad WCAG 2.2 AA).
- **Arquitectura de carpetas**: Feature-Sliced Design (FSD) unidireccional (`src/shared` → `src/entities` → `src/features` → `src/widgets` → `src/app`).

## 3. Límites Operacionales

### ALWAYS DO (Autoridad Autónoma)

1. Verificar APIs de Next.js 16, Firebase/Firestore o Serwist mediante documentación oficial o MCP (`context7` / `google-developer-knowledge`) antes de escribir código nuevo; nunca asumir sintaxis por memoria.
2. Practicar TDD estricto en motores de cálculo (`src/entities/*/lib/`) y sincronización: escribir test fallido en Vitest, implementar código mínimo y refactorizar.
3. Escribir toda mutación de entrenamiento primero en `Dexie.js` (IndexedDB) y encolar en `syncOutbox` antes de invocar red (`INV-01`).
4. Almacenar todos los pesos internamente en kilogramos (`kg`) y convertir a `lb` únicamente en la capa de presentación/entrada (`INV-04`).
5. Mantener la lógica matemática pura separada de componentes React para que `pnpm test` corra en milisegundos.
6. Invocar los scripts de Replica desde `.agents/skills/replica-*/` al ejecutar auditorías de contraste (`contrast.py`), paridad (`parity.py`), reseñas (`reviews.py`) o limpieza de marca (`sweep.py`).
7. Ejecutar antes de dar una tarea por terminada: `pnpm run audit:contrast`, `pnpm run audit:sweep`, `pnpm run typecheck`, `pnpm lint`, `pnpm test`, `pnpm build` y verificación visual en `390x844` y `1440x900` sin errores de consola ni desbordamiento horizontal.

### ASK FIRST (Requiere Aprobación Humana)

1. Añadir o actualizar dependencias en `package.json`.
2. Alterar reglas de seguridad en `firestore.rules` o contratos de base de datos en producción.
3. Modificar contratos compartidos (`docs/PRD.md`, `docs/DATA_MODEL.md`, `DESIGN.md`) o archivos de autenticación/pagos.
4. Ejecutar acciones destructivas sobre servicios externos o infraestructura en la nube.

### NEVER DO (Prohibiciones Absolutas)

1. Nunca copiar código HTML/CSS/JS, textos literales, colores de marca, logotipos ni activos de el referente comercial ni ningún competidor.
2. Nunca descargar ni incrustar imágenes del repositorio `free-exercise-db` (usar únicamente su JSON de dominio público).
3. Nunca exponer claves privadas/service-role en código cliente ni publicar colecciones en Firestore sin aislamiento estricto por propietario (`request.auth.uid`) y validación de esquema en `firestore.rules`.
4. Nunca usar valores hexadecimales fijos (`#...`) ni clases de color crudas (`bg-blue-600`, `text-slate-400`) en componentes `.tsx`; usar exclusivamente tokens semánticos de `@DESIGN.md`.
5. Nunca modificar o debilitar aserciones en `tests/` para hacer pasar una implementación rota.
6. Nunca dejar rutas falsas, datos simulados en handlers de producción ni comentarios `TODO`/`FIXME` en código entregado.
7. Nunca usar `setInterval` acumulativo para el temporizador de descanso ni omitir la limpieza de `WakeLockSentinel`.

## 4. Comandos de Verificación del Repositorio

- `pnpm dev`: servidor de desarrollo Next.js 16 (Turbopack).
- `pnpm run typecheck`: verificación estricta de tipos (`tsc --noEmit`).
- `pnpm lint`: ESLint plano (`eslint .` con `eslint-config-next/core-web-vitals` y `typescript`).
- `pnpm test`: pruebas unitarias Vitest (`vitest run`).
- `pnpm test:e2e`: pruebas E2E Playwright + auditoría `@axe-core/playwright`.
- `pnpm run audit:contrast`: auditoría WCAG 2.2 AA sobre `replica/design/tokens.json`.
- `pnpm run audit:sweep`: auditoría clean-room de marca y colores sobre el repositorio.
- `pnpm build`: compilación de producción + generación de Service Worker con Serwist.
