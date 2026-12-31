# Modelo de Datos, Sync Offline y Motores Matemáticos

## A. Esquema en la Nube — Firestore Enterprise (`ironledger-db`) y Reglas de Seguridad

La persistencia en la nube opera sobre **Firebase Auth (Google Sign-In)** y **Cloud Firestore Enterprise** (base nombrada `ironledger-db`, contrato formal en [`firebase-blueprint.json`](../firebase-blueprint.json) y reglas desplegadas en [`firestore.rules`](../firestore.rules)).

El modelo desacopla en tres niveles las plantillas mutables (`workout_templates`), las sesiones con ciclo de vida (`workout_sessions`) y las series ejecutadas inmutables (`workout_sets`, `INV-02`). Todas las colecciones son planas y privadas por usuario con IDs deterministas `${ownerId}_${recordId}` para garantizar idempotencia ante reintentos offline (`clientMutationId`) y aislamiento estricto por propietario (`resource.data.ownerId == request.auth.uid`).

### Colecciones privadas en `ironledger-db` (9 colecciones)

| Colección | Clave de documento | Propósito e invariantes clave |
| --- | --- | --- |
| `custom_exercises` | `{ownerId}_{recordId}` | Ejercicios personalizados creados por el atleta (el catálogo semilla de `free-exercise-db` vive 100 % en cliente). |
| `programs` | `{ownerId}_{recordId}` | Bloques periodizados (`category`, `durationWeeks` 1..104, `mesocycleCount` 1..24, `isArchived`). |
| `workout_templates` | `{ownerId}_{recordId}` | Plantillas mutables por mesociclo/semana/día; verifica propiedad del `programId` cuando no es `null`. |
| `workout_sessions` | `{ownerId}_{recordId}` | Instantánea desacoplada de la sesión (`templateSnapshotName`, `exercisesJson`, `status`, disposición 1..5, `reflectionNotes <= 600`). |
| `workout_sets` | `{ownerId}_{recordId}` | Libro mayor de series en kg (`weightKg`, `addedBodyweightKg`, `reps`, `effortScale`, `effortValue`, `limbSide`, `isWarmup`); verifica propiedad del `sessionId` al crear y bloquea cambios a campos inmutables (`sessionId`, `exerciseId`, `performedAt`). |
| `training_limitations` | `{ownerId}_{recordId}` | Lesiones y alertas articulares (`severity`: `avoid \| caution`, `status`: `active \| recovering \| monitoring \| resolved`, `targetType`). |
| `body_metrics` | `{ownerId}_{recordId}` | Peso corporal en kg (`20..400`) y % graso opcional (`2..70`) por `recordedDate` (`YYYY-MM-DD`). |
| `nutrition_logs` | `{ownerId}_{recordId}` | Registro diario opcional de calorías y macronutrientes (`kcal`, `proteinG`, `carbsG`, `fatG`). |
| `coach_clients` | `{ownerId}_{recordId}` | Fichas de atletas del escritorio de coaching (`assignmentsJson`, `checkInsJson`, `feedbackNotesJson`, acotados a `<= 30,000` caracteres). |

### Garantías de seguridad en `firestore.rules`

1. **Aislamiento por propietario**: `get`, `list`, `create`, `update` y `delete` exigen `request.auth != null` y coincidencia exacta con `ownerId == request.auth.uid`.
2. **Enlace determinista de ID**: en `create`, `docId == request.auth.uid + '_' + request.resource.data.recordId`.
3. **Validación estricta de esquema**: cada colección valida exactamente las claves permitidas (`hasAll` + `hasOnly`), límites de longitud, rangos numéricos, timestamps UTC canónicos (`.sssZ`) y relación temporal `updatedAt >= createdAt` / `startedAt`.
4. **Inmutabilidad y propiedad de padres**: `update` prohíbe modificar `ownerId`, `recordId`, `createdAt`/`startedAt`/`performedAt`/`sessionId`/`exerciseId`/`templateId` mediante `diff().affectedKeys()`, y `exists()`/`get()` verifican propiedad de `programs` y `workout_sessions`.
5. **Denegación por defecto**: `match /{document=**} { allow read, write: if false; }`.

## B. Esquema Local Offline-First en Dexie.js (`src/shared/db/local-db.ts`)

```ts
export type SyncStatus = "pending" | "syncing" | "synced" | "failed";

export type OutboxEntity =
  | "exercises"
  | "programs"
  | "workout_sessions"
  | "workout_sets"
  | "workout_templates"
  | "training_limitations"
  | "body_metrics"
  | "coach_clients";

export interface OutboxMutation {
  id: string; // client_mutation_id (UUID v4)
  entity: OutboxEntity;
  operation: "upsert" | "delete";
  payload: Record<string, unknown>;
  createdAt: number; // Date.now() para reproducción ordenada
  retryCount: number;
  lastError?: string;
}
```

Tablas locales en IndexedDB (`TrainingAppOfflineDB` v3):
- `exercises`: `'id, slug, category, equipment, *primaryMuscles, *secondaryMuscles'`
- `programs`: `'id, category, isArchived, updatedAt, syncStatus'`
- `templates`: `'id, programId, folderName, updatedAt, syncStatus'`
- `sessions`: `'id, status, startedAt, syncStatus'`
- `sets`: `'id, sessionId, exerciseId, [exerciseId+performedAt], isWarmup, syncStatus'`
- `limitations`: `'id, status, severity, targetType, syncStatus'`
- `bodyMetrics`: `'id, &recordedDate, updatedAt, syncStatus'`
- `nutritionLogs`: `'id, &recordedDate, updatedAt'`
- `coachClients`: `'id, status, updatedAt, syncStatus'`
- `syncOutbox`: `'id, createdAt, entity'`

### Protocolo de sincronización bidireccional (`src/features/cloud-sync/`)

- **Escritura local-first (`INV-01`)**: toda mutación escribe primero en Dexie y encola en `syncOutbox` dentro de una transacción atómica.
- **Fusión segura de lotes**: `prepareOutboxBatchWithSuperseded` ordena por prioridad referencial (`exercises → programs → workout_templates → workout_sessions → workout_sets → training_limitations → body_metrics → coach_clients`), fusiona múltiples upserts/borrados sobre el mismo `(entity, id)` y elimina atómicamente los IDs reemplazados al confirmarse el ganador.
- **Sincronización automática con backoff**: `CloudSyncProvider` drena la cola al iniciar sesión, al recuperar conectividad (`online`) y con *debounce* de 2 s tras mutaciones locales, aplicando backoff exponencial acotado (`computeOutboxBackoffMs`) ante fallos transitorios.
- **Escucha en tiempo real**: `subscribeUserCloudCollections` aplica `snapshot.docChanges()` (`added`, `modified` y `removed`) respetando cambios locales `pending` para evitar sobreescrituras.
- **Aislamiento de sesión en navegador compartido**: al cerrar sesión o detectar cambio de `uid`, `clearPrivateLocalData` limpia todas las tablas privadas de IndexedDB, el perfil nutricional (`ironledger.nutrition-profile.v1`) y las metas personales en `localStorage`.

## C. Motores Matemáticos Exactos

### 1. Estimación de 1RM (`e1RM`) con ajuste por `RIR` / `RPE`
Sea $w$ la carga efectiva en kilogramos (en ejercicios lastrados como dominadas o fondos, $w$ suma el peso corporal más el lastre añadido y al final se resta el peso corporal para expresar el lastre máximo). Las repeticiones efectivas hasta el fallo se definen como:

$$n = \text{reps} + \text{RIR}, \qquad \text{RIR} = 10 - \text{RPE}$$

Para 1 repetición efectiva, el `e1RM` equivale directamente a la carga levantada. Entre 2 y 12 repeticiones efectivas, el motor calcula la media conservadora de Epley, Brzycki y Lander (ofreciendo la opción de fijar una sola fórmula en ajustes para comparabilidad longitudinal):

$$\text{e1RM}_{\text{Epley}} = w \cdot \left(1 + \frac{n}{30}\right), \qquad \text{e1RM}_{\text{Brzycki}} = w \cdot \frac{36}{37 - n}, \qquad \text{e1RM}_{\text{Lander}} = \frac{100 \cdot w}{101.3 - 2.67123 \cdot n}$$

Por encima de 12 repeticiones efectivas las curvas divergen y pierden precisión, por lo que `INV-05` excluye las series con `n > 12` del cálculo de `e1RM`. Las cargas sugeridas para barra se redondean al incremento cargable de discos (`2.5 kg` o `5 lb` por defecto).

### 2. Progresión Neta (*Net Progression*)
Para cada ejercicio (y cada lado `left`/`right` de forma independiente si es unilateral, `INV-07`), se empareja la serie de trabajo `i` de la sesión actual con la serie de trabajo `i` de la sesión previa comparable. Cada una de las tres variables (carga, repeticiones y esfuerzo registrado) aporta `+1` si mejora, `-1` si retrocede y `0` si permanece igual, excluyendo calentamientos (`INV-03`) y series sin par previo:

$$\text{Net Progression} = \sum \text{Mejoras} - \sum \text{Retrocesos}$$

### 3. Analítica Muscular Ponderada
Dentro del periodo elegido y únicamente sobre series de trabajo (`is_warmup = false`), el volumen efectivo de un músculo $m$ se calcula otorgando `1.0` a participaciones primarias y `0.5` a secundarias, mientras que la frecuencia semanal cuenta sesiones únicas donde $m$ recibió al menos `0.5` créditos:

$$S_{\text{efectivas}}(m) = \sum_{s \in \text{primario}(m)} 1.0 + \sum_{s \in \text{secundario}(m)} 0.5$$

### 4. Doble Progresión Determinista (100% Offline)
Cuando un ejercicio prescribe un rango de repeticiones (por ejemplo `8-12`) y un incremento de equipo (por ejemplo `2.5 kg` en barra o `2.0 kg` en mancuerna), al completar todas las series de trabajo en el límite superior del rango manteniendo el `RIR` objetivo, el motor propone subir un incremento de carga y reiniciar en el límite inferior de repeticiones; si aún está dentro del rango, mantiene la carga y propone añadir `1` repetición. Al ejecutarse en TypeScript puro sobre IndexedDB, opera al instante en el dispositivo y funciona sin conexión.
