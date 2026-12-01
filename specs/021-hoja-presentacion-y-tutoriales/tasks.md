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

## Enmienda 1 (30 nov 2026)

- [x] T9 · Spec y plan de la enmienda a partir del video del 30 nov 2026 → revisión de David en el PR.
- [x] T10 · Hoja que sigue al dedo con animación al soltar (criterios 20 a 23) → prueba: `altoDuranteArrastre`, `altoTrasSoltar` y `progresoHoja` en `tests/hojaPresentacion021.test.ts`; en la web a 390 × 844, arrastrar la cabecera a medias y ver la hoja a medio camino → hecho con Playwright a 390 × 844: 445 px abierta, 349 px a medio arrastre hacia abajo, 0 al soltar, 135 px a medio arrastre hacia arriba y 445 al soltar; un arrastre corto y lento no cambia nada. Arreglado en el camino: en la web, soltar un arrastre sobre «Ver opciones» también contaba como toque.
- [x] T11 · Punto en vivo nativo y web (criterios 24 a 27) → prueba: `radioPrecision` en la prueba; en la web, con ubicación simulada fuera de Crucita, punto, halo y círculo visibles tras «Mi ubicación» → hecho en un arnés con el código de `Map.web.tsx` y Google Maps sin clave (en local no hay clave web): punto, halo y círculo visibles, se mueve al cambiar la posición y sin halo con «Reducir movimiento». Nativo: lo dibuja `react-native-maps`; se ve en T13.
- [x] T12 · `npx tsc --noEmit` sin errores y `npm test` en verde → hecho: 652/652 (8 nuevas).
- [ ] T13 · **David:** en el APK `preview` (por aire) y en `app.tricimoto.app`: arrastrar la hoja despacio y soltar, y ver el punto azul moverse al caminar.
