# PRD — Plataforma Web de Entrenamiento Offline-First (IronLedger)

## 1. Visión y Posicionamiento Estratégico

Ofrecer una web progresiva (PWA) instalable, rápida y **offline-first** para atletas de fuerza e hipertrofia autodidactas (y en Fase 2 para entrenadores) que integra registro de series con fricción cero, sobrecarga progresiva medible (*Net Progression* y *e1RM*), analítica muscular 2D, gestión de lesiones con reemplazos inteligentes y programas periodizados, sin exigir app nativa obligatoria ni bloquear la analítica esencial tras suscripciones elevadas.

## 2. Alcance por Fases y No-Objetivos Explícitos

### Fase 1 (MVP Producción — Atleta Web PWA)
1. Registro activo de entrenamientos offline-first (`Dexie.js` + Sync Supabase) con temporizador en cascada de 5 prioridades y Screen Wake Lock.
2. Motor determinista de progresión: PRs por rango de reps, `e1RM` (Epley/Brzycki/Lander con `RIR`), *Net Progression* y sugerencias locales por Doble Progresión.
3. Analítica muscular 2D interactiva (crédito `1.0` primario / `0.5` secundario y frecuencia semanal deduplicada).
4. Gestión de lesiones y limitaciones (`avoid` / `caution`) con advertencias no bloqueantes y *Smart Swap*.
5. Constructor de programas periodizados (`Programa -> Mesociclo -> Microciclo -> Día`) + plantillas ilimitadas.
6. Importador CSV (Strong / Hevy) y exportación completa JSON/CSV propiedad del usuario.
7. Hub público SEO de calculadoras gratuitas sin registro (`1RM`, discos en barra, volumen semanal efectivo).

### Fase 2 (Expansión — Coaching y Ecosistema)
- Panel de Coaching (gestión de cartera, asignación de programas con copia independiente, check-ins y comentarios por sesión).
- Módulo opcional de nutrición/macros y peso corporal con línea de tendencia suavizada.
- Conector MCP propio (OAuth con lectura y escritura opt-in confirmada) para consultar el historial desde agentes de IA externos.

### No-Objetivos (Fuera de alcance en Fase 1)
- Red social pública o feed de vídeo, escáner nativo de códigos de barras, apps nativas de Apple Watch/Wear OS, chat de voz/vídeo con telestración o coach conversacional LLM dependiente de APIs externas de pago.

## 3. Invariantes de Dominio (Trazabilidad Obligatoria)

- **INV-01 (Persistencia Local Primero)**: Registrar, editar o finalizar una serie escribe primero en IndexedDB sin bloqueo de red (manteniendo `INP <= 200 ms`) y sobrevive a cierre forzado o recarga en modo avión.
- **INV-02 (Inmutabilidad Histórica)**: Modificar ejercicios, orden o prescripciones en una plantilla o programa nunca altera series ya registradas en `workout_sessions` pasadas.
- **INV-03 (Exclusión de Calentamientos)**: Las series con `is_warmup = true` se muestran en el diario de sesión, pero se excluyen de PRs, volumen total, gráficos de progresión, *Net Progression* y analítica muscular. Una sesión que contenga solo calentamientos sí cuenta como sesión completada si el usuario la finaliza.
- **INV-04 (Integridad de Unidades y Nulos)**: Todo peso se persiste en `kg`. Un campo vacío de `rir`, `rpe` o `weight_kg` es `NULL` (dato no disponible), nunca `0`.
- **INV-05 (Límite Matemático de e1RM)**: Las estimaciones submáximas de 1RM solo se computan cuando `1 <= (reps + RIR) <= 12`. Si `reps + RIR > 12`, el sistema marca la serie como fuera de rango de precisión y no contamina el pico de `e1RM`.
- **INV-06 (Seguridad en Lesiones)**: Un ejercicio sin metadatos anatómicos completos se clasifica como `coverage_unknown` y nunca se muestra como "seguro" cuando existe una limitación activa.
- **INV-07 (Independencia Unilateral)**: En ejercicios unilaterales con ambos lados activos, lado Izquierdo (`L`) y Derecho (`R`) se registran, autorrellenan y comparan en *Net Progression* de forma independiente.

## 4. Casos de Uso y Criterios de Aceptación (Gherkin)

### UC-01: Registro de Series en Vivo y Temporizador en Cascada

- **Actor**: Atleta en sesión activa (móvil `390px`, online u offline).
- **Flujo principal**: Iniciar sesión desde plantilla o vacía → ver *placeholders* tenues de la última ejecución → tocar número de serie para autorrellenar campos vacíos (o teclear peso, reps y `RIR 0-10/F/-`) → marcar serie completada → activar temporizador según cascada de 5 prioridades (`warmup -> unilateral_first_limb -> exercise_target -> user_default -> 180s`).

```gherkin
Feature: Registro de series offline y temporizador sin deriva
  Scenario: AC-01.1 Guardar serie sin conexión y autorrelleno no destructivo
    Given el atleta está en una sesión activa en modo avión con el ejercicio "Sentadilla con barra"
    And la última sesión registrada tuvo Serie 1 "100 kg x 8 @ 2 RIR"
    And el atleta ya escribió "105" en el campo de peso de la Serie 1 dejando vacías las repeticiones
    When el atleta toca el número de serie "1" para autorrellenar
    Then el peso permanece en "105" y las repeticiones se rellenan con "8"
    When el atleta confirma la Serie 1
    Then el registro se persiste localmente en IndexedDB sin bloqueo de red con estado sync "pending"
    And se encola una mutación con UUID único en "syncOutbox"
    And el temporizador inicia con el objetivo del ejercicio usando timestamp de pared

  Scenario: AC-01.2 Exclusión estricta de series de calentamiento (INV-03)
    Given el atleta registra 2 series marcadas como calentamiento y 3 series de trabajo en "Press de banca"
    When finaliza la sesión
    Then el resumen calcula volumen, PRs y Progresión Neta únicamente sobre las 3 series de trabajo
```

### UC-02: Motor de Progresión Neta, PRs por Rango y Doble Progresión

```gherkin
Feature: Sobrecarga progresiva medible
  Scenario: AC-02.1 Cálculo de Progresión Neta secuencial
    Given la sesión previa de "Remo con barra" tuvo 2 series de trabajo: S1 (80kg x 8 @ 2 RIR) y S2 (80kg x 8 @ 1 RIR)
    When el atleta registra hoy S1 (82.5kg x 8 @ 2 RIR) y S2 (80kg x 7 @ 1 RIR)
    Then S1 suma +1 por carga (0 reps, 0 esfuerzo) y S2 resta -1 por reps (0 carga, 0 esfuerzo)
    And el puntaje de Progresión Neta para el ejercicio es "0" con desglose visible (1 mejora, 1 retroceso)

  Scenario: AC-02.2 Sugerencia offline de Doble Progresión
    Given un ejercicio tiene rango objetivo "8-12 reps" con incremento de equipo "2.5 kg"
    And en la sesión anterior el atleta completó todas las series de trabajo en 12 reps con RIR >= 1
    When inicia la siguiente sesión sin conexión a internet
    Then la app sugiere localmente "+2.5 kg" y reiniciar objetivo en "8 reps"
```

### UC-03: Analítica Muscular Ponderada y Mapa Anatómico 2D

```gherkin
Feature: Distribución semanal de estímulo muscular
  Scenario: AC-03.1 Crédito primario 1.0, secundario 0.5 y frecuencia deduplicada
    Given el atleta completa el lunes 4 series de trabajo de "Press inclinado" (primario: pectoral; secundarios: deltoides anterior, tríceps)
    And el lunes también completa 3 series de "Extensiones de tríceps" (primario: tríceps)
    When abre la vista de Analítica Muscular de la semana actual
    Then "pectoral" muestra 4.0 series efectivas y 1 sesión semanal
    And "tríceps" muestra 5.0 series efectivas (2.0 secundarias + 3.0 primarias) y 1 sesión semanal
    And el mapa SVG 2D resalta los grupos según intensidad sin depender exclusivamente del color
```

### UC-04: Gestión de Lesiones, Advertencias No Bloqueantes y Smart Swap

```gherkin
Feature: Entrenamiento seguro alrededor de limitaciones
  Scenario: AC-04.1 Reporte rápido intra-sesión y ordenamiento de reemplazos
    Given el atleta tiene una limitación activa nivel "avoid" en la articulación "hombro"
    When abre una sesión que incluye "Press militar tras nuca" (afecta hombro)
    Then aparece una etiqueta de advertencia con motivo exacto sin impedirle entrenar si decide continuar
    When toca la advertencia para abrir "Cambiar ejercicio"
    Then los sustitutos sin conflicto aparecen primero, los de nivel "avoid" quedan ocultos por defecto y los de datos incompletos muestran "cobertura desconocida"
```

### UC-05: Programas Periodizados, Importación CSV y Calculadoras SEO

```gherkin
Feature: Continuidad de historial y portabilidad de datos
  Scenario: AC-05.1 Importación CSV desde Strong o Hevy sin pérdida de datos
    Given el usuario sube un CSV exportado desde Strong o Hevy con 200 filas de series
    When ejecuta el asistente de importación con vista previa y selección de unidad (kg o lb)
    Then los ejercicios se emparejan con el catálogo o se crean como personalizados
    And todas las series históricas se importan normalizadas en kg antes de confirmar el guardado
```
