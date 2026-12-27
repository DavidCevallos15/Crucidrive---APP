# 023 · Descargar la app desde tricimoto.app

Estado: **Aprobada por David el 28 nov 2026**, G1 a G4 con las propuestas. Se redactó como «022» el mismo día y se renumeró. Precisión al implementar: la portada muestra «Descargar la app», que lleva a `/descargar`; así el enlace de Google Play vive en un solo lugar (G1) sin cambiar la CSP del 019.

## Por qué
La portada de `tricimoto.app` solo decía que la app «pronto estará disponible». Cuando la app esté en Google Play, conductores y pasajeros de Crucita necesitan un enlace corto para dictar, imprimir en stickers y mandar por WhatsApp. Si ese enlace existe desde ahora, el material impreso no hay que rehacerlo el día de la publicación.

## Historias
- Como **pasajero o conductor con Android**, quiero entrar a `tricimoto.app` o escanear un QR y llegar directo a la app en Google Play.
- Como **usuario de iPhone**, quiero que la misma página me lleve a la app web (`app.tricimoto.app`, 018).
- Como **David**, quiero activar Google Play cuando la app esté publicada, sin rehacer la página ni el material impreso.

## Reglas
- Dirección corta y fija: `tricimoto.app/descargar`. Es la que se imprime y se comparte.
- **Antes de publicar en Play:** «Próximamente en Google Play» (sin enlace roto) y el acceso a la app web.
- **Después de publicar:** en Android, `/descargar` lleva directo a la ficha (paquete `com.crucidrive.app`); en otros equipos se ve el botón «Descargar en Google Play».
- En iPhone, la página muestra primero la app web.
- La página cumple el 019: enlaces legales, sin cookies ni scripts externos, mismas cabeceras.

## Criterios de aceptación
1. **Dado** que la app aún no está en Play, **cuando** alguien abre `tricimoto.app` o `tricimoto.app/descargar`, **entonces** ve «Próximamente en Google Play» y un botón a la app web, sin ningún enlace roto.
2. **Dado** que David puso el enlace de Play, **cuando** alguien con Android abre `tricimoto.app/descargar`, **entonces** llega a la ficha de CruciDrive en Google Play.
3. **Dado** cualquier momento, **cuando** alguien abre la portada, **entonces** ve «Descargar la app» (lleva a `/descargar`) y «Usar en el navegador».
4. **Dado** un iPhone, **cuando** abre `tricimoto.app/descargar`, **entonces** ve primero cómo usar la app web e instalarla en la pantalla de inicio.
5. **Dado** el cambio, **cuando** se revisan las cabeceras y los enlaces legales, **entonces** siguen iguales a los del 019.
6. **Dado** el enlace de confirmación de correo (015), **cuando** vuelve a la portada, **entonces** sigue mostrando «Tu correo quedó confirmado» o «El enlace ya no sirve».

## Fuera de alcance
- ~~Descarga directa del APK desde la web.~~ Incluida por la Enmienda 1.
- App en App Store.
- Una landing de marketing completa.

## Decisiones (aprobadas el 28 nov 2026)
- **G1 · Cómo se activa:** `PLAY_URL` en `web/descargar.html` (vacío = «Próximamente»). El día de la publicación se cambia en un PR de una línea.
- **G2 · Indexación:** se mantiene `noindex` hasta que la app esté en Play; ese día se quita.
- **G3 · QR impreso:** siempre a `tricimoto.app/descargar`, nunca directo a Play.
- **G4 · Medición:** sin analítica en la web.

## Enmienda 1 · APK directo con enlace permanente (26 dic 2026)
Pedida por David en el chat: «Hazlo permanente abierto a update».

**Por qué:** la app aún no está en Google Play y los enlaces de EAS vencen a los 14 días. Lo que se comparte por WhatsApp con los conductores dejaba de funcionar.

- **Regla:** `tricimoto.app/apk` descarga siempre el APK más reciente. La dirección no cambia al publicar otra versión.
- **Criterio 7. Dado** que la app no está en Play, **cuando** alguien abre `/descargar`, **entonces** ve «Descargar para Android» con los pasos de instalación, además de «Próximamente en Google Play».
- **Criterio 8. Dado** un APK nuevo publicado, **cuando** alguien usa el mismo enlace, **entonces** baja la versión nueva.
- **Criterio 9. Dado** que David puso `PLAY_URL`, **cuando** alguien abre `/descargar`, **entonces** ya no ve el APK directo.
