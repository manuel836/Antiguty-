# DESIGN.md — Sistema de Diseño de IronLedger

Fuente única de verdad visual para **IronLedger** (PWA de entrenamiento de fuerza offline-first). Identidad deportiva propia **Obsidiana & Naranja Forja** (negro mate profundo, tiza cálida y acento Naranja Forja de alto impacto con tinta oscura de contraste AAA), diferenciada de paletas genéricas azul SaaS y de las paletas verdes del nicho.

Los equivalentes HEX auditables residen en `replica/design/tokens.json` (49 pares verificados con `contrast.py`: **0 fallos WCAG 2.2 AA**).

## 1. Tokens Semánticos OKLCH (`src/app/globals.css`)

| Token CSS | Propósito | Modo Claro (`:root`) | Modo Oscuro (`.dark`, default gimnasio) |
| :--- | :--- | :--- | :--- |
| `--canvas` | Fondo principal de la app | `oklch(0.9700 0.0065 95.0)` | `oklch(0.1420 0.0025 264.0)` |
| `--surface` | Tarjetas, paneles y filas elevadas | `oklch(1.0000 0.0000 89.9)` | `oklch(0.1860 0.0045 264.0)` |
| `--elevated` | Modales y tarjetas destacadas | `oklch(1.0000 0.0000 89.9)` | `oklch(0.2180 0.0055 264.0)` |
| `--subtle` | Inputs, pistas y badges neutros | `oklch(0.9380 0.0085 95.0)` | `oklch(0.2360 0.0065 264.0)` |
| `--foreground` | Texto principal | `oklch(0.1750 0.0040 264.0)` | `oklch(0.9700 0.0050 95.0)` |
| `--foreground-secondary` | Texto de apoyo | `oklch(0.3650 0.0100 264.0)` | `oklch(0.8320 0.0080 264.0)` |
| `--muted` | Placeholders y metadatos | `oklch(0.4550 0.0120 264.0)` | `oklch(0.6780 0.0110 264.0)` |
| `--accent` | Texto/iconos de énfasis (Naranja Forja / Cobre) | `oklch(0.5150 0.1750 42.0)` | `oklch(0.7350 0.1850 45.0)` |
| `--accent-fill` | Botón primario CTA (Naranja Forja) | `oklch(0.6950 0.2050 43.0)` | `oklch(0.6950 0.2050 43.0)` |
| `--on-accent` | Tinta oscura sobre `--accent-fill` (`> 7:1 AAA`) | `oklch(0.1450 0.0030 264.0)` | `oklch(0.1420 0.0025 264.0)` |
| `--positive` | Progresión positiva / listo | `oklch(0.4650 0.0980 168.0)` | `oklch(0.8250 0.1550 165.0)` |
| `--positive-subtle` | Fondo suave positivo | `oklch(0.9520 0.0180 168.0)` | `oklch(0.2450 0.0360 168.0)` |
| `--warning` | Precaución / offline en cola | `oklch(0.4850 0.1250 58.0)` | `oklch(0.8369 0.1644 84.4)` |
| `--warning-subtle` | Fondo suave precaución | `oklch(0.9640 0.0220 72.0)` | `oklch(0.2550 0.0360 74.0)` |
| `--danger` | Evitar / retroceso / error | `oklch(0.5050 0.1880 26.0)` | `oklch(0.7050 0.1750 22.0)` |
| `--danger-subtle` | Fondo suave peligro | `oklch(0.9560 0.0200 22.0)` | `oklch(0.2450 0.0480 22.0)` |
| `--border` | Separadores hairline | `oklch(0.8850 0.0090 95.0)` | `oklch(0.2680 0.0080 264.0)` |
| `--border-strong` | Bordes de inputs y `:focus-visible` (`>= 3:1`) | `oklch(0.5150 0.0080 95.0)` | `oklch(0.5680 0.0120 264.0)` |

## 2. Tipografía, Numerales Atléticos y Superficies

- **Display / Títulos**: `Space Grotesk` con tracking tenso (`-0.03em`) y peso audaz.
- **Cuerpo / UI**: `Plus Jakarta Sans`, medida controlada (`65–75ch`).
- **Cifras deportivas**: `JetBrains Mono` con `tabular-nums` en pesos (`kg`/`lb`), reps, `RIR`, `e1RM`, `Net Progression`, racha semanal y temporizador.
- **Superficies mecanizadas**: `.il-surface` (borde superior especular de `1px`), `.il-hero-forge` y `.il-hero-live` (luz radial sutil sin degradados neón).

## 3. Ergonomía Táctil, Radios y Espaciado

- **Objetivo táctil mínimo**: `44x44px` (`min-h-11 min-w-11`) en todos los controles interactivos.
- **Radios**: `rounded-xl` (`12px`) en botones e inputs; `rounded-2xl` (`16px`) en tarjetas; `rounded-full` en `StatusBadge` e indicadores semanales.
- **Viewport**: `min-h-dvh` y `safe-area` insets (`viewport-fit=cover`). Nunca `100vh`.

## 4. Indicadores Multi-Señal (WCAG 1.4.1)

Nunca comunicar estado únicamente con color. Todo indicador de `StatusBadge` combina **color semántico + icono Lucide + símbolo/etiqueta**:

- Progresión positiva: `TrendingUp` + `+2 ▲` + etiqueta (`Mejora`).
- Retroceso: `TrendingDown` + `-1 ▼` + etiqueta (`Retroceso`).
- Alerta de lesión `avoid`: `Ban` + `Evitar`.
- Alerta de lesión `caution`: `AlertTriangle` + `Precaución`.
- Cobertura anatómica faltante: `HelpCircle` + `Cobertura desconocida`.
- Estado offline / outbox pendiente: `CloudOff` + `Offline · En cola`.

## 5. Anti-Patrones Prohibidos

- Gradientes neón/púrpura decorativos sin función.
- Emojis usados como iconos de interfaz (usar exclusivamente `lucide-react`).
- Valores hexadecimales o clases crudas de Tailwind (`bg-blue-600`, `text-gray-500`) dentro de archivos `.tsx`.
- Jerga interna de base de datos o cola de sincronización como KPI protagonista en la pantalla principal del atleta.
- Tarjetas anidadas innecesarias o skeletons sin altura reservada que provoquen `CLS > 0.1`.
