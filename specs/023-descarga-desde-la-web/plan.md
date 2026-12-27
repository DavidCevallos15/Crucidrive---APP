# 023 · Plan

- `web/descargar.html`: página estática con el mismo estilo y la misma CSP que `index.html`. Un script en línea lee `PLAY_URL`: vacío → «Próximamente»; con valor → muestra el botón y, en Android, `location.replace(PLAY_URL)`. En iPhone mueve el bloque de Android al final.
- `web/index.html`: «Descargar la app» (→ `/descargar`) y «Usar en el navegador» (→ `app.tricimoto.app`). El manejo de la vuelta del correo (015) no cambia.
- `web/vercel.json` no cambia: `cleanUrls` ya sirve `/descargar` y las cabeceras aplican a todo.
- *Descartado:* `PLAY_URL` en un `.js` compartido: obligaría a abrir `script-src 'self'` en la CSP del 019. *Descartado:* redirección en `vercel.json`: no distingue Android de iPhone.
- *Pendiente al publicar:* distintivo oficial de Google Play (imagen local, por la CSP `img-src 'self' data:`), quitar `noindex` (G2) y poner `PLAY_URL`.

## Enmienda 1 · APK directo
- El APK se guarda en GitHub Releases con el nombre fijo `CruciDrive.apk`. `releases/latest/download/CruciDrive.apk` apunta siempre a la última versión marcada como *latest*.
- `web/vercel.json`: `/apk` → esa dirección, con redirección temporal (307) para poder cambiar el destino después.
- *Descartado:* enlace de EAS (vence a los 14 días). *Descartado:* Supabase Storage (el plan gratis limita cada archivo a 50 MB y el APK pesa unos 120 MB).
- Publicar otra versión: `deploy/actualizaciones.md`, sección «Publicar un APK nuevo en el enlace permanente».
