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
  'worklet';
  if (dy > UMBRAL_DESLIZAR || vy > VELOCIDAD_DESLIZAR) return 'plegar';
  if (dy < -UMBRAL_DESLIZAR || vy < -VELOCIDAD_DESLIZAR) return 'desplegar';
  return null;
};

/**
 * Alto del cuerpo mientras se arrastra (Enmienda 1, criterio 20): sigue al dedo desde el alto
 * con que empezó el gesto, sin pasar del alto abierto ni bajar de 0. Hacia abajo, `dy` es positivo.
 */
export const altoDuranteArrastre = (inicio: number, dy: number, altoAbierto: number): number => {
  'worklet';
  const tope = Math.max(0, altoAbierto);
  return Math.min(tope, Math.max(0, inicio - dy));
};

/** Alto al soltar (criterio 21): el de la acción, o el del estado de antes si el gesto no alcanzó. */
export const altoTrasSoltar = (accion: AccionHoja, plegadaAntes: boolean, altoAbierto: number): number => {
  'worklet';
  if (accion === 'plegar') return 0;
  if (accion === 'desplegar') return Math.max(0, altoAbierto);
  return plegadaAntes ? 0 : Math.max(0, altoAbierto);
};

/** 0 = plegada, 1 = abierta. Mueve la fila «Ver opciones» con el mismo gesto. */
export const progresoHoja = (alto: number, altoAbierto: number): number => {
  'worklet';
  if (altoAbierto <= 0) return 1;
  return Math.min(1, Math.max(0, alto / altoAbierto));
};

/** Duración de la animación al soltar o al tocar (criterio 21: 300 ms como máximo). */
export const DURACION_HOJA_MS = 260;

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
