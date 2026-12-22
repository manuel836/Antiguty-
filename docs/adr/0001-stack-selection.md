# ADR 0001 — Selección de Stack y Arquitectura Base

- **Estado**: Aceptado
- **Fecha**: 2026-12-22
- **Ámbito**: Fundación técnica de IronLedger (Fase 0)

## Contexto

Una aplicación web de entrenamiento de fuerza utilizada en sótanos, garajes o gimnasios con cobertura inestable falla si adopta un patrón CRUD dependiente de la red en cada clic. Además, los datos de fuerza, lesiones y peso corporal requieren aislamiento estricto por usuario y una estructura modular mantenible mediante Spec-Driven Development.

## Decisiones

1. **Next.js 16 (App Router, Turbopack) + React 19 + TypeScript `strict`**: Permite renderizado SSR indexable para landing y calculadoras públicas (`/calculators`), rutas aisladas no indexables para la app autenticada (`/app/*`), y tipado compartido desde la base de datos hasta la interfaz.
2. **Tailwind CSS v4 + Tokens Semánticos OKLCH (`DESIGN.md`)**: Evita colores hexadecimales dispersos y garantiza consistencia en modo oscuro/claro verificable por script (`contrast.py`).
3. **Dexie.js (IndexedDB) + `syncOutbox` idempotente**: Fuente primaria de verdad local (`INV-01`). Cada serie se persiste en disco local y se encola con un `client_mutation_id` (UUID v4) antes de sincronizarse contra PostgreSQL.
4. **Serwist (`@serwist/turbopack` v9.6+) en lugar de `next-pwa`**: `next-pwa` quedó sin mantenimiento en 2022 y carece de soporte nativo para Next.js 16 con Turbopack. `@serwist/turbopack` gestiona el precaché del App Shell y la ruta de respaldo `/~offline`.
5. **Drizzle ORM + PostgreSQL (Supabase) con RLS obligatorio**: Migraciones SQL explícitas y auditables, arranque frío mínimo en entornos serverless e inferencia de tipos sin paso separado de *codegen*. Todas las tablas en `public` activan `ROW LEVEL SECURITY` desde la migración `0000`.
6. **Feature-Sliced Design (FSD)**: Flujo unidireccional `src/shared -> src/entities -> src/features -> src/widgets -> src/app` para evitar dependencias circulares y aislar los motores matemáticos puros de los componentes React.
7. **Vitest + Playwright + `@axe-core/playwright`**: Verificación en capas rápidas (lógica pura en milisegundos con `fake-indexeddb`) y E2E real con auditoría de accesibilidad WCAG 2.2 AA en `390x844` y `1440x900`.

## Consecuencias

- **Positivas**: Persistencia inmediata sin señal, contratos verificables sin paso de codegen adicional, y auditoría de marca y contraste automatizada antes de cada despliegue.
- **Compromisos**: Exige mantener alineados `drizzle/0000_initial_schema_rls.sql`, `src/shared/db/schema.ts` y `src/shared/db/local-db.ts`, además de respetar siempre las reglas de `@serwist/turbopack` al compilar en producción.
