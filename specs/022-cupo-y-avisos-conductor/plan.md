# 022 · Plan

Una migración (`0022_cupo_y_avisos.sql`), un controlador nuevo, dos métodos en el módulo de avisos, dos ganchos en el despachador y cuatro piezas de interfaz. Sin dependencias nuevas.

## Base de datos (`0022`)
- `parametros_cobro`: `umbral_aviso` (1,00), `avisos_desde` (6), `avisos_hasta` (21), `recordatorio_hora` (7), `demanda_cada_min` (45), `demanda_max_dia` (4), con CHECK de rango y `avisos_desde < avisos_hasta`. Permiso de `update` por columna, como en la 0020 (la política ya limita al admin).
- `perfiles.avisos_demanda boolean default true`, con `grant select, update (avisos_demanda)`; `perfiles_update_propio` (0005) limita la fila.
- `avisos_conductor (id, conductor_id, tipo, enviado_en)`: registro de lo enviado, sin datos del pasajero. RLS: lectura propia o admin; nadie escribe salvo las funciones `security definer`.
- `private.tomar_avisos_saldo(p_conductor)`: si el cobro está activo y es horario, elige a quién avisar y **registra en la misma operación** (con `pg_advisory_xact_lock` para que la tarea periódica y una aceptación no avisen dos veces). «Desde la última recarga» = último `bono`, `recarga` o `ajuste` positivo; una devolución de 0,10 no cuenta, para que una cancelación no reabra el aviso.
- `private.tomar_avisos_demanda()`: aprobados, `tricimotos.estado = 'inactivo'`, `avisos_demanda`, con cupo (si el cobro está activo), dentro del horario, intervalo y tope diario. Registra y devuelve.
- `private.cupo_conductores()`: solo admin; todos los conductores con aprobación, saldo, cupo, viajes que alcanzan, última recarga y servicios de 7 días.
- Envolturas `public.*` `security invoker`. `tomar_avisos_*` solo para `service_role` (tarea del sistema, como el despacho); `cupo_conductores` para `authenticated` (la función exige admin).
- *Descartado:* calcular los avisos en el backend con varias consultas: dos procesos podrían avisar dos veces. *Descartado:* triggers de la BD que llamen a Expo: haría falta `pg_net`, un servicio nuevo.

## Backend
| Ruta | Rol | Qué hace |
| --- | --- | --- |
| `GET /api/admin/conductores/cupo?cupo=` | admin | `rpc('cupo_conductores')` + `telefonos_admin`; va antes de `/conductores/:id` |
| `GET` y `PATCH /api/conductores/preferencias` | conductor | lee o cambia `avisos_demanda` de su fila |
| `PATCH /api/admin/creditos/parametros` | admin | acepta los 6 parámetros nuevos, con los rangos de los CHECK |

- `avisos.saldo(conductorId?)` y `avisos.demanda(sectorId)`: llaman a las RPC con la clave de servicio y envían por Expo. Nunca lanzan.
- Despachador: `aceptado()` → `avisar('saldo', conductor)`; cierre sin ninguna oferta enviada → `avisar('demanda', sector)`. `avisar` ya no puede detener el despacho aunque el módulo de avisos lance al instante.
- Revisión periódica cada 15 min (`AVISOS_CUPO_CADA_MIN`) para recordatorios y avisos que esperaban el horario. Repetirla no duplica: la BD registra.
- Canal de Android `cuenta`. Si la app aún no lo creó, Android usa el canal por defecto.
- `avisos/` y `despacho/` siguen sin `// @ts-check`: activarlo destapa deuda de tipos anterior (D-01); `cupoController.js` sí lo lleva.

## Frontend
- `AdminDriversScreen`: control «Por revisar» | «Cupo». `CupoConductores` lista, filtra y abre `wa.me` con el recordatorio. Toca la tarjeta → ficha.
- `CreditosConductorAdmin`: botones $3, $5 y $10 que llenan el monto.
- `AdminCreditsScreen` → `ParametrosAvisosAdmin` (solo si el backend devuelve los campos nuevos).
- `SettingsScreen` (conductor, en el teléfono): `PreferenciaAvisosDemanda` (se oculta si el backend no responde).
- `avisoOferta.ts`: tipos `cupo` (abre «Mis créditos») y `demanda` (abre la consola). `avisos.ts`: crea el canal `cuenta`.
- Todo es JavaScript: sale por EAS Update, sin APK nuevo.

## Orden de despliegue
1. Migración 0022 en producción (solo agrega; el backend de antes sigue igual).
2. Backend nuevo en la VM.
3. EAS Update y web. Si la app llega antes que el backend, la vista «Cupo» dice que falta actualizar el servidor y la preferencia no se muestra.
