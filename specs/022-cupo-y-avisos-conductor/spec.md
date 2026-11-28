# 022 · Seguimiento de cupo y avisos al conductor

Estado: **Aprobada por David el 28 nov 2026**, C1 a C7 con las propuestas. Se redactó como «021» el mismo día; se renumeró porque el 021 ya era `021-hoja-presentacion-y-tutoriales`. Precisión al implementar: el aviso de demanda sale cuando un pedido **se cierra sin conductor porque no había ninguno disponible** (con D-11, un pedido sin candidatos se cierra al instante, así que no llega a haber «aviso abierto» sin conductores).

## Por qué
Con el cobro activo (020, D-22), un conductor sin saldo deja de recibir ofertas y nadie se entera hasta que el pasajero se queda sin tricimoto. David no vive en Crucita: necesita ver de un vistazo quién está por quedarse sin créditos y que la app avise sola al conductor, sin depender de que él revise a cada uno. Además, con pocos conductores conectados, hay pedidos que se cierran sin conductor (D-11) mientras otros conductores aprobados tienen la app cerrada. Un aviso oportuno, sin insistir de más, les dice que hay demanda.

## Estados de cupo
El cupo se calcula siempre en el servidor a partir del saldo y de los parámetros de cobro (020):

| Estado | Regla | Qué significa para el conductor |
| --- | --- | --- |
| **Con cupo** | saldo ≥ umbral de aviso | Recibe ofertas con normalidad |
| **Casi sin cupo** | saldo mínimo ≤ saldo < umbral de aviso | Recibe ofertas, pero le quedan pocos servicios |
| **Sin cupo** | saldo < saldo mínimo (0,20 USD hoy) | No puede ponerse disponible (020, criterio 2) |

El **umbral de aviso** es un parámetro que cambia el administrador (1,00 USD, unos 10 viajes o 5 encomiendas). Con el cobro inactivo, todos figuran «Con cupo» y no se envían avisos de saldo.

## Historias
- Como **administrador**, quiero una lista de conductores con su estado de aprobación, su estado de cupo, su saldo, los servicios que le alcanzan, su última recarga y sus servicios de los últimos 7 días, para saber a quién escribir.
- Como **administrador**, quiero filtrar por «Casi sin cupo» y «Sin cupo» y abrir WhatsApp con el mensaje ya escrito para ese conductor, para recordarle recargar en un toque.
- Como **administrador**, quiero acreditar las recargas más comunes (3, 5 y 10 USD) en pocos toques desde el teléfono.
- Como **conductor**, quiero que la app me avise cuando me quedan pocos créditos y cuando se me acaban, para recargar a tiempo.
- Como **conductor desconectado**, quiero enterarme cuando alguien pidió tricimoto y no había conductores, para conectarme, sin recibir avisos a toda hora.
- Como **conductor**, quiero poder apagar los avisos de pedidos cercanos sin perder los avisos de mi saldo.

## Reglas de negocio
- **Aviso «casi sin cupo»:** cuando el saldo baja del umbral de aviso. Uno por cada vez que cruza el umbral después de una recarga; si recarga y vuelve a bajar, se envía otra vez.
- **Aviso «sin cupo»:** cuando el saldo baja del mínimo. Luego, un recordatorio por día como máximo mientras siga sin cupo, a partir de las 07:00, y 3 avisos en total como máximo desde la última recarga. Puede decir cuántos pedidos quedaron sin conductor ese día.
- **Aviso de demanda («Alguien pidió en [sector] y no había conductores conectados»):** cuando un pedido se cierra sin conductor porque no había ninguno disponible. Lo reciben los conductores aprobados, desconectados, con cupo y con los avisos de demanda encendidos.
  - Como máximo uno cada 45 minutos y 4 por día por conductor.
  - Indica el sector, nunca el nombre, el teléfono ni el destino del pasajero (D-12).
  - No usa la ubicación del conductor desconectado: con la app cerrada no se rastrea su GPS (LOPDP).
- **Horario de avisos:** 06:00 a 21:00, hora de Ecuador. Fuera de él no hay avisos de demanda, y los de saldo esperan al horario siguiente (si para entonces el conductor recargó, ya no se envían).
- **Preferencias:** los avisos de saldo están siempre activos para conductores. Los de demanda se pueden apagar en Configuración y vienen encendidos.
- **Parámetros** que cambia el administrador sin desplegar: umbral de aviso, horario de avisos, hora del recordatorio, intervalo mínimo y tope diario de avisos de demanda.

## Criterios de aceptación
1. **Dado** el administrador en el panel, **cuando** abre «Conductores» → «Cupo», **entonces** ve por cada conductor su estado de aprobación, su estado de cupo, su saldo, los viajes que le alcanzan, la fecha de su última recarga y sus servicios de los últimos 7 días, y puede filtrar por estado de cupo.
2. **Dado** un conductor «Casi sin cupo» o «Sin cupo» con celular registrado, **cuando** el administrador toca «Recordar por WhatsApp», **entonces** se abre WhatsApp con el mensaje correspondiente ya escrito para ese número; la app no envía nada por su cuenta.
3. **Dado** el administrador en la ficha de un conductor, **cuando** elige una recarga rápida de 3, 5 o 10 USD, **entonces** solo tiene que indicar canal y número de comprobante, y aplican las mismas reglas del 020.
4. **Dado** el cobro activo, un conductor con 1,10 USD y umbral de 1,00 USD, **cuando** su saldo baja a 1,00 USD y luego a 0,90 USD, **entonces** recibe un solo aviso «casi sin cupo», al cruzar el umbral.
5. **Dado** un conductor cuyo saldo baja del mínimo, **cuando** pasan los días sin recargar, **entonces** recibe el aviso al quedarse sin cupo y luego un recordatorio por día como máximo, nunca fuera del horario y nunca más de 3 en total.
6. **Dado** un pedido que se cierra sin conductor porque no había ninguno disponible, **cuando** hay conductores aprobados desconectados con cupo y avisos de demanda encendidos, **entonces** cada uno recibe el aviso de demanda, salvo los que ya recibieron uno en los últimos 45 minutos o ya llegaron a 4 ese día.
7. **Dado** la hora fuera del horario de avisos, **cuando** ocurre cualquiera de los casos anteriores, **entonces** no se envía el aviso de demanda, y los de saldo esperan al inicio del horario siguiente.
8. **Dado** un conductor que apagó los avisos de demanda, **cuando** ocurre el caso del criterio 6, **entonces** no lo recibe, pero sigue recibiendo los de saldo.
9. **Dado** cualquier aviso de este paso, **cuando** se envía, **entonces** no lleva nombre, teléfono ni destino del pasajero, y queda registrado (tipo, conductor, hora) para respetar los topes; el conductor solo ve los suyos y el administrador los de todos.
10. **Dado** el cobro inactivo, **cuando** cambia un saldo, **entonces** no se envían avisos de saldo.

## Fuera de alcance
- Envío automático de mensajes de WhatsApp (API de WhatsApp Business). El criterio 2 solo abre WhatsApp con el texto listo.
- Avisos por SMS o correo.
- Rastrear la ubicación del conductor desconectado.
- Recarga automática o débito automático.
- Avisos de demanda a pasajeros.

## Decisiones (aprobadas el 28 nov 2026)
- **C1 · Umbral de «casi sin cupo»:** 1,00 USD.
- **C2 · Horario de avisos:** 06:00 a 21:00.
- **C3 · Frecuencia del aviso de demanda:** uno cada 45 min y 4 por día por conductor.
- **C4 · Recordatorio «sin cupo»:** uno por día, máximo 3, desde las 07:00.
- **C5 · Quiénes reciben la demanda:** todos los aprobados desconectados con cupo.
- **C6 · Recordatorio por WhatsApp desde el panel:** usa el teléfono ya registrado; no guarda datos nuevos.
- **C7 · Orden:** se implementa ya; T15 del 020 (prueba de campo) sigue pendiente.
