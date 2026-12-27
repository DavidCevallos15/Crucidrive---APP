# 024 · Plan

- **Migración `0023_tarifas_por_destino.sql`:**
  - `zonas` suma `precio_noche`, `noche_desde` y `noche_hasta` (las tres o ninguna).
  - `tarifas_destino`: precio por persona y mínimo por viaje de cada destino. Un punto pertenece por `sector_id` o por `centro` + `radio_m`: el Mirador y La Sequita no son sectores.
  - `cotizar_viaje(...)`: única fórmula. `security invoker`; la ejecutan visitantes y usuarios. Hora de `America/Guayaquil`.
  - `private.fijar_tarifa_viaje()` llama a `cotizar_viaje`, después de `viajes_completar`.
  - RLS: lectura pública de tarifas activas; escritura solo con la clave de servicio.
- **App:** `utils/tarifa.ts` arma los mismos puntos que envía el pedido y `useTariff` cotiza por RPC, con repetición cada minuto. Se borran `PRICE_PER_PERSON_USD` y `calculateFare`.
- **Backend:** sin cambios de comportamiento (solo un comentario). No hace falta desplegar la VM.
- **Web:** `terminos.html` 1.1: el precio depende del destino, las personas y el horario.
- *Descartado:* matriz de precios por par de sectores (la que quitó la 0007): 10 filas para expresar 4 excepciones, y no cubre lugares que no son sectores.
- *Descartado:* repetir la fórmula en la app: dos copias que se desajustan.
- *Descartado:* polígonos por destino: un centro con radio alcanza para el piloto.

## Despliegue
1. Aplicar la 0023 en producción y corregir su versión en el historial. Desde ahí se cobra con las tarifas nuevas.
2. Fusionar y publicar el EAS Update (solo JavaScript: no hace falta APK nuevo). Un teléfono que aún no se actualice muestra 0,50 por persona antes de pedir y el total correcto después.

## Volver atrás
`update tarifas_destino set activa = false;` y `update zonas set precio_noche = null, noche_desde = null, noche_hasta = null;` dejan el precio en 0,50 por persona.

## Enmienda 1 · Referencia de encomiendas
- **Migración `0024_referencia_encomiendas.sql`:** `puntos_encomienda` (centro y radio de cada lugar de la lista), `rutas_encomienda` (un precio por par, sin importar el orden), `zonas.recargo_noche_encomienda` y `referencia_encomienda(...)`. No toca el trigger: la tarifa de una encomienda sigue `null`.
- **App:** `useReferenciaEncomienda` en la ficha del mapa y la lista completa en `GuiaTarifas`.
- *Descartado:* usar los sectores. Los Ranchos y La Sequita tienen precio propio y están dentro de Los Arenales.
- *Descartado:* reutilizar `tarifas_destino`: guarda precio por persona y destino; aquí el precio es por carrera y por par.
