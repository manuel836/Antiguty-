# Carpeta de planificación clean-room (`replica/`)

Esta carpeta concentra los artefactos de investigación pública, paridad funcional, identidad de marca y auditoría de contraste de **IronLedger**.

- `brand.json`: define el nombre provisional (`IronLedger`) y la lista de exclusión (`avoid`, `domains`, `colors`) para `sweep.py`.
- `design/tokens.json`: tokens de color en formato HEX verificables con `contrast.py` (49 pares, 0 fallos WCAG 2.2 AA en modo claro y oscuro).

Las referencias literales al referente comercial (`Tracked`, `Tracked Pro`, `Stay in the green`, `tracked.gg`, `docs.tracked.gg` y su paleta verde) viven **exclusivamente dentro de `replica/`**. El script `.agents/skills/replica-brand/sweep.py` audita el resto del repositorio para garantizar que ningún rastro de marca ni color competidor llegue a código, reglas o documentación de producto.
