/**
 * Tiempos de la ola de bienvenida (spec 021, criterio 11), como fracciones de
 * `ANIMATION.welcomeDuration`. La marca termina de desvanecerse antes de que la ola llegue
 * a la mitad de la pantalla: nunca se ve cortada.
 */
export const TRAMOS_OLA = {
  /** La marca aparece (opacidad y escala). */
  marcaEntra: 0.12,
  /** Hasta aquí la marca queda completa y quieta. */
  marcaQuieta: 0.42,
  /** La marca ya no se ve. */
  marcaSale: 0.52,
  /** La ola empieza a subir desde abajo. */
  olaSube: 0.45,
  /** La ola salió por arriba. */
  olaTermina: 1,
  /** El telón arena empieza a desvanecerse y deja ver la presentación. */
  telonSale: 0.85,
} as const;

/** Máximo que se espera al ícono antes de animar igual (la web lo baja por red). */
export const ESPERA_MAX_LOGO_MS = 1500;

/** Altura del panel de la ola respecto de la pantalla (CoastalIntro: alto × 1,8). */
const ALTO_OLA = 1.8;
/** Borde superior de la ola dentro del dibujo (y ≈ 70 de 1500 en el viewBox). */
const BORDE_OLA = 70 / 1500;

/**
 * Fracción del recorrido en la que el borde de la ola toca el centro de la pantalla, donde
 * está la marca. Sirve para comprobar que la marca ya se fue (prueba de 021).
 */
export const olaLlegaAlCentro = (): number => {
  const { olaSube, olaTermina } = TRAMOS_OLA;
  // translateY va de 1 a −1,7 alturas; el borde está en translateY + BORDE_OLA × ALTO_OLA.
  const yObjetivo = 0.5 - BORDE_OLA * ALTO_OLA;
  const t = (1 - yObjetivo) / (1 + 1.7);
  return olaSube + t * (olaTermina - olaSube);
};
