# ADR 0002 — Consolidación del Backend en Google Cloud Run + Firebase Auth + Firestore Enterprise

- **Estado**: Aceptado (reemplaza la decisión #5 de [ADR 0001](./0001-stack-selection.md))
- **Fecha**: 2026-12-31
- **Ámbito**: Hosting, autenticación opcional y persistencia en la nube de IronLedger

## Contexto

El plan inicial (ADR 0001) contemplaba Vercel + Supabase (PostgreSQL + Drizzle ORM). Sin embargo, el propietario ya operaba proyectos en los niveles gratuitos de Vercel y Supabase, por lo que decidió alojar IronLedger de forma independiente en **Google Cloud Starter Tier** (`flash-path-q61wv`, región `us-east1`, dominio `https://ironledger-app.cloud.run`) con **Firebase Auth (Google Sign-In)** y **Cloud Firestore Enterprise** (`ironledger-db`).

Al completarse la migración y las auditorías de seguridad (`5/5` sobre `firestore.rules`), las dependencias `drizzle-orm` / `drizzle-kit` y los archivos `drizzle/0000_initial_schema_rls.sql`, `drizzle.config.ts` y `src/shared/db/schema.ts` quedaron sin consumidores en tiempo de ejecución.

## Decisiones

1. **Hosting en Google Cloud Run (`us-east1`)**: Servicio `ironledger` con dominio personalizado `https://ironledger-app.cloud.run`, empaquetado con dependencias de producción `hoisted` y compilación previa Next.js 16 + Serwist.
2. **Autenticación y base de datos en Firebase Auth + Firestore Enterprise (`ironledger-db`)**:
   - Arranque 100 % offline-first sin iframes remotos (`initializeAuth` con `browserPopupRedirectResolver` diferido solo bajo gesto del usuario en `src/shared/firebase/client.ts`).
   - 9 colecciones planas con IDs deterministas `${ownerId}_${recordId}`, reglas auditadas en `firestore.rules` y contrato en `firebase-blueprint.json`.
   - Sincronización bidireccional mediante `Dexie.js` + `syncOutbox` (`src/features/cloud-sync/`).
3. **Retiro de Drizzle ORM y DDL PostgreSQL sin uso**: Se eliminan `drizzle-orm`, `drizzle-kit`, `drizzle.config.ts`, `src/shared/db/schema.ts` y `drizzle/` para reducir dependencias (`-58` paquetes), aligerar el paquete de Cloud Run y mantener una sola fuente de verdad en el repositorio.

## Consecuencias

- **Positivas**: Cero divergencia entre documentación y producción, despliegue más liviano en Cloud Run y menor superficie de mantenimiento.
- **Compromisos**: Toda evolución de esquema en la nube debe mantenerse sincronizada entre `src/shared/db/local-db.ts`, `src/features/cloud-sync/firestore-sync.ts`, `firebase-blueprint.json` y `firestore.rules` (auditado antes de cada despliegue de reglas).
