/**
 * Tutoriales de primera vez (spec 021, criterios 15 a 19). Contenido y preferencia local.
 * Sin datos de pago, enlaces ni QR (020, criterio 7) y sin prometer tiempos de llegada.
 */
import { SOPORTE_CORREO } from './creditos';

export type TutorialId = 'pasajero' | 'encomienda' | 'conductor';

/** Nombre de Ionicons; se valida en el componente, aquí solo se guarda el texto. */
export interface PasoTutorial {
  icono: string;
  titulo: string;
  texto: string;
  /** Paso resaltado (bono): se pinta con el acento de la marca. */
  destacado?: boolean;
}

export interface Tutorial {
  id: TutorialId;
  titulo: string;
  pasos: PasoTutorial[];
}

export const BONO_BIENVENIDA_USD = '2,00 USD';

export const TUTORIALES: Record<TutorialId, Tutorial> = {
  pasajero: {
    id: 'pasajero',
    titulo: 'Cómo pedir tu tricimoto',
    pasos: [
      { icono: 'search-outline', titulo: 'Dinos a dónde vas', texto: 'Escribe un lugar conocido (farmacia, muelle, las letras) o elige un sector de Crucita.' },
      { icono: 'navigate-outline', titulo: 'Confirma desde dónde sales', texto: 'Usamos tu ubicación si la permites. Si no, elige el sector y escribe una referencia para que el conductor te encuentre.' },
      { icono: 'people-outline', titulo: 'Revisa pasajeros y total', texto: 'Antes de pedir ves el total del viaje según el destino, cuántas personas van y la hora. Pagas al conductor al llegar.' },
      { icono: 'time-outline', titulo: 'Espera bajo techo', texto: 'Te avisamos cuando un conductor acepte. Verás su nombre, su placa y por dónde viene; no tienes que esperar en la calle.' },
      { icono: 'shield-checkmark-outline', titulo: 'Tu seguridad primero', texto: 'Si algo va mal, mantén SOS 2 segundos: abre la llamada al 911. La app no reemplaza al 911.' },
    ],
  },
  encomienda: {
    id: 'encomienda',
    titulo: 'Cómo enviar una encomienda',
    pasos: [
      { icono: 'cube-outline', titulo: 'Recogida y entrega', texto: 'Indica dónde recogemos el paquete y dónde lo entregamos, con un lugar o un sector.' },
      { icono: 'create-outline', titulo: 'Qué envías y quién recibe', texto: 'Describe el contenido y escribe el nombre de quien recibe. El conductor ve estos datos solo cuando acepta.' },
      { icono: 'chatbubbles-outline', titulo: 'Acuerden el precio', texto: 'El precio de una encomienda se acuerda por el chat con el conductor, antes de entregarle el paquete. Verás un precio de referencia según la ruta.' },
      { icono: 'checkmark-done-outline', titulo: 'Sigue la entrega', texto: 'Sigue al conductor en el mapa y escríbele por el chat hasta la entrega. Solo envía cosas que quepan y viajen seguras en una tricimoto.' },
    ],
  },
  conductor: {
    id: 'conductor',
    titulo: 'Empieza a conducir',
    pasos: [
      { icono: 'id-card-outline', titulo: 'Registra tu identidad', texto: 'Envía tu cédula y las 3 fotos que te pedimos. Solo las ve la administración de CruciDrive.' },
      { icono: 'hourglass-outline', titulo: 'Espera la aprobación', texto: 'La administración revisa tus datos. Cuando te aprueben, entras a la consola del conductor.' },
      { icono: 'gift-outline', titulo: `Te regalamos ${BONO_BIENVENIDA_USD}`, texto: `Al aprobar tu registro recibes ${BONO_BIENVENIDA_USD} en créditos de bienvenida para tus primeros servicios. Es una sola vez por cédula.`, destacado: true },
      { icono: 'radio-outline', titulo: 'Recibe viajes cerca de ti', texto: 'Ponte disponible y mantén la ubicación activada. Te llegan los pedidos cercanos y aceptas el que te sirva.' },
      { icono: 'wallet-outline', titulo: 'Cómo funcionan los créditos', texto: 'El pasajero te paga a ti. Al aceptar un viaje o una encomienda se descuenta una comisión pequeña de tus créditos; si el pasajero cancela antes de empezar, se te devuelve. La cifra vigente está en la pestaña Créditos.' },
      { icono: 'card-outline', titulo: 'Recarga cuando lo necesites', texto: `Para recargar escribe a ${SOPORTE_CORREO} o habla con la administración. Puedes pagar por DeUna, transferencia, depósito o en efectivo; cuando confirmamos tu pago, el saldo aparece en Créditos.` },
    ],
  },
};

const clave = (id: TutorialId) => `crucidrive:tutorial:${id}:v1`;

export interface TutorialStorage { getItem(key: string): Promise<string | null>; setItem(key: string, value: string): Promise<void> }

/** Leer mal la preferencia nunca bloquea la app: sin almacenamiento, no se insiste. */
export async function necesitaTutorial(storage: TutorialStorage, id: TutorialId): Promise<boolean> {
  try { return await storage.getItem(clave(id)) !== 'visto'; } catch { return false; }
}

export async function recordarTutorial(storage: TutorialStorage, id: TutorialId): Promise<void> {
  try { await storage.setItem(clave(id), 'visto'); } catch { /* Solo es una preferencia local. */ }
}

/** Paso siguiente, o null al terminar. Pasos fuera de rango vuelven al primero. */
export const pasoSiguiente = (actual: number, total: number): number | null =>
  actual + 1 >= total ? null : Math.max(0, actual + 1);

export const pasoAnterior = (actual: number): number => Math.max(0, actual - 1);

export const CLAVE_TUTORIAL = clave;
