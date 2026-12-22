---
trigger: glob
globs: "src/**/*.tsx, src/**/*.css"
description: "Convenciones de interfaz móvil para gimnasio, accesibilidad WCAG 2.2 AA, tokens Tailwind v4, temporizador sin deriva y Web APIs móviles."
---

# Reglas de UI/UX de Gimnasio y Accesibilidad (WCAG 2.2 AA)

1. **Tokens Semánticos Exclusivos**: Usar variables CSS de `DESIGN.md` mapeadas a Tailwind v4 (`bg-canvas`, `bg-surface`, `bg-subtle`, `text-foreground`, `text-positive`, `text-warning`, `text-danger`, `border-border`, `border-border-strong`). Cero hexadecimales ni utilidades de color crudas (como `bg-blue-600`) en componentes `.tsx`.
2. **Objetivos Táctiles de Gimnasio**: Todo botón interactivo de registro de serie, temporizador o navegación móvil debe medir al menos `44x44px` (`min-h-11 min-w-11`); jamás bajar del mínimo AA `24x24px` (WCAG 2.2 SC 2.5.8).
3. **Viewport y Teclado Móvil**: Usar `min-h-dvh` / `svh` en lugar de `100vh`, aplicar `safe-area` insets (`viewport-fit=cover`) y asegurar que los controles activos nunca queden tapados por barras fijas (WCAG 2.4.11 Focus Not Obscured).
4. **Cero Dependencia Única del Color**: Progresión neta, alertas de lesión (`avoid` / `caution`) y estado offline/sync deben combinar color + icono Lucide + texto o símbolo (`+3 ▲`, `-2 ▼`, `Evitar`, `Precaución`, `Offline · En cola`).
5. **Micro-ingeniería Móvil**:
   - Temporizador basado en `targetEndTimestamp = Date.now() + durationMs`, reconciliado en `visibilitychange`.
   - Screen Wake Lock API encapsulada con liberación segura y re-adquisición al volver a primer plano.
   - Audio del temporizador desactivado por defecto; no instanciar ni resumir `AudioContext` mientras el sonido esté apagado para evitar interrumpir música de fondo en iOS PWA. Cuando el usuario lo active, desbloquear en gesto táctil y gestionar `navigator.audioSession` solo si el navegador lo soporta.
   - `navigator.vibrate` siempre detrás de comprobación de soporte (`'vibrate' in navigator`).
6. **Estados Completos**: Cada pantalla debe implementar estados `loading` (skeletons con altura fija para `CLS <= 0.1`), `empty`, `filled`, `error`, `offline` y textos largos (`60+` caracteres) verificados en `390px` y `1440px`.
