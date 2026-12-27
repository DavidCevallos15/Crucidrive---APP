# 024 · Tarifas por destino, mínimo por viaje y tarifa nocturna

Estado: **Aprobada e implementada.** David aprobó el 26 dic 2026 redactarla y actualizar la app. Confirmó los valores el 27 dic 2026 y están en producción. Modifica D-08 (queda como D-23).

## Por qué
La app cobraba 0,50 USD por persona a cualquier destino. Un conductor de Crucita avisó el 26 dic 2026 de los precios reales: a La Boca se cobran 3 USD, seis veces más. Con el precio anterior, los conductores rechazarían esos viajes o discutirían el cobro con el pasajero.

## Historias
- Como **pasajero**, quiero ver antes de pedir cuánto cuesta ir a ese destino, a esa hora y con mi grupo.
- Como **conductor**, quiero que la oferta muestre lo que de verdad se cobra en Crucita.
- Como **David**, quiero cambiar un precio sin publicar otra versión de la app.

## Criterios de aceptación
1. **Dado** un viaje entre sectores normales de día, **cuando** se cotiza, **entonces** cuesta 0,50 USD por persona.
2. **Dado** un viaje al Mirador, La Sequita o Las Gilces, **cuando** se cotiza, **entonces** cuesta 1,00 USD por persona, a la ida y a la vuelta. Dentro del mismo lugar, el precio es el normal.
3. **Dado** un viaje a La Boca, **cuando** va una persona o van dos, **entonces** cuesta 3,00 USD en total; desde la tercera, 1,50 USD por persona.
4. **Dado** un viaje entre las 22:00 y las 05:00, **cuando** el precio por persona es menor a 1,00 USD, **entonces** sube a 1,00 USD. No se suma a un destino que ya cuesta eso o más.
5. **Dado** cualquier viaje, **cuando** se crea, **entonces** el servidor cobra con la misma regla con la que cotizó, aunque el cliente envíe otro valor u otro sector: el precio sale de las coordenadas.
6. **Dado** un visitante o un usuario, **cuando** consulta, **entonces** puede cotizar y leer las tarifas, pero no cambiarlas.
7. **Dado** que David cambia o apaga una tarifa, **cuando** alguien cotiza, **entonces** ve el precio nuevo sin actualizar la app.
8. **Dado** que no hay conexión o el servidor no responde, **cuando** el pasajero mira el total, **entonces** lee «Se calcula al pedir», nunca un precio inventado.
9. **Dada** una encomienda, **cuando** se prepara, **entonces** el precio sigue a convenir (D-14) y se muestra una referencia: suele costar el doble del pasaje y algo más si ocupa mucho espacio.
10. **Dado** cualquier usuario o visitante, **cuando** abre Ayuda o Acerca de, **entonces** ve las tarifas vigentes leídas del servidor; sin conexión puede reintentar y no ve cifras. Acerca de incluye las novedades.

## Fuera de alcance
- Precio por distancia o por ruta exacta.
- Pantalla para editar tarifas en el panel de administrador: por ahora, desde Supabase.
- Contraoferta en viajes de pasajeros.

## Valores por confirmar
El conductor dio rangos en algunos casos. Se usó el valor bajo.

| # | Tema | Lo que dijo el conductor | Valor usado |
| --- | --- | --- | --- |
| T1 | Las Gilces | 1,00 o 1,50 según hasta dónde | 1,00 a todo el sector |
| T2 | La Boca | Mínimo 3,00 una persona; 1,50 o 2,00 cada una si van varias | 1,50 por persona, mínimo 3,00 |
| T3 | Noche | 1,00 desde las 22:00, de Arenales a Crucita o Ranchos | Todas las rutas normales, hasta las 05:00 |
| T4 | Mirador | 1,00 | A 400 m o menos del pin de La Loma |
| T5 | La Sequita | 1,00 | A 900 m o menos del centro del poblado |
| T6 | Vuelta | No lo dijo | Igual que la ida |
| T7 | Puerto Higuerón | 1,50 o 2,00 | **Sin configurar:** falta su ubicación en el mapa. Mientras tanto se cobra según dónde caiga el punto |

Es la versión de un solo conductor. Conviene contrastarla con otro.
