---
trigger: model_decision
description: "Aplicar al escribir o revisar esquemas Drizzle, migraciones PostgreSQL, políticas RLS de Supabase, consultas SQL o capa de sincronización offline Dexie/Outbox."
---

# Reglas de Persistencia, Seguridad RLS y Sincronización Offline

1. **Libro Mayor Inmutable en 3 Niveles**:
   - Nivel 1 (`programs`, `workout_templates`, `template_exercises`): mutables y clonables libremente.
   - Nivel 2 (`workout_sessions`): instantánea con estado (`in_progress`, `paused`, `completed`, `abandoned`).
   - Nivel 3 (`workout_sets`): registro histórico inmutable de ejecución real. Editar una plantilla JAMÁS altera `workout_sets` pasados (`INV-02`).
2. **RLS Obligatorio**: Toda migración que cree una tabla en esquema `public` DEBE incluir `ALTER TABLE ... ENABLE ROW LEVEL SECURITY;` y políticas explícitas de lectura y escritura basadas en `auth.uid()`.
3. **Unidades y Nulos Semánticos (`INV-04`)**:
   - Guardar pesos en `weight_kg NUMERIC(7,3)`. Nunca reescribir registros históricos al cambiar la preferencia `kg`/`lb` del usuario.
   - Un esfuerzo (`rir`/`rpe`) o peso no registrado se almacena como `NULL`, nunca como `0`.
4. **Migraciones Seguras**: Nunca eliminar o renombrar columnas en un único despliegue productivo (usar patrón expand-and-contract); usar `CONCURRENTLY` al indexar tablas grandes existentes.
5. **Idempotencia de Outbox**: Toda mutación enviada desde `syncOutbox` incluye `client_mutation_id` (UUID v4) con índice único o `ON CONFLICT DO NOTHING` para resistir reintentos de red sin duplicar series.
