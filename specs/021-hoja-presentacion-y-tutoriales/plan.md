# 021 · Plan

Solo frontend. Sin migraciones, endpoints, eventos de socket ni dependencias nuevas.

## A. Hoja plegable (`HojaPlegable`, `utils/hojaMapa.ts`)
- Componente que envuelve la cabecera fija (sector + SOS) y el cuerpo de cada hoja del mapa del pasajero: destino/origen, ficha y estado del viaje.
- Gesto: `Gesture.Pan()` de `react-native-gesture-handler` (ya instalado) sobre el asa y la cabecera, con `activeOffsetY ±12` y `failOffsetX ±24`. La decisión (`accionTrasDeslizar`) es una función pura: más de 36 px o más de 600 px/s.
  - Descartado: `@gorhom/bottom-sheet` (está en `package.json`). Cambia la estructura de tres hojas distintas y su altura dinámica, y el riesgo en Android no compensa para un pliegue de dos estados.
- Plegar oculta el cuerpo con `display: none`, no lo desmonta: lo escrito sigue al abrir.
  - Descartado: desmontar; se pierde el desplazamiento y el foco del buscador.
- `MapView.onPress` pliega y cierra el teclado. En el respaldo web de OpenStreetMap el iframe no entrega clics: se detecta con el `blur` de la ventana cuando el foco pasa al iframe.
- `llaveApertura(panel, servicio, estado)` abre la hoja sola cuando cambia algo importante (criterio 4).

## B. Mi ubicación
- `useLocation().getCurrentPosition()` (pide permiso si falta) y `mapRef.animateToRegion()`.
- Nativo: el `ref` ya llega a `react-native-maps`. Web: `Map.web.tsx` pasa a `forwardRef` con `useImperativeHandle({ animateToRegion })` (Google: `panTo` + `setZoom`; OpenStreetMap: región nueva del iframe).
- El botón se posiciona con `fondoBotonUbicacion(separación, alto de la hoja)` medido con `onLayout`. Va fuera de la hoja porque en Android un hijo fuera de los límites del padre no recibe toques.

## C. Iniciar sesión, Inicio y Regresar
- Mapa: barra superior con menú, «Inicio» (casa) y, sin sesión, «Iniciar sesión».
- Presentación (`WelcomeScreen`): barra horizontal con «Regresar» (si se abrió desde la app) e «Iniciar sesión» (sin sesión). En un teléfono, con «Regresar», la marca queda solo como ícono.
- Menú lateral: fila «Inicio: presentación».
- `destinoGuardia`: `/bienvenida` no redirige, con o sin sesión. `app/bienvenida.tsx` vuelve con `router.back()`.

## D. Ola
- `CoastalIntro`: marca entra (0–12 %), queda quieta (hasta 42 %), sale (52 %); la ola sube desde el 45 % y toca el centro cerca del 57 % (`olaLlegaAlCentro`). Duración 3,4 s (antes 2,4 s).
- Espera `onLoad` del ícono (`BrandLockup.onMarkLoad`), máximo 1,5 s.
- Botón «Salir ✕» arriba a la derecha, 48 px; en la web el aviso de cookies ocupa abajo a la izquierda.
- Despedida: `signOut` llama `marcarDespedida()`; `app/index.tsx` (también `/explorar`) la consume una vez al montarse y muestra la presentación con la ola. La marca caduca a los 15 s y se borra si el cierre falla. La sesión vencida no pasa por `signOut`: sigue al mapa público.
  - Descartado: cambiar el destino de la guardia a `/bienvenida`. Rompe el arreglo del cierre del 21 oct y sus pruebas, y afectaría también a la sesión vencida.

## E. Tutoriales
- `utils/tutoriales.ts`: contenido de los tres tutoriales y preferencia local `crucidrive:tutorial:<id>:v1` en `AsyncStorage`, igual que la bienvenida (011).
- `TutorialModal`: modal opaco, un paso por pantalla, «Saltar», «Atrás», «Siguiente»/«Entendido».
- `useTutorialPrimeraVez(id, activo)`: pasajero en `MapScreen` con Tricimoto; encomienda al elegir Encomienda; conductor en `VerificationScreen` y en `DriverConsoleScreen` (misma clave: sale una vez).
- Ayuda: sección «Tutoriales» para verlos otra vez.
- El bono (2,00 USD, una vez por cédula) y las reglas de comisión salen del 020. Las cifras de comisión no se escriben fijas: se remite a la pestaña Créditos, porque el administrador las cambia sin desplegar.

## Enmienda 1 · Deslizar de verdad y punto en vivo (30 nov 2026)

Solo frontend. Sin dependencias nuevas.

### F. Hoja que sigue al dedo
- `HojaPlegable` guarda el alto del cuerpo en un `useSharedValue` de Reanimated. Un `View` interno mide el alto abierto con `onLayout`; el `Animated.View` de afuera recorta con `overflow: hidden` y ese alto.
- El `Gesture.Pan` (asa, cabecera y fila plegada) mueve el alto en `onUpdate` con `altoDuranteArrastre` (puro, `'worklet'`). En `onEnd`, `accionTrasDeslizar` decide y `altoTrasSoltar` da el destino; se anima con `withTiming` de 260 ms y `ReduceMotion.System` (criterio 22).
- La fila «¿A dónde vas? · Ver opciones» se abre y se cierra con el mismo progreso, para que no salte al cambiar.
- Si cambia el contenido (resultados del buscador), el alto abierto se vuelve a medir y la hoja lo toma sin animar.
  - Descartado: `@gorhom/bottom-sheet`, por lo mismo que en A.
  - Descartado: `translateY` de toda la hoja. Deja un hueco abajo y el botón «Mi ubicación» y la barra de pestañas quedan desalineados.

### G. Punto en vivo
- Nativo: `showsUserLocation` siempre que haya permiso (antes solo dentro de Crucita). `react-native-maps` dibuja el punto azul de Google con su círculo de precisión y lo mueve solo.
  - Descartado: un `Marker` propio. Re-renderiza en JavaScript con cada posición y se ve distinto del de Google.
- Web (Google Maps): el `Marker` circular se cambia por un `OverlayView` con un `div` (punto, borde blanco y halo con `@keyframes`, apagado con `prefers-reduced-motion`), más un `google.maps.Circle` con la precisión (`radioPrecision`, puro: descarta valores inválidos o mayores a 2 km). Sigue con `navigator.geolocation.watchPosition`. El estilo se inyecta una vez; la CSP ya permite `style-src 'unsafe-inline'`.
- No hay cambios en `useLocation` ni en lo que se envía al servidor (criterio 27).
