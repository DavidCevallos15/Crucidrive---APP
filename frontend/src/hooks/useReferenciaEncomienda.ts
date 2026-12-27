import { useEffect, useRef, useState } from 'react';
import { supabase } from '../utils/supabaseClient';
import type { Destino, Origen } from '../utils/solicitud';
import { argsCotizar } from '../utils/tarifa';
import { pedirReferencia, type ClienteReferencia, type Referencia } from '../utils/referenciaEncomienda';

const REINTENTO_MS = 60_000;

/** Referencia de la ruta elegida; null mientras carga, sin conexión o si la ruta no está en la lista. */
export const useReferenciaEncomienda = (origen: Origen | null, destino: Destino | null): Referencia | null => {
  const args = argsCotizar(origen, destino, 1);
  // Igual que useTariff: el redondeo decide cuándo volver a pedir; se envía el punto exacto.
  const clave = args ? JSON.stringify(args, (_, v) => (typeof v === 'number' ? Math.round(v * 1e4) / 1e4 : v)) : null;
  const argsExactos = useRef(args);
  argsExactos.current = args;
  const [respuesta, setRespuesta] = useState<{ clave: string; valor: Referencia | null } | null>(null);

  useEffect(() => {
    if (!clave) return;
    let vigente = true;
    const pedir = () => {
      if (!argsExactos.current) return;
      pedirReferencia(supabase as unknown as ClienteReferencia, argsExactos.current)
        .then((valor) => { if (vigente) setRespuesta({ clave, valor }); })
        .catch((error) => {
          console.warn('[Encomienda] No se pudo pedir la referencia:', error);
          // Sin conexión no se deja una cifra vieja: pudo empezar el recargo nocturno (criterio 11).
          if (vigente) setRespuesta({ clave, valor: null });
        });
    };
    pedir();
    const id = setInterval(pedir, REINTENTO_MS);
    return () => { vigente = false; clearInterval(id); };
  }, [clave]);

  return respuesta?.clave === clave ? respuesta.valor : null;
};
