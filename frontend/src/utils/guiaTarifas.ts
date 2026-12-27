import { dolares } from './tarifa';

/**
 * Tarifas para Ayuda y Acerca de (024, criterio 10). Salen de la BD, igual que el cobro: si cambia un
 * precio, la guía cambia sola. Sin respuesta del servidor no se muestra ninguna cifra.
 */
export interface FilaZona {
  precio_por_persona: number | string;
  precio_noche: number | string | null;
  noche_desde: string | null;
  noche_hasta: string | null;
  recargo_noche_encomienda: number | string | null;
}

export interface FilaDestino {
  nombre: string;
  precio_por_persona: number | string;
  minimo_viaje: number | string | null;
}

export interface FilaGuia {
  titulo: string;
  precio: string;
  detalle: string;
}

/** "22:00:00" → "10:00 p. m." */
export const horaLegible = (hora: string): string => {
  const [h, m] = hora.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'a. m.' : 'p. m.'}`;
};

export const armarGuia = (zona: FilaZona, destinos: FilaDestino[]): FilaGuia[] => {
  const normal: FilaGuia = { titulo: 'Viaje normal', precio: dolares(Number(zona.precio_por_persona)), detalle: 'por persona' };
  const especiales = [...destinos]
    .sort((a, b) => Number(a.precio_por_persona) - Number(b.precio_por_persona) || a.nombre.localeCompare(b.nombre, 'es'))
    .map((d): FilaGuia => ({
      titulo: d.nombre,
      precio: dolares(Number(d.precio_por_persona)),
      detalle: d.minimo_viaje == null ? 'por persona' : `por persona · mínimo ${dolares(Number(d.minimo_viaje))} por viaje`,
    }));
  const noche: FilaGuia[] = zona.precio_noche != null && zona.noche_desde && zona.noche_hasta
    ? [{
        titulo: `De ${horaLegible(zona.noche_desde)} a ${horaLegible(zona.noche_hasta)}`,
        precio: dolares(Number(zona.precio_noche)),
        detalle: 'por persona, como mínimo',
      }]
    : [];
  return [normal, ...especiales, ...noche];
};

export interface FilaPunto { id: string; nombre: string }
export interface FilaRuta { desde_id: string; hasta_id: string; precio: number | string }

/** Precios de referencia de encomiendas, de menor a mayor (Enmienda 1). */
export const armarRutas = (puntos: FilaPunto[], rutas: FilaRuta[]): FilaGuia[] => {
  const nombre = new Map(puntos.map((p) => [p.id, p.nombre]));
  return [...rutas]
    .filter((r) => nombre.has(r.desde_id) && nombre.has(r.hasta_id))
    .sort((a, b) => Number(a.precio) - Number(b.precio))
    .map((r) => ({
      titulo: r.desde_id === r.hasta_id ? `Dentro de ${nombre.get(r.desde_id)}` : `${nombre.get(r.desde_id)} – ${nombre.get(r.hasta_id)}`,
      precio: dolares(Number(r.precio)),
      detalle: '',
    }));
};

/** Aviso del recargo nocturno de encomiendas; vacío si la zona no lo tiene. */
export const notaNocheEncomienda = (z: FilaZona): string =>
  z.recargo_noche_encomienda != null && z.noche_desde && z.noche_hasta
    ? ` De ${horaLegible(z.noche_desde)} a ${horaLegible(z.noche_hasta)} se suman ${dolares(Number(z.recargo_noche_encomienda))}.`
    : '';

export const NOTA_GUIA = 'La ida y la vuelta cuestan lo mismo. Antes de pedir siempre ves el total.';

/** Novedades de Acerca de, la más reciente primero. Sin cifras: los precios vigentes están en la guía. */
export const NOVEDADES: readonly { fecha: string; cambios: readonly string[] }[] = [
  {
    fecha: '27 de diciembre de 2026',
    cambios: [
      'El precio del viaje ahora depende del destino, de cuántas personas van y de la hora.',
      'Antes de pedir ves el total y por qué cuesta más, si aplica.',
      'Las encomiendas siguen a convenir y ahora muestran un precio de referencia según la ruta.',
    ],
  },
];
