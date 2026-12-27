# 023 · Tareas

- [x] **T1 · `/descargar` con «Próximamente», app web y redirección a Play en Android (criterios 1, 2 y 4).** *Prueba:* `frontend/tests/descarga023.test.ts`; revisado con Playwright en Pixel 5, iPhone 13 y escritorio, también con `PLAY_URL` puesto (Android redirige; iPhone y escritorio ven el botón).
- [x] **T2 · Portada con «Descargar la app» y «Usar en el navegador», sin tocar la vuelta del correo ni la CSP (criterios 3, 5 y 6).** *Prueba:* `descarga023.test.ts`.
- [ ] **T3 · Al publicar en Play:** `PLAY_URL`, distintivo oficial de Google Play y quitar `noindex`.
- [ ] **T4 · Enmienda 1: `/apk` y botón «Descargar para Android» (criterios 7 a 9).** *Prueba:* `descarga023.test.ts`; con el PR desplegado, `tricimoto.app/apk` baja el APK.
- [ ] **T5 · Antes del 9 ene 2027:** David crea el release `apk-2026-12-26` con `CruciDrive.apk` y `/apk` pasa a apuntar a GitHub Releases. *Prueba:* `tricimoto.app/apk` baja el APK del release.
