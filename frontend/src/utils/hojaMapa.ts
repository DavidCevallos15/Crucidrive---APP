/**
 * Hoja plegable del mapa del pasajero (spec 021, criterios 1 a 4). Lógica pura del gesto.
 */

/** Recorrido mínimo, en px, para que un deslizamiento cuente. */
export const UMBRAL_DESLIZAR = 36;
/** Velocidad, en px/s, que cuenta como un gesto rápido aunque el recorrido sea corto. */
export const VELOCIDAD_DESLIZAR = 600;

export type AccionHoja = 'plegar' | 'desplegar' | null;

/** Hacia abajo pliega, hacia arriba despliega; un movimiento corto y lento no hace nada. */
export const accionTrasDeslizar = (dy: number, vy: number): AccionHoja => {
  if (dy > UMBRAL_DESLIZAR || vy > VELOCIDAD_DESLIZAR) return 'plegar';
  if (dy < -UMBRAL_DESLIZAR || vy < -VELOCIDAD_DESLIZAR) return 'desplegar';
  return null;
};

/**
 * Llave que, al cambiar, abre la hoja sola (criterio 4): panel, servicio o estado del viaje.
 * Así un «conductor aceptó» nunca queda escondido bajo una hoja plegada.
 */
export const llaveApertura = (panel: string, servicio: string, estadoViaje: string | null): string =>
  `${panel}|${servicio}|${estadoViaje ?? '-'}`;

/** Separación entre el botón «Mi ubicación» y el borde de la hoja. */
export const MARGEN_BOTON_UBICACION = 12;

/** Distancia desde abajo del botón «Mi ubicación»: sobre la hoja, que sube y baja (criterio 7). */
export const fondoBotonUbicacion = (separacionInferior: number, altoHoja: number): number =>
  Math.round(separacionInferior + Math.max(0, altoHoja) + MARGEN_BOTON_UBICACION);
