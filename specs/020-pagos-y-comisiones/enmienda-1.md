# 020 · Enmienda 1: WhatsApp de soporte y pagos a distancia

Estado: **Aprobada por David el 28 nov 2026** (E1 a E4; N1: 0983719418). No cambia D-22: la app sigue sin mostrar datos ni enlaces de pago. Las comisiones se mantienen en 0,10 USD por viaje y 0,20 USD por encomienda. **E5 (tope semanal) no se implementa por ahora:** queda para cuando David lo decida.

## Por qué
David no vive en Crucita. Recibir comprobantes solo por correo o en persona le obliga a estar presente o a revisar el correo, y los conductores usan WhatsApp. El efectivo en persona tampoco es viable a distancia.

## Cambios
- **E1 · Comprobantes por WhatsApp de soporte (0983719418).** Además del correo `soporte@tricimoto.app`. Los datos de pago (QR de DeUna y cuentas) se envían solo dentro de ese chat; nunca en la app ni en una página pública. No se pide ni se comparte la cédula por ese medio.
- **E2 · Botón «Escribir por WhatsApp» en «Mis créditos».** Abre el chat de soporte con «Hola, quiero recargar créditos en CruciDrive.». Es contacto, no enlace de pago: sin montos, QR ni cuentas.
- **E3 · DeUna como canal recomendado:** sin costo, cualquier monto y número de transacción único. Transferencia y depósito siguen como alternativas.
- **E4 · Efectivo a distancia:** el canal «efectivo» solo cuando lo recibe una persona autorizada por David en Crucita o el propio David; el motivo dice quién lo recibió. Un conductor sin cuenta bancaria puede depositar efectivo en su DeUna (puntos Deuna Veci) y pagar por QR.
- **E5 · Tope semanal de comisiones:** *no aprobado todavía.*

## Criterio nuevo
11. **Dado** un conductor en «Mis créditos», **cuando** toca «Escribir por WhatsApp», **entonces** se abre el chat de soporte con el texto prellenado, y la pantalla sigue sin mostrar montos de pago, QR ni cuentas. *Prueba:* `frontend/tests/cupo022.test.ts`.
