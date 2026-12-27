import type { Coordenadas, Destino, Origen } from './solicitud';
import { sectorDeDestino, sectorDeOrigen } from './solicitud';
import { SECTORS } from '../constants/sectors';

/**
 * Precio del viaje (paso 024, D-23). La fórmula vive solo en la BD (`cotizar_viaje`, 0023), la misma
 * que cobra al crear el viaje. Aquí se pregunta y se muestra; si no hay respuesta, no se inventa.
 */
export interface Cotizacion {
  total: number;
  porPersona: number;
  /** Mínimo por viaje del destino, si tiene. */
  minimo: number | null;
  nocturna: boolean;
  destinoEspecial: string | null;
}

export interface ArgsCotizar {
  p_origen_lat: number;
  p_origen_lng: number;
  p_destino_lat: number;
  p_destino_lng: number;
  p_sector_origen: string | null;
  p_sector_destino: string | null;
  p_pasajeros: number;
}

interface FilaCotizacion {
  total: number | string;
  por_persona: number | string;
  minimo: number | string | null;
  nocturna: boolean;
  destino_especial: string | null;
}

/** Lo mínimo del cliente de Supabase que se usa (facilita las pruebas). */
export interface ClienteCotizar {
  rpc: (
    fn: 'cotizar_viaje',
    args: ArgsCotizar
  ) => PromiseLike<{ data: FilaCotizacion[] | null; error: { message: string } | null }>;
}

const punto = (p: Origen | Destino): Coordenadas | null => {
  if (p.tipo === 'gps') return p.coords;
  if (p.tipo === 'lugar') return { lat: p.lugar.lat, lng: p.lugar.lng };
  return SECTORS.find((s) => s.id === p.sectorId)?.center ?? null;
};

/** Argumentos con los mismos puntos y sectores que enviará el pedido; null si falta una punta. */
export const argsCotizar = (origen: Origen | null, destino: Destino | null, pasajeros: number): ArgsCotizar | null => {
  if (!origen || !destino) return null;
  const o = punto(origen);
  const d = punto(destino);
  if (!o || !d) return null;
  return {
    p_origen_lat: o.lat,
    p_origen_lng: o.lng,
    p_destino_lat: d.lat,
    p_destino_lng: d.lng,
    // Con un lugar, el servidor usa el centro más cercano y no el sector del cliente: igual aquí.
    p_sector_origen: origen.tipo === 'lugar' ? null : sectorDeOrigen(origen),
    p_sector_destino: destino.tipo === 'lugar' ? null : sectorDeDestino(destino),
    p_pasajeros: pasajeros,
  };
};

export const cotizar = async (cliente: ClienteCotizar, args: ArgsCotizar): Promise<Cotizacion> => {
  const { data, error } = await cliente.rpc('cotizar_viaje', args);
  const fila = data?.[0];
  if (error || !fila) throw new Error(error?.message ?? 'Sin cotización');
  return {
    total: Number(fila.total),
    porPersona: Number(fila.por_persona),
    minimo: fila.minimo == null ? null : Number(fila.minimo),
    nocturna: fila.nocturna,
    destinoEspecial: fila.destino_especial,
  };
};

export const dolares = (n: number): string => `$${n.toFixed(2)}`;

/** El total sale del mínimo por viaje y no de personas × precio. */
export const aplicaMinimo = (c: Cotizacion, pasajeros: number): boolean =>
  c.minimo != null && c.porPersona * pasajeros < c.minimo;

/** Por qué cuesta más de lo normal; vacío si es un viaje normal. */
export const notaTarifa = (c: Cotizacion, pasajeros: number): string => {
  if (aplicaMinimo(c, pasajeros)) {
    return `Mínimo ${dolares(c.minimo ?? c.total)} por viaje · ${c.destinoEspecial ?? 'destino especial'}`;
  }
  if (c.nocturna) return 'Tarifa nocturna';
  return c.destinoEspecial ? `Tarifa de ${c.destinoEspecial}` : '';
};

/** Referencia para encomiendas (024, R6): orienta, no fija el precio (D-14). */
export const REFERENCIA_ENCOMIENDA = 'Suele costar el doble del pasaje; si ocupa mucho espacio, un poco más.';
