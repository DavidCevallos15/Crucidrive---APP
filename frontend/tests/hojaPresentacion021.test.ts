import { accionTrasDeslizar, fondoBotonUbicacion, llaveApertura, UMBRAL_DESLIZAR } from '../src/utils/hojaMapa';
import { ESPERA_MAX_LOGO_MS, olaLlegaAlCentro, TRAMOS_OLA } from '../src/utils/ola';
import { consumirDespedida, DESPEDIDA_VIGENTE_MS, marcarDespedida, olvidarDespedida } from '../src/utils/despedida';
import {
  CLAVE_TUTORIAL, TUTORIALES, necesitaTutorial, pasoAnterior, pasoSiguiente, recordarTutorial, type TutorialId,
} from '../src/utils/tutoriales';
import { destinoGuardia, type EstadoGuardia } from '../src/utils/routing';

jest.mock('../src/constants/theme', () => ({ COLORS: {} }));
jest.mock('../src/utils/oferta', () => ({ COLORES_OFERTA: {} }));

describe('021 · A. hoja plegable', () => {
  it('deslizar hacia abajo pliega y hacia arriba despliega (criterios 1 y 3)', () => {
    expect(accionTrasDeslizar(UMBRAL_DESLIZAR + 1, 0)).toBe('plegar');
    expect(accionTrasDeslizar(-(UMBRAL_DESLIZAR + 1), 0)).toBe('desplegar');
  });
  it('un gesto rápido cuenta aunque sea corto', () => {
    expect(accionTrasDeslizar(10, 900)).toBe('plegar');
    expect(accionTrasDeslizar(-10, -900)).toBe('desplegar');
  });
  it('un movimiento corto y lento no hace nada (no compite con el SOS, criterio 5)', () => {
    expect(accionTrasDeslizar(8, 50)).toBeNull();
    expect(accionTrasDeslizar(-8, -50)).toBeNull();
  });
  it('cambiar panel, servicio o estado del viaje cambia la llave que abre la hoja (criterio 4)', () => {
    const base = llaveApertura('destino', 'viaje', null);
    expect(llaveApertura('ficha', 'viaje', null)).not.toBe(base);
    expect(llaveApertura('destino', 'encomienda', null)).not.toBe(base);
    expect(llaveApertura('destino', 'viaje', 'aceptado')).not.toBe(llaveApertura('destino', 'viaje', 'solicitado'));
    expect(llaveApertura('destino', 'viaje', null)).toBe(base);
  });
});

describe('021 · B. mi ubicación', () => {
  it('el botón queda sobre la hoja y sube con ella (criterio 7)', () => {
    const plegada = fondoBotonUbicacion(0, 140);
    const abierta = fondoBotonUbicacion(0, 520);
    expect(plegada).toBeGreaterThan(140);
    expect(abierta).toBeGreaterThan(520);
    expect(fondoBotonUbicacion(85, 140)).toBe(plegada + 85);
    expect(fondoBotonUbicacion(0, -5)).toBeGreaterThanOrEqual(0);
  });
});

describe('021 · C. presentación con o sin sesión', () => {
  const conSesion: EstadoGuardia = {
    isInitialized: true, hasSession: true, profileChecked: true, rol: 'pasajero', verificationChecked: true, verificacion: null,
  };
  it('con sesión, /bienvenida no redirige (criterio 9)', () => {
    expect(destinoGuardia(['bienvenida'], conSesion)).toBeNull();
    expect(destinoGuardia(['bienvenida'], { ...conSesion, rol: 'conductor', verificacion: 'aprobado' })).toBeNull();
  });
  it('sin sesión tampoco', () => {
    expect(destinoGuardia(['bienvenida'], { ...conSesion, hasSession: false })).toBeNull();
  });
  it('el resto de la guardia no cambia: el login con sesión sigue yendo al inicio del rol', () => {
    expect(destinoGuardia(['(auth)', 'login'], conSesion)).toBe('/(app)/(passenger)');
  });
});

describe('021 · D. ola', () => {
  it('la marca queda quieta antes de irse y se va antes de que la ola llegue al centro (criterio 11)', () => {
    expect(TRAMOS_OLA.marcaEntra).toBeLessThan(TRAMOS_OLA.marcaQuieta);
    expect(TRAMOS_OLA.marcaQuieta).toBeLessThan(TRAMOS_OLA.marcaSale);
    expect(TRAMOS_OLA.marcaSale).toBeLessThan(olaLlegaAlCentro());
    expect(TRAMOS_OLA.telonSale).toBeGreaterThan(olaLlegaAlCentro());
  });
  it('no se espera al ícono más de 1,5 s', () => {
    expect(ESPERA_MAX_LOGO_MS).toBeLessThanOrEqual(1500);
  });
  it('la despedida se consume una sola vez (criterio 13)', () => {
    marcarDespedida(1000);
    expect(consumirDespedida(2000)).toBe(true);
    expect(consumirDespedida(2001)).toBe(false);
  });
  it('una despedida vieja o cancelada no aparece después', () => {
    marcarDespedida(0);
    expect(consumirDespedida(DESPEDIDA_VIGENTE_MS + 1)).toBe(false);
    marcarDespedida(10);
    olvidarDespedida();
    expect(consumirDespedida(20)).toBe(false);
  });
  it('sin marca (la sesión venció sola) no hay ola', () => {
    expect(consumirDespedida()).toBe(false);
  });
});

describe('021 · E. tutoriales', () => {
  const ids: TutorialId[] = ['pasajero', 'encomienda', 'conductor'];
  const memoria = () => {
    const datos = new Map<string, string>();
    return {
      getItem: jest.fn(async (k: string) => datos.get(k) ?? null),
      setItem: jest.fn(async (k: string, v: string) => { datos.set(k, v); }),
    };
  };

  it('cada tutorial sale una sola vez por teléfono (criterio 18)', async () => {
    for (const id of ids) {
      const s = memoria();
      expect(await necesitaTutorial(s, id)).toBe(true);
      await recordarTutorial(s, id);
      expect(await necesitaTutorial(s, id)).toBe(false);
      expect(s.setItem).toHaveBeenCalledWith(CLAVE_TUTORIAL(id), 'visto');
    }
  });
  it('ver uno no marca los otros', async () => {
    const s = memoria();
    await recordarTutorial(s, 'pasajero');
    expect(await necesitaTutorial(s, 'encomienda')).toBe(true);
    expect(await necesitaTutorial(s, 'conductor')).toBe(true);
  });
  it('si el almacenamiento falla no se insiste ni se rompe', async () => {
    const roto = { getItem: jest.fn().mockRejectedValue(new Error('x')), setItem: jest.fn().mockRejectedValue(new Error('x')) };
    expect(await necesitaTutorial(roto, 'pasajero')).toBe(false);
    await expect(recordarTutorial(roto, 'pasajero')).resolves.toBeUndefined();
  });
  it('avanzar y retroceder', () => {
    expect(pasoSiguiente(0, 3)).toBe(1);
    expect(pasoSiguiente(2, 3)).toBeNull();
    expect(pasoAnterior(0)).toBe(0);
    expect(pasoAnterior(2)).toBe(1);
  });
  it('pasajero: destino, salida, total, espera y SOS (criterio 15)', () => {
    const texto = JSON.stringify(TUTORIALES.pasajero).toLowerCase();
    for (const palabra of ['a dónde vas', 'desde dónde sales', 'total', 'conductor acepte', 'sos', '911']) expect(texto).toContain(palabra);
  });
  it('encomienda: recogida, entrega, quién recibe y precio por chat (criterio 16)', () => {
    const texto = JSON.stringify(TUTORIALES.encomienda).toLowerCase();
    for (const palabra of ['recog', 'entreg', 'quien recibe', 'chat', 'precio']) expect(texto).toContain(palabra);
  });
  it('conductor: registro, aprobación, créditos, recarga y bono de 2 USD una vez por cédula (criterio 17)', () => {
    const t = TUTORIALES.conductor;
    const texto = JSON.stringify(t).toLowerCase();
    for (const palabra of ['cédula', 'aprob', 'créditos', 'comisión', 'recargar', '2,00 usd', 'una sola vez por cédula']) expect(texto).toContain(palabra);
    expect(t.pasos.filter((p) => p.destacado)).toHaveLength(1);
  });
  it('sin datos de pago, enlaces ni QR, y sin prometer tiempos (criterio 19)', () => {
    for (const id of ids) {
      const texto = JSON.stringify(TUTORIALES[id]);
      expect(texto).not.toMatch(/https?:\/\//i);
      expect(texto).not.toMatch(/\bQR\b/);
      expect(texto).not.toMatch(/cuenta (bancaria|corriente|de ahorros)/i);
      expect(texto).not.toMatch(/\d+\s*min/i);
    }
  });
  it('pasos cortos que se leen en un teléfono', () => {
    for (const id of ids) {
      expect(TUTORIALES[id].pasos.length).toBeGreaterThanOrEqual(3);
      expect(TUTORIALES[id].pasos.length).toBeLessThanOrEqual(6);
      for (const p of TUTORIALES[id].pasos) expect(p.texto.length).toBeLessThanOrEqual(260);
    }
  });
});
