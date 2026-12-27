import { dolares, type ArgsCotizar } from './tarifa';

/**
 * Precio de referencia de una encomienda (024, Enmienda 1). Orienta la conversación por el chat y no
 * se cobra (D-14). Sale de la lista por ruta de la BD (0024); sin ruta en la lista no hay cifra.
 */
export interface Referencia {
  precio: number;
  nocturna: boolean;
}

export type ArgsReferencia = Omit<ArgsCotizar, 'p_pasajeros'>;

/** Lo mínimo del cliente de Supabase que se usa (facilita las pruebas). */
export interface ClienteReferencia {
  rpc: (
    fn: 'referencia_encomienda',
    args: ArgsReferencia
  ) => PromiseLike<{ data: { precio: number | string; nocturna: boolean }[] | null; error: { message: string } | null }>;
}

/** null: el servidor respondió y la ruta no está en la lista. Lanza si no hubo respuesta. */
export const pedirReferencia = async (cliente: ClienteReferencia, args: ArgsCotizar): Promise<Referencia | null> => {
  const { p_pasajeros: _, ...ruta } = args;
  const { data, error } = await cliente.rpc('referencia_encomienda', ruta);
  if (error) throw new Error(error.message);
  const fila = data?.[0];
  return fila ? { precio: Number(fila.precio), nocturna: fila.nocturna } : null;
};

export const SIN_REFERENCIA = 'El precio depende de la ruta y del tamaño del paquete.';

export const textoReferencia = (r: Referencia | null): string =>
  r
    ? `En esta ruta suele costar ${dolares(r.precio)}${r.nocturna ? ' (tarifa nocturna)' : ''}. Si ocupa mucho espacio, puede costar más.`
    : SIN_REFERENCIA;
