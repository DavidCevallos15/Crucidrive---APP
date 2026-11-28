# 021 · Tareas

Cada tarea indica su prueba y se tilda solo al cumplirse.

- [x] T1 · Spec, plan y tareas a partir de los videos de David del 28 nov 2026 → revisión de David en el PR.
- [x] T2 · `HojaPlegable` y `utils/hojaMapa.ts` en las tres hojas del pasajero; tocar el mapa pliega (criterios 1 a 5) → prueba: `tests/hojaPresentacion021.test.ts` (gesto, llave de apertura) y en la web a 390 × 844: tocar el asa, deslizar abajo y arriba, tocar el mapa → hecho.
- [x] T3 · «Mi ubicación» con `animateToRegion` nativo y web (criterios 6 y 7) → prueba: posición del botón en la prueba y en la web (centra en Crucita con OpenStreetMap) → hecho.
- [x] T4 · «Iniciar sesión» en la barra del mapa y de la presentación; «Inicio» en el mapa y el menú; «Regresar» en la presentación; guardia sin redirigir `/bienvenida` (criterios 8 a 10) → prueba: `destinoGuardia` en la prueba y recorrido en la web → hecho.
- [x] T5 · Ola con marca completa, espera del ícono y «Salir»; despedida al cerrar sesión (criterios 11 a 14) → prueba: tramos y despedida en la prueba; capturas de la web cada 0,5 s → hecho. Ola de despedida sin probar con sesión real (necesita backend).
- [x] T6 · Tutoriales pasajero, encomienda y conductor, una vez por teléfono y repetibles desde Ayuda (criterios 15 a 19) → prueba: contenido, preferencia y ausencia de datos de pago en la prueba; capturas del paso del bono → hecho.
- [x] T7 · `npx tsc --noEmit` sin errores y `npm test` en verde → hecho: 611/611 (22 nuevas).
- [ ] T8 · **David:** en el APK `preview` (por aire): deslizar la hoja, tocar el mapa, «Mi ubicación» en Crucita, «Inicio» y «Regresar», cerrar sesión y ver la ola, y el tutorial del conductor con una cuenta nueva.
