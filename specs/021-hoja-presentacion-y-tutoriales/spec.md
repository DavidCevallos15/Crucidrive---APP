# 021 · Hoja del mapa plegable, presentación y tutoriales

Estado: **Solicitada por David el 28 nov 2026** con tres videos (Android y web, `app.tricimoto.app`). Implementada en el mismo PR que esta spec, como el 009: la revisión del PR es la aprobación. Si David cambia algo, se corrige primero aquí.

## Por qué
En los videos del 28 nov:

- **La hoja tapa el mapa.** En el pasajero, la hoja con el buscador y los sectores ocupa casi toda la pantalla. David intenta deslizarla hacia abajo para ver el mapa y no pasa nada. Tocar el mapa tampoco la baja.
- **No hay «mi ubicación».** Si el pasajero mueve el mapa, no tiene cómo volver a su posición.
- **Iniciar sesión está escondido.** Solo está al final del menú lateral. En la barra horizontal de arriba (presentación y mapa) no aparece.
- **La presentación solo se ve una vez.** Después no hay forma de volver a la pantalla de bienvenida, y desde ella no hay forma de regresar.
- **La ola corta el logo.** En la web, la marca aparece sin el ícono y la ola la cruza por la mitad antes de que se vea completa. El botón para saltarla dice «Omitir» y pasa desapercibido.
- **Nadie explica cómo se usa.** Un pasajero nuevo, un conductor nuevo y quien envía su primera encomienda entran sin saber qué hacer. Al conductor nadie le cuenta cómo funcionan los créditos ni que recibe un bono de 2 USD al ser aprobado (020).

## Historias
- Como **pasajero**, quiero bajar la hoja deslizándola o tocando el mapa, y subirla otra vez, para ver el mapa cuando quiera.
- Como **pasajero**, quiero un botón que me devuelva a mi ubicación en el mapa.
- Como **visitante**, quiero ver «Iniciar sesión» arriba, sin abrir el menú.
- Como **usuario**, quiero volver a la presentación de CruciDrive desde la app, y regresar desde ella.
- Como **usuario**, quiero ver la marca completa en la animación de la ola, poder salir de ella con un botón claro, y verla otra vez al cerrar sesión.
- Como **pasajero nuevo**, quiero unas pantallas cortas que me expliquen cómo pedir una tricimoto.
- Como **conductor nuevo**, quiero saber cómo registrarme, cómo funcionan los créditos y que recibo 2 USD de bienvenida.
- Como **quien envía su primera encomienda**, quiero saber cómo funciona antes de pedirla.

## Criterios de aceptación

### A. Hoja del mapa (pasajero)
1. **Dado** la hoja abierta, **cuando** el pasajero la desliza hacia abajo desde su cabecera, **entonces** se pliega: quedan a la vista la cabecera (sector y SOS) y una fila «¿A dónde vas?» (o el resumen del viaje), y el resto del mapa.
2. **Dado** la hoja abierta, **cuando** el pasajero toca el mapa, **entonces** la hoja se pliega y se cierra el teclado.
3. **Dado** la hoja plegada, **cuando** el pasajero la desliza hacia arriba o toca la fila o el asa, **entonces** se abre con lo que había escrito.
4. **Dado** la hoja plegada, **cuando** cambia el estado del viaje (aceptado, en curso, finalizado), cambia el panel o el servicio, **entonces** la hoja se abre sola para que no se pierda un aviso.
5. Deslizar la cabecera no activa el SOS, y mantener el SOS 2 segundos sigue funcionando.

### B. Mi ubicación
6. **Dado** el mapa del pasajero, **cuando** toca «Mi ubicación», **entonces** el mapa se centra en su posición. Sin permiso, se le pide; si lo niega, se le explica que puede activarlo en Configuración o elegir el sector a mano.
7. El botón queda sobre la hoja, a la derecha, con al menos 48 × 48 y nombre para lector de pantalla; sube y baja con la hoja.

### C. Iniciar sesión e Inicio
8. **Dado** un visitante sin sesión, **cuando** ve la presentación o el mapa, **entonces** la barra de arriba muestra «Iniciar sesión», que lleva al login.
9. **Dado** el mapa del pasajero, **cuando** toca «Inicio» (casa) en la barra de arriba o en el menú, **entonces** ve la presentación de CruciDrive con la ola, con o sin sesión.
10. **Dado** la presentación abierta desde la app, **cuando** toca «Regresar», **entonces** vuelve a donde estaba.

### D. Ola
11. La marca (ícono y nombre) se ve completa y quieta antes de que llegue la ola; la ola nunca la cruza por la mitad. En la web la animación espera a que cargue el ícono, con un máximo de 1,5 s.
12. La ola tiene un botón «Salir» visible, de 48 px de alto, que la termina al instante.
13. **Dado** un usuario que toca «Cerrar sesión», **cuando** la sesión se cierra, **entonces** ve la ola y la presentación, no el mapa. Si la sesión vence sola, se mantiene el destino actual (mapa público).
14. Con «Reducir movimiento» del sistema no hay ola (regla de 011).

### E. Tutoriales
15. **Dado** un pasajero que llega al mapa por primera vez, **entonces** ve el tutorial «Cómo pedir tu tricimoto»: destino, punto de salida, pasajeros y total, esperar al conductor, SOS.
16. **Dado** alguien que elige Encomienda por primera vez, **entonces** ve el tutorial «Cómo enviar una encomienda»: recogida y entrega, qué envías y quién recibe, precio por chat, entrega.
17. **Dado** un conductor nuevo (verificación o consola, lo que vea primero), **entonces** ve el tutorial «Empieza a conducir»: registro y aprobación, recibir viajes, créditos y comisión, recargas, y el **bono de 2 USD** de bienvenida al ser aprobado, una sola vez por cédula.
18. Cada tutorial sale una sola vez por teléfono, se puede saltar en cualquier paso, y se puede ver otra vez desde Ayuda.
19. Los tutoriales no muestran datos de pago, enlaces de pago ni QR (020, criterio 7) y no prometen tiempos de llegada.

## Fuera de alcance
- Cambiar montos de comisión o bono: siguen en el panel del administrador (020). El tutorial explica las reglas y remite a la pestaña Créditos para la cifra vigente.
- Tutorial con video o voz.
- Hoja plegable en la consola del conductor.
- Guardar en el servidor que alguien ya vio un tutorial: es una preferencia local, como la bienvenida (011).

## Enmienda 1 · Deslizar de verdad y punto en vivo (30 nov 2026)

Solicitada por David con el video del 30 nov 2026 (web, sin sesión, fuera de Crucita). Implementada en el mismo PR: la revisión del PR es la aprobación.

### Por qué
- **La hoja salta.** Al arrastrar la cabecera, la hoja no se mueve con el dedo o el mouse: no pasa nada hasta soltar y entonces cambia de golpe. No se siente como un deslizamiento.
- **No se ve dónde estás.** Fuera de Crucita el mapa no dibuja tu posición. «Mi ubicación» mueve el mapa a tu zona (en el video, Playa Prieta) pero no aparece ningún punto. Dentro de Crucita, en la web, el punto es un círculo fijo, sin la precisión ni el latido de Google Maps.

### Criterios de aceptación

#### F. Deslizar
20. **Dado** la hoja abierta o plegada, **cuando** el pasajero arrastra el asa, la cabecera o la fila plegada, **entonces** la hoja sigue al dedo (o al mouse) mientras arrastra. No pasa de su alto abierto ni baja de plegada.
21. **Cuando** suelta, si recorrió más de 36 px o fue un gesto rápido, la hoja termina de plegarse o abrirse con una animación corta (300 ms como máximo). Si no, vuelve a como estaba. Tocar el asa, «Ver opciones» o el mapa también anima.
22. Con «Reducir movimiento» la hoja sigue al dedo, pero al soltar cambia sin animación.
23. Siguen vigentes los criterios 3 a 5: lo escrito no se pierde, la hoja se abre sola ante un aviso y deslizar no activa el SOS.

#### G. Punto en vivo
24. **Dado** un pasajero que dio permiso de ubicación, **cuando** ve el mapa, **entonces** ve un punto azul con borde blanco en su posición, que se mueve en vivo, y un círculo azul claro con la precisión del GPS, como en Google Maps. También fuera de Crucita: el aviso «Estás fuera de la zona de servicio» no cambia.
25. En la web el punto tiene un halo que late; con «Reducir movimiento» no late.
26. «Mi ubicación» centra el mapa en ese punto (criterio 6).
27. El punto solo se dibuja en el teléfono. No envía ni guarda ninguna posición nueva.

### Fuera de alcance
- Punto en el respaldo de OpenStreetMap de la web: es un `iframe` y no admite dibujos propios.
- Seguir al pasajero con el mapa (modo navegación) y el cono de dirección.
- Una tercera posición intermedia de la hoja.
