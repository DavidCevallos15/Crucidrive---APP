# Constitución de CruciDrive

Reglas no negociables. Cambiarlas requiere editar este archivo y registrarlo en `REGISTRO_CAMBIOS.md`.

1. **Spec primero.** Ninguna funcionalidad se implementa sin `spec.md` aprobada. Si cambia el alcance, se edita la spec antes que el código.
2. **El servidor es la fuente de verdad** para tarifas, estados de viaje y permisos. El cliente nunca decide precios ni transiciones.
3. **Seguridad por defecto.** JWT en toda ruta REST y conexión de socket; RLS activo en todas las tablas; ningún secreto en el repo (`.env` fuera de git, `.env.example` siempre al día); rate limiting en endpoints críticos.
4. **LOPDP.** Consentimiento explícito y con fecha antes de recolectar cédula o GPS. El GPS histórico se asocia a un ID anónimo, nunca al nombre. Acceso a datos personales solo por rol.
5. **Presupuesto.** Máx. 15 MB de datos móviles por conductor y jornada. Infraestructura del piloto ≤ 25 USD/mes.
6. **UI de campo.** Botones grandes, contraste alto, modo ligero sin blur para teléfonos modestos. El estado "sin conexión" siempre es visible.
7. **Todo criterio de aceptación tiene una prueba** (unitaria, de integración o E2E). Sin prueba, el criterio no se considera cumplido.
8. **Stack fijo:** Expo/React Native + TypeScript (frontend), Node.js + Express + Socket.io (backend), Supabase (Postgres + PostGIS + Auth). No se añaden Docker, Kubernetes, Redis ni servicios nuevos sin una spec que lo justifique.
9. **Migraciones SQL versionadas** en `supabase/migrations` (convención de Supabase CLI). El esquema debe poder recrearse en una BD vacía con un comando. `backend/database.sql` queda obsoleto.
10. **Trazabilidad.** Cada tarea terminada deja una entrada en `REGISTRO_CAMBIOS.md` con commit y evidencia.

## Decisiones tomadas (8 oct 2026)
- D-02: **Mapa en Android con Google Maps** vía `react-native-maps` (ya integrado). Google indica que el uso móvil del Maps SDK for Android no tiene límite, pero exige API key restringida al paquete `com.crucidrive.app` y cuenta de facturación activa. **Ampliada el 19 nov 2026 (018, Enmienda 1):** la app web también usa Google Maps, con otra clave restringida a `app.tricimoto.app` y un tope diario de cargas para quedar dentro del cupo gratuito. OpenStreetMap queda como respaldo.
- D-03: **Solo tricimotos en el MVP.** Cobro por persona y en efectivo (precisado en D-08). Las motos y el cobro por viaje quedan fuera hasta después del piloto.
- D-04: **Conductores aprobados por un administrador** (cédula, placa, foto). Sin auto-registro por SMS.
- D-05: **El SOS abre una llamada al 911 (ECU 911)** y además registra la alerta con ubicación para el panel admin. La app no sustituye al 911.
- D-08 (8 oct 2026; **modificada por D-23**): **Tarifa = 0,50 USD × número de personas.** No hay precio fijo por ruta, sector ni distancia. El precio unitario vive en `zonas.precio_por_persona` y lo aplica un trigger de la BD al crear el viaje (el cliente no lo decide). Sin tope de capacidad por regla de negocio; 20 pasajeros es solo una barrera técnica anti-abuso. Los sectores (La Boca, Las Gilces, Los Arenales, Malecón de Crucita, La Loma) sirven para ubicar y despachar, no para fijar el precio; el usuario puede añadir una referencia de texto libre del destino. Para elegir negocios o lugares concretos se usará un **catálogo propio** (D-09), sin API de pago.
- D-06: **Backend con cliente Supabase por usuario** (JWT del usuario, RLS aplica). La clave de servicio solo en el servidor y solo para tareas del sistema.

- D-09 (8 oct 2026): **Selector de negocios sin costo.** Nada de Google Places (se cobra por búsqueda). Se carga una vez un catálogo de lugares de Crucita desde OpenStreetMap (Overpass API, licencia ODbL: atribuir "© OpenStreetMap") a una tabla `lugares` en Supabase; la búsqueda es local (`pg_trgm`), no consume datos del mapa y no tiene costo por uso. El admin puede añadir lugares que falten y, si no hay coincidencia, el usuario escribe una referencia en texto libre. El mapa sigue siendo Google Maps (D-02; el SDK móvil es gratuito). Se especifica en `003-despacho`.

- D-11 (8 oct 2026): **Asignación mixta del conductor.** El servidor ofrece el viaje de uno en uno a los 3 candidatos más cercanos al origen (15 s cada uno); si ninguno acepta, avisa a la vez a los demás disponibles y gana el primero. A los 2 minutos sin conductor la solicitud se cierra. El número de candidatos y los tiempos son parámetros del servidor. Se especifica en `003-despacho`.

- D-12 (9 oct 2026): **Avisos con la app cerrada por el servicio de avisos de Expo** (entrega por FCM; se configura en EAS con las credenciales de Firebase). Es gratis para el piloto y no hace falta un servicio propio nuevo. Los avisos no llevan teléfono ni nombre del pasajero. Se especifica en `004-tracking-push`.

- D-13 (9 oct 2026): **Frecuencia de ubicación adaptativa.** Cada 5 s con la app abierta. En segundo plano, cada 10 s en movimiento y cada 30 s detenido, dentro de la ventana de 60 s del despacho. Los valores son parámetros del servidor. Se especifica en `004-tracking-push`.

## Ampliación solicitada (20 oct 2026)

- D-14: **Encomiendas en tricimoto, con precio acordado con el conductor**, según instrucciones directas de David. D-08 conserva su vigencia para pasajeros; una encomienda no tiene tarifa por persona ni se representa como gratuita. La app no fija ni registra el importe negociado. Se formaliza en `009-experiencia-encomiendas`, con revisión documental y validaciones pendientes descritas allí; no cambia los vehículos admitidos por D-03. **Modificada por D-19 (4 nov 2026):** cuando se implemente `013-encomiendas-contraoferta`, el precio se acuerda dentro de la app y queda registrado. Hasta entonces rige este texto.

- D-15 (20 oct 2026): **Lista de ofertas para el conductor, sin quitar D-11.** Un conductor puede tener hasta 3 ofertas abiertas a la vez (parámetro del servidor) y las ve en una lista para aceptar o rechazar cada una. El orden por cercanía, los 3 candidatos de uno en uno, los 15 s y el aviso abierto de D-11 no cambian. Reemplaza el criterio 7 del 003. Se especifica en `010-ajustes-de-campo`.
- D-16 (21 oct 2026, ajustada el 26 oct): **Backend de prueba en una VM de Azure for Students** (una sola instancia, systemd y HTTPS con Caddy y `sslip.io` o la etiqueta DNS de Azure), para las pruebas de campo sin la PC de David. Primero se pensó en una e2-micro de Google Cloud; David ya tenía su VM `crucidrive-api` en Azure y la usó. No es el hosting del piloto. Se especifica en `008-piloto/backend-de-prueba.md`.
- D-17 (26 oct 2026): **Actualizaciones por aire con EAS Update en las pruebas.** El APK `preview` recibe cambios de JavaScript e imágenes sin reinstalar, con un canal por entorno (`preview` y `production`) y versión de ejecución por `appVersion`: si se toca código nativo, se sube la versión y se genera APK nuevo. Las variables `EXPO_PUBLIC_*` se incrustan al publicar con `--environment`. Descartados: depender solo de la Play Store y un servidor propio de actualizaciones. Se especifica en `008-piloto/actualizaciones-por-aire.md`.

## Decisiones del 4 nov 2026 (auditoría contra el handbook de inDrive)

Salen de revisar el handbook público de inDrive (github.com/inDriver/handbook, licencia MIT) y la herramienta REA (github.com/morluto/rea). **No se hizo ingeniería inversa del APK ni del tráfico de inDrive**: viola sus términos y el propio aviso de REA lo excluye. Se adoptan principios documentados, no su infraestructura. Las tres decisiones están aprobadas por David; cada spec que salga de ellas sigue necesitando su aprobación (regla 1).

- D-18: **Principios del handbook de inDrive como norma de seguridad y arquitectura, a la escala del piloto.**
  - Los datos creados por usuarios no usan IDs incrementales. Los catálogos sí pueden.
  - El mapa en vivo y los eventos de socket llevan el mínimo de datos personales.
  - El teléfono y los datos de la otra parte solo los ven las partes del viaje, y solo mientras hacen falta.
  - Pedir, cancelar y aceptar tienen límite por usuario (`user_id`), además del límite por IP.
  - Los errores no muestran detalles internos.
  - Las respuestas 429 llevan `Retry-After`.
  - Hay un registro de acceso con `user_id`, ruta, IP y user-agent para detectar abuso, sin datos personales.
  - La app no revela si un correo o teléfono ya está registrado.
  - **Límite:** nada de Kafka, Kubernetes, Redis, geo-distribución ni outbox (regla 8). Se especifica en `007-hardening`.
- D-19: **Encomiendas con contraoferta. Modifica D-14.**
  - En una encomienda, el pasajero propone un precio, los conductores lo aceptan o contraofertan, y el pasajero elige.
  - La app registra el precio acordado. Solo lo ven las dos partes y el administrador.
  - Los viajes de pasajeros siguen con D-08 (0,50 USD × persona, fijado por la BD).
  - No hay pagos dentro de la app: el cobro sigue en efectivo.
  - Se especifica en `013-encomiendas-contraoferta`.
- D-20: **REA solo sobre el APK propio.**
  - Se usa REA (`npx rea-agents setup`, Node ≥ 22.23.4, JDK + JADX) únicamente sobre el APK `preview` de CruciDrive, para auditar el manifest, los permisos, los componentes exportados, la firma y la restricción de la key de Maps.
  - **Nunca sobre apps de terceros.**
  - El bundle JS de Expo va en bytecode Hermes, que REA no lista: no se promete decompilar el JS.
  - Se especifica en `007-hardening`.

- D-10 (cerrada el 4 nov 2026, E4 del 007): **sin la protección de contraseñas filtradas**, que pide un plan de pago de unos 25 USD/mes, igual a todo el presupuesto del piloto. En su lugar: contraseña de mínimo 10 caracteres, con letras y números, en la app y en Supabase Auth. Se reevalúa si el piloto crece.
- D-01 (cerrada el 4 nov 2026, E5 del 007): **el backend sigue en JavaScript (CommonJS)**, con JSDoc y `// @ts-check` por archivo, revisado en el CI. Se descartó migrar a TypeScript antes del piloto (4 a 6 días, cambia la compilación y el despliegue). Se puede reconsiderar después del piloto.

## Decisiones del 19 nov 2026

- D-21: **Pedir por SMS cuando no hay internet**, solo si el pasajero lo activa.
  - La app abre la aplicación de mensajes con el texto listo y la persona lo envía. La app no pide el permiso de enviar SMS.
  - El SMS lo paga el pasajero con su saldo, como un SMS nacional.
  - Un número celular propio en Ecuador recibe los SMS y los pasa al servidor. Se acepta como servicio nuevo (regla 8) dentro del presupuesto del piloto (regla 5).
  - El servidor aplica las mismas reglas que en la app: tarifa (D-08), despacho (D-11 y D-15), sanción y topes por usuario.
  - Los conductores siguen recibiendo las ofertas por la app; no hay despacho por SMS.
  - Se especifica en `017-pedido-sin-internet`.

## Decisiones del 27 nov 2026

- D-22: **Comisión de la plataforma con créditos prepagos del conductor. Precisa D-03 y D-19.**
  - Los pasajeros siguen pagando en efectivo al conductor (D-03, D-08, D-14 y D-19 no cambian para ellos).
  - Cada conductor tiene un saldo de créditos; el servidor descuenta una comisión fija al aceptar: 0,10 USD por viaje y 0,20 USD por encomienda. Bono de bienvenida de 2 USD, una vez por cédula. Los montos son parámetros que cambia el administrador.
  - Si el pasajero cancela antes de iniciar, la comisión se devuelve; si cancela el conductor, no.
  - **Sin compras dentro de la tienda (Google Play Billing ni Apple):** la tienda retiene una parte de cada recarga. Las recargas se pagan por DeUna, transferencia, depósito o efectivo, y las acredita el administrador con el comprobante. La app no muestra enlaces ni datos de pago.
  - El cobro empieza apagado y lo activa el administrador.
  - Se especifica en `020-pagos-y-comisiones`. **Enmienda 1 (28 nov 2026):** «Mis créditos» puede abrir el chat de WhatsApp de soporte para pedir una recarga; es contacto, no enlace de pago, y los datos de pago solo se dan dentro de ese chat.

## Decisiones abiertas
- D-07: aliado institucional (cooperativa de tricimotos o GAD de Crucita). Pendiente del paso 0.

## Decisión del 26 dic 2026

- D-23: **Tarifa por destino, con mínimo por viaje y tarifa nocturna. Modifica D-08.** El precio normal sigue en 0,50 USD por persona. Algunos destinos cuestan más, La Boca tiene un mínimo por viaje y de noche hay un precio mínimo por persona. Los valores viven en la BD (`zonas` y `tarifas_destino`) y los aplica una sola función (`cotizar_viaje`), que usan la app para mostrar y el trigger para cobrar. Las encomiendas siguen a convenir (D-14). Se especifica en `024-tarifas-por-destino`.
