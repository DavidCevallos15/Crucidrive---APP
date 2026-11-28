/**
 * Ola al cerrar sesión (spec 021, criterio 13). `signOut` marca la despedida y la pantalla
 * pública la consume una sola vez al montarse. Si la sesión vence sola nadie la marca, y
 * una marca vieja (el cierre falló o terminó en otra pantalla) caduca a los 15 s.
 */
export const DESPEDIDA_VIGENTE_MS = 15_000;

let marcadaEn: number | null = null;

export const marcarDespedida = (ahora: number = Date.now()): void => { marcadaEn = ahora; };

export const olvidarDespedida = (): void => { marcadaEn = null; };

/** true una sola vez, y solo si la marca es reciente. */
export const consumirDespedida = (ahora: number = Date.now()): boolean => {
  const vigente = marcadaEn !== null && ahora - marcadaEn <= DESPEDIDA_VIGENTE_MS;
  marcadaEn = null;
  return vigente;
};
