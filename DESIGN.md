# DESIGN.md — Sistema de Diseño de IronLedger

Fuente única de verdad visual para **IronLedger** (PWA de entrenamiento de fuerza offline-first). Identidad propia basada en neutros **Grafito / Marfil** con acento **Azul Cobalto** y semántica sobria (**Teal**, **Ámbar**, **Carmesí**), completamente diferenciada de paletas verdes del nicho.

Los equivalentes HEX auditables residen en `replica/design/tokens.json` (49 pares verificados con `contrast.py`: **0 fallos WCAG 2.2 AA**).

## 1. Tokens Semánticos OKLCH (`src/app/globals.css`)

| Token CSS | Propósito | Modo Claro (`:root`) | Modo Oscuro (`.dark`, default gimnasio) |
| :--- | :--- | :--- | :--- |
| `--canvas` | Fondo principal de la app | `oklch(0.9818 0.0054 95.1)` | `oklch(0.1864 0.0088 264.3)` |
| `--surface` | Tarjetas, paneles y filas elevadas | `oklch(1.0000 0.0000 89.9)` | `oklch(0.2217 0.0126 264.3)` |
| `--subtle` | Inputs, badges neutros y hovers | `oklch(0.9515 0.0067 97.4)` | `oklch(0.2639 0.0161 264.2)` |
| `--foreground` | Texto principal | `oklch(0.1998 0.0086 264.4)` | `oklch(0.9635 0.0067 97.4)` |
| `--foreground-secondary` | Texto de apoyo | `oklch(0.3934 0.0255 264.2)` | `oklch(0.8443 0.0149 264.5)` |
| `--muted` | Placeholders y metadatos | `oklch(0.4670 0.0294 265.3)` | `oklch(0.7110 0.0250 264.4)` |
| `--accent` | Texto/iconos de énfasis | `oklch(0.4882 0.2172 264.4)` | `oklch(0.7137 0.1434 254.6)` |
| `--accent-fill` | Botón primario (CTA) | `oklch(0.4882 0.2172 264.4)` | `oklch(0.4882 0.2172 264.4)` |
| `--on-accent` | Texto sobre `--accent-fill` | `oklch(1.0000 0.0000 89.9)` | `oklch(1.0000 0.0000 89.9)` |
| `--positive` | Progresión positiva / listo | `oklch(0.4767 0.0799 185.6)` | `oklch(0.7845 0.1325 181.9)` |
| `--positive-subtle` | Fondo suave positivo | `oklch(0.9562 0.0150 186.7)` | `oklch(0.2649 0.0304 188.5)` |
| `--warning` | Precaución / offline en cola | `oklch(0.4794 0.1194 54.5)` | `oklch(0.8369 0.1644 84.4)` |
| `--warning-subtle` | Fondo suave precaución | `oklch(0.9665 0.0199 70.0)` | `oklch(0.2627 0.0357 74.2)` |
| `--danger` | Evitar / retroceso / error | `oklch(0.5003 0.1821 29.5)` | `oklch(0.7106 0.1661 22.2)` |
| `--danger-subtle` | Fondo suave peligro | `oklch(0.9563 0.0186 21.6)` | `oklch(0.2469 0.0467 21.0)` |
| `--border` | Separadores sutiles | `oklch(0.8754 0.0111 95.2)` | `oklch(0.3244 0.0229 264.2)` |
| `--border-strong` | Bordes de inputs y `:focus-visible` (`>= 3:1`) | `oklch(0.5552 0.0296 266.4)` | `oklch(0.5923 0.0310 265.3)` |

## 2. Tipografía y Numerales Tabulares

- **Sans principal**: pila del sistema limpia (`ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`) sin bloqueo de descarga en modo avión; preparada para enlazar fuentes abiertas locales/Google Fonts cuando corresponda.
- **Monospace / Cifras**: toda cifra de peso (`kg`/`lb`), repeticiones, `RIR`, `e1RM`, `Net Progression` y temporizador usa `tabular-nums` para evitar saltos horizontales durante la ejecución.
- **Escala**:
  - Título de vista: `1.5rem` (`text-2xl`), `font-semibold`, `tracking-tight`.
  - Título de tarjeta / ejercicio: `1rem` (`text-base`), `font-semibold`.
  - Cuerpo / controles de serie: `0.9375rem`–`1rem` (`text-[15px]`–`text-base`), legible a distancia de brazo en el gimnasio.
  - Etiquetas / metadatos: `0.75rem`–`0.8125rem` (`text-xs`–`text-[13px]`).

## 3. Ergonomía Táctil, Radios y Espaciado

- **Objetivo táctil mínimo**: `44x44px` (`min-h-11 min-w-11`) en todos los controles interactivos (`Button`, selectores de serie, `±15 s`, confirmación y navegación).
- **Radios**: `rounded-xl` (`12px`) en botones e inputs; `rounded-2xl` (`16px`) en tarjetas; `rounded-full` en `StatusBadge`.
- **Viewport**: usar siempre `min-h-dvh` y `safe-area` insets (`viewport-fit=cover`). Nunca `100vh`.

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
- Skeletons sin altura reservada que provoquen `CLS > 0.1`.
- Ocultar errores de sincronización o convertir valores `null` de peso/esfuerzo en `0`.
