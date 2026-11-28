// Spec 022 y enmienda 1 del 020: seguimiento de cupo, recordatorio por WhatsApp, recarga rápida,
// preferencia de avisos y avisos del conductor en la app.
import * as fs from 'fs';
import * as path from 'path';
import {
  CAMPOS_AVISO,
  MONTOS_RAPIDOS,
  SOPORTE_WHATSAPP,
  TEXTO_PEDIR_RECARGA,
  enlaceRecordatorio,
  enlaceSoporteRecarga,
  filtrarCupo,
  leerEntero,
  mensajeRecordatorio,
  montoRapidoTexto,
  telefonoWhatsApp,
  type FilaCupo,
} from '../src/utils/cupo';
import { COMO_RECARGAR, SOPORTE_CORREO, leerMonto, validarAcreditacion } from '../src/utils/creditos';
import { destinoDeAviso, leerDatosAviso, mostrarEnPrimerPlano } from '../src/utils/avisoOferta';
import { API_CONFIG } from '../src/constants/config';

const frontendRoot = path.join(__dirname, '..');
const leer = (rel: string) => fs.readFileSync(path.join(frontendRoot, rel), 'utf8');
const sinComentarios = (codigo: string) => codigo.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

const fila = (cambios: Partial<FilaCupo> = {}): FilaCupo => ({
  conductorId: '22222222-2222-4222-8222-222222222222',
  nombre: 'Carla Mendoza',
  telefono: '0992222222',
  estadoVerificacion: 'aprobado',
  saldo: 0.9,
  cupo: 'casi_sin_cupo',
  viajesAlcanza: 9,
  ultimaRecarga: null,
  servicios7d: 3,
  avisosDemanda: true,
  ...cambios,
});

describe('022 · WhatsApp (criterio 2; enmienda 1, N1)', () => {
  test.each([
    ['0992222222', '593992222222'],
    ['099 222 2222', '593992222222'],
    ['+593992222222', '593992222222'],
    ['992222222', '593992222222'],
    ['052222222', null],
    ['', null],
    [null, null],
  ])('telefonoWhatsApp(%p) = %p', (entrada, esperado) => {
    expect(telefonoWhatsApp(entrada)).toBe(esperado);
  });

  test('el soporte es el 0983719418', () => {
    expect(SOPORTE_WHATSAPP).toBe('593983719418');
    expect(enlaceSoporteRecarga()).toBe(`https://wa.me/593983719418?text=${encodeURIComponent(TEXTO_PEDIR_RECARGA)}`);
  });

  test('casi sin cupo: recordatorio con saldo, viajes y el primer nombre', () => {
    const texto = mensajeRecordatorio(fila());
    expect(texto).toContain('Hola Carla');
    expect(texto).toContain('$0.90');
    expect(texto).toContain('unos 9 viajes');
    expect(enlaceRecordatorio(fila())).toMatch(/^https:\/\/wa\.me\/593992222222\?text=/);
  });

  test('sin cupo: dice que no recibe pedidos', () => {
    expect(mensajeRecordatorio(fila({ cupo: 'sin_cupo', saldo: 0.1 }))).toContain('no recibes pedidos');
  });

  test('con cupo o sin celular válido no hay recordatorio', () => {
    expect(enlaceRecordatorio(fila({ cupo: 'con_cupo' }))).toBeNull();
    expect(enlaceRecordatorio(fila({ telefono: null }))).toBeNull();
  });

  test('ningún texto lleva cuentas, cédula ni QR (D-22)', () => {
    for (const t of [TEXTO_PEDIR_RECARGA, mensajeRecordatorio(fila()), mensajeRecordatorio(fila({ cupo: 'sin_cupo' }))]) {
      expect(t).not.toMatch(/\d{10}|cuenta|c[eé]dula|\bQR\b|ahorros|pichincha|guayaquil/i);
    }
  });
});

describe('022 · filtro y recarga rápida (criterios 1 y 3)', () => {
  test('filtra por estado de cupo', () => {
    const filas = [fila(), fila({ conductorId: 'b', cupo: 'sin_cupo' }), fila({ conductorId: 'c', cupo: 'con_cupo' })];
    expect(filtrarCupo(filas, 'todos')).toHaveLength(3);
    expect(filtrarCupo(filas, 'sin_cupo').map((f) => f.conductorId)).toEqual(['b']);
  });

  test('los paquetes 3, 5 y 10 llenan un monto válido para una recarga', () => {
    expect([...MONTOS_RAPIDOS]).toEqual([3, 5, 10]);
    for (const m of MONTOS_RAPIDOS) {
      const texto = montoRapidoTexto(m);
      expect(leerMonto(texto)).toBe(m);
      const v = validarAcreditacion({ tipo: 'recarga', monto: texto, canal: 'deuna', comprobante: 'DU-123', motivo: '' });
      expect('cuerpo' in v && v.cuerpo.monto).toBe(m);
    }
  });

  test('la ficha muestra los botones de recarga rápida', () => {
    const ficha = leer('src/components/CreditosConductorAdmin.tsx');
    expect(ficha).toContain('MONTOS_RAPIDOS');
    expect(ficha).toContain('Recarga rápida');
  });

  test('el panel tiene la vista «Cupo» con «Recordar por WhatsApp»', () => {
    expect(API_CONFIG.endpoints.admin.cupo).toBe('/api/admin/conductores/cupo');
    expect(leer('src/screens/AdminDriversScreen.tsx')).toContain('CupoConductores');
    const lista = leer('src/components/CupoConductores.tsx');
    expect(lista).toContain('Recordar por WhatsApp');
    expect(lista).toContain('enlaceRecordatorio');
  });
});

describe('022 · parámetros de avisos', () => {
  test('enteros en rango', () => {
    expect(leerEntero('6', 0, 23)).toBe(6);
    expect(leerEntero('24', 0, 23)).toBeNull();
    expect(leerEntero('4.5', 0, 24)).toBeNull();
    expect(leerEntero('', 0, 24)).toBeNull();
  });

  test('los rangos coinciden con los CHECK de la 0022', () => {
    const rangos = Object.fromEntries(CAMPOS_AVISO.map((c) => [c.clave, [c.min, c.max]]));
    expect(rangos).toEqual({
      avisos_desde: [0, 23], avisos_hasta: [1, 24], recordatorio_hora: [0, 23],
      demanda_cada_min: [5, 1440], demanda_max_dia: [0, 24],
    });
  });
});

describe('022 · avisos del conductor en la app (criterios 4 a 6 y 8)', () => {
  test('lee los avisos de cupo y demanda (sin viaje)', () => {
    expect(leerDatosAviso({ tipo: 'cupo' })).toEqual({ tipo: 'cupo' });
    expect(leerDatosAviso(JSON.stringify({ tipo: 'demanda' }))).toEqual({ tipo: 'demanda' });
    expect(leerDatosAviso({ tipo: 'otra_cosa' })).toBeNull();
  });

  test('«cupo» abre «Mis créditos» y «demanda» la consola, solo para conductores', () => {
    expect(destinoDeAviso({ tipo: 'cupo' }, 'conductor')).toEqual({ pathname: '/(app)/(driver)/creditos' });
    expect(destinoDeAviso({ tipo: 'demanda' }, 'conductor')).toEqual({ pathname: '/(app)/(driver)' });
    expect(destinoDeAviso({ tipo: 'cupo' }, 'pasajero')).toBeNull();
  });

  test('se muestran con la app abierta', () => {
    expect(mostrarEnPrimerPlano({ tipo: 'cupo' }, { abierta: true, conectada: true })).toBe(true);
  });

  test('el canal «cuenta» existe y coincide con el backend', () => {
    expect(leer('src/servicios/avisos.ts')).toContain("CANAL_CUENTA = 'cuenta'");
    expect(fs.readFileSync(path.join(frontendRoot, '..', 'backend/src/avisos/mensajes.js'), 'utf8')).toContain("CANAL_CUENTA = 'cuenta'");
  });

  test('criterio 8: el conductor apaga los avisos de demanda desde Configuración', () => {
    expect(API_CONFIG.endpoints.driver.preferencias).toBe('/api/conductores/preferencias');
    expect(leer('src/screens/SettingsScreen.tsx')).toContain('PreferenciaAvisosDemanda');
    expect(leer('src/components/PreferenciaAvisosDemanda.tsx')).toContain("method: 'PATCH'");
  });
});

describe('Enmienda 1 del 020 · «Escribir por WhatsApp» en «Mis créditos» (criterio 11)', () => {
  test('el botón usa el enlace de soporte y la pantalla sigue sin datos de pago', () => {
    const pantalla = sinComentarios(leer('src/screens/CreditosConductorScreen.tsx'));
    expect(pantalla).toContain('Escribir por WhatsApp');
    expect(pantalla).toContain('enlaceSoporteRecarga()');
    expect(pantalla).not.toMatch(/https?:\/\//);
    expect(pantalla).not.toMatch(/\bQR\b|cuenta (corriente|de ahorros)|n[uú]mero de cuenta|c[eé]dula/i);
  });

  test('«Cómo recargar» menciona WhatsApp y el correo, sin cuentas', () => {
    expect(COMO_RECARGAR).toContain('WhatsApp');
    expect(COMO_RECARGAR).toContain(SOPORTE_CORREO);
    expect(COMO_RECARGAR).not.toMatch(/deuna|banco|cuenta|https?:/i);
  });
});
