import { formatearMonto } from './creditos';

/**
 * Seguimiento de cupo y contacto por WhatsApp (022 y enmienda 1 del 020). Funciones puras.
 * Ningún texto de aquí lleva datos de pago: las cuentas y el QR solo se envían dentro del chat
 * de soporte (D-22).
 */

export type Cupo = 'con_cupo' | 'casi_sin_cupo' | 'sin_cupo';
export type FiltroCupo = 'todos' | Cupo;

/** Lo que devuelve GET /api/admin/conductores/cupo. */
export interface FilaCupo {
  conductorId: string;
  nombre: string;
  telefono: string | null;
  estadoVerificacion: 'pendiente' | 'aprobado' | 'rechazado' | 'sin_solicitud' | string;
  saldo: number;
  cupo: Cupo;
  viajesAlcanza: number | null;
  ultimaRecarga: string | null;
  servicios7d: number;
  avisosDemanda: boolean;
}

export const ETIQUETA_CUPO: Record<Cupo, string> = {
  con_cupo: 'Con cupo',
  casi_sin_cupo: 'Casi sin cupo',
  sin_cupo: 'Sin cupo',
};

export const ETIQUETA_VERIFICACION: Record<string, string> = {
  pendiente: 'Pendiente de aprobación',
  aprobado: 'Aprobado',
  rechazado: 'Rechazado',
  sin_solicitud: 'Sin solicitud',
};

export const FILTROS_CUPO: { value: FiltroCupo; label: string }[] = [
  { value: 'todos', label: 'Todos' },
  { value: 'casi_sin_cupo', label: 'Casi sin cupo' },
  { value: 'sin_cupo', label: 'Sin cupo' },
];

/** Recargas rápidas del panel (criterio 3): los paquetes del 020. */
export const MONTOS_RAPIDOS = [3, 5, 10] as const;

/** «3,00» para el campo de monto (el formulario acepta coma decimal). */
export const montoRapidoTexto = (monto: number): string => monto.toFixed(2).replace('.', ',');

/** WhatsApp de soporte de CruciDrive (enmienda 1 del 020, N1), en formato internacional. */
export const SOPORTE_WHATSAPP = '593983719418';

/**
 * Número de Ecuador en el formato que pide wa.me (593 + 9 dígitos, sin «+» ni el 0 inicial).
 * null si no parece un celular válido.
 */
export const telefonoWhatsApp = (telefono: string | null | undefined): string | null => {
  const d = (telefono ?? '').replace(/\D/g, '');
  if (/^5939\d{8}$/.test(d)) return d;
  if (/^09\d{8}$/.test(d)) return `593${d.slice(1)}`;
  if (/^9\d{8}$/.test(d)) return `593${d}`;
  return null;
};

export const enlaceWhatsApp = (numeroInternacional: string, texto: string): string =>
  `https://wa.me/${numeroInternacional}?text=${encodeURIComponent(texto)}`;

/** Botón «Escribir por WhatsApp» de «Mis créditos» (criterio 11 de la enmienda 1): sin montos ni cuentas. */
export const TEXTO_PEDIR_RECARGA = 'Hola, quiero recargar créditos en CruciDrive.';
export const enlaceSoporteRecarga = (): string => enlaceWhatsApp(SOPORTE_WHATSAPP, TEXTO_PEDIR_RECARGA);

/** Mensaje del recordatorio que el administrador manda desde el panel (criterio 2). */
export const mensajeRecordatorio = (fila: Pick<FilaCupo, 'nombre' | 'saldo' | 'cupo' | 'viajesAlcanza'>): string => {
  const nombre = fila.nombre?.split(' ')[0] || '';
  const saludo = nombre ? `Hola ${nombre} 👋` : 'Hola 👋';
  if (fila.cupo === 'sin_cupo') {
    return `${saludo} Tu saldo de créditos en CruciDrive se terminó y por ahora no recibes pedidos. `
      + 'Recarga desde $1 por DeUna y vuelves a recibir ofertas el mismo día. Escribe «recargar» y te ayudo. 🙏';
  }
  const viajes = fila.viajesAlcanza ? ` (unos ${fila.viajesAlcanza} ${fila.viajesAlcanza === 1 ? 'viaje' : 'viajes'})` : '';
  return `${saludo} Te quedan ${formatearMonto(fila.saldo)} en créditos de CruciDrive${viajes}. `
    + 'Para no quedarte sin recibir pedidos, recarga cuando puedas: escribe «recargar». 🛺';
};

/** Enlace del recordatorio, o null si no corresponde (con cupo) o no hay celular válido. */
export const enlaceRecordatorio = (fila: FilaCupo): string | null => {
  if (fila.cupo === 'con_cupo') return null;
  const numero = telefonoWhatsApp(fila.telefono);
  return numero ? enlaceWhatsApp(numero, mensajeRecordatorio(fila)) : null;
};

export const filtrarCupo = (filas: FilaCupo[], filtro: FiltroCupo): FilaCupo[] =>
  filtro === 'todos' ? filas : filas.filter((f) => f.cupo === filtro);

// ─── Parámetros de los avisos (panel de cobro) ─────────────────────────────
export type CampoAviso = 'avisos_desde' | 'avisos_hasta' | 'recordatorio_hora' | 'demanda_cada_min' | 'demanda_max_dia';

export const CAMPOS_AVISO: { clave: CampoAviso; label: string; min: number; max: number }[] = [
  { clave: 'avisos_desde', label: 'Avisos desde las (hora, 0 a 23)', min: 0, max: 23 },
  { clave: 'avisos_hasta', label: 'Avisos hasta las (hora, 1 a 24)', min: 1, max: 24 },
  { clave: 'recordatorio_hora', label: 'Recordatorio «sin cupo» desde las (hora)', min: 0, max: 23 },
  { clave: 'demanda_cada_min', label: 'Pedidos cerca: mínimo entre avisos (minutos)', min: 5, max: 1440 },
  { clave: 'demanda_max_dia', label: 'Pedidos cerca: máximo por día', min: 0, max: 24 },
];

/** Entero en rango, o null. */
export const leerEntero = (texto: string, min: number, max: number): number | null => {
  const limpio = texto.trim();
  if (!/^\d{1,4}$/.test(limpio)) return null;
  const n = Number(limpio);
  return n >= min && n <= max ? n : null;
};
