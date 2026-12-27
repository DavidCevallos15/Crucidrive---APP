import { useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '../utils/supabaseClient';
import type { Destino, Origen } from '../utils/solicitud';
import { aplicaMinimo, argsCotizar, cotizar, dolares, notaTarifa, type ClienteCotizar, type Cotizacion } from '../utils/tarifa';

interface TariffResult {
  /** "$3.00", "Calculando…" o, sin respuesta del servidor, "Se calcula al pedir" */
  formattedPrice: string;
  /** "$1.50" por persona; vacío si no hay cotización o se cobra el mínimo por viaje */
  formattedPricePerPerson: string;
  /** Motivo de un precio distinto al normal ("Tarifa nocturna"); vacío si no aplica */
  nota: string;
  /** Hay un total del servidor para esta ruta y estos pasajeros */
  lista: boolean;
}

const REINTENTO_MS = 60_000;

/**
 * Total del viaje según destino, personas y horario (paso 024). Lo calcula el servidor, sin cuenta
 * también. Se vuelve a pedir cada minuto por si empieza o termina la tarifa nocturna.
 */
export const useTariff = (origen: Origen | null, destino: Destino | null, pasajeros: number): TariffResult => {
  const args = argsCotizar(origen, destino, pasajeros);
  // La clave redondea a ~11 m: el GPS se mueve todo el tiempo y no debe pedir otra cotización.
  const clave = args ? JSON.stringify(args, (_, v) => (typeof v === 'number' ? Math.round(v * 1e4) / 1e4 : v)) : null;
  // Se envía el punto exacto, el mismo que cobra el pedido: el redondeo solo decide cuándo volver a pedir.
  const argsExactos = useRef(args);
  argsExactos.current = args;
  const [respuesta, setRespuesta] = useState<{ clave: string; valor: Cotizacion | null } | null>(null);

  useEffect(() => {
    if (!clave) return;
    let vigente = true;
    const pedir = () => {
      if (!argsExactos.current) return;
      cotizar(supabase as unknown as ClienteCotizar, argsExactos.current)
        .then((valor) => { if (vigente) setRespuesta({ clave, valor }); })
        .catch((error) => {
          console.warn('[Tarifa] No se pudo cotizar:', error);
          // Un fallo no borra un total que ya se había calculado para la misma ruta.
          if (vigente) setRespuesta((previa) => (previa?.clave === clave && previa.valor ? previa : { clave, valor: null }));
        });
    };
    pedir();
    const id = setInterval(pedir, REINTENTO_MS);
    return () => { vigente = false; clearInterval(id); };
  }, [clave]);

  return useMemo(() => {
    const actual = respuesta && respuesta.clave === clave ? respuesta : null;
    if (!actual?.valor) {
      return { formattedPrice: clave && !actual ? 'Calculando…' : 'Se calcula al pedir', formattedPricePerPerson: '', nota: '', lista: false };
    }
    return {
      formattedPrice: dolares(actual.valor.total),
      formattedPricePerPerson: aplicaMinimo(actual.valor, pasajeros) ? '' : dolares(actual.valor.porPersona),
      nota: notaTarifa(actual.valor, pasajeros),
      lista: true,
    };
  }, [respuesta, clave, pasajeros]);
};
