/**
 * Paso 022: seguimiento de cupo y avisos al conductor en la API.
 * Las reglas (quién recibe qué aviso, topes, horario, permisos) viven en la BD y se prueban en
 * supabase/tests/rls_010.sql. Aquí: textos de los avisos sin datos del pasajero (criterio 9),
 * envío según lo que devuelve la BD, rutas de cupo y preferencias, y parámetros nuevos.
 */
process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'http://localhost:54321';
process.env.SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || 'anon-de-prueba';

jest.mock('../src/utils/asyncHandler', () => (fn) => fn);
jest.mock('../src/despacho', () => ({ obtenerDespachador: () => null }));

const { avisoCupo, avisoDemanda, CANAL_CUENTA } = require('../src/avisos/mensajes');
const { crearAvisos } = require('../src/avisos');
const { listarCupo, verPreferencias, cambiarPreferencias } = require('../src/controllers/cupoController');
const { cambiarParametros } = require('../src/controllers/creditosController');
const { minutosRevisionCupo } = jest.requireActual('../src/despacho/index');

const TOKEN = 'ExponentPushToken[abcdefghij0123456789]';
const CONDUCTOR = '22222222-2222-4222-8222-222222222222';
const OTRO = '44444444-4444-4444-8444-444444444444';

const crearRes = () => {
  const res = { status: jest.fn(), json: jest.fn() };
  res.status.mockReturnValue(res);
  res.json.mockReturnValue(res);
  return res;
};
const cuerpo = (res) => res.json.mock.calls[0][0];

/** BD falsa: `from` y `rpc` devuelven lo que diga `responder(clave, ops|args)`. */
const crearDb = (responder) => {
  const llamadas = [];
  const consulta = (tabla) => {
    const ops = [];
    const resolver = () => Promise.resolve(responder(tabla, ops));
    const q = new Proxy({}, {
      get: (_, metodo) => {
        if (metodo === 'then') return (ok, mal) => resolver().then(ok, mal);
        if (metodo === 'maybeSingle' || metodo === 'single') return () => { ops.push([metodo]); return resolver(); };
        return (...args) => { ops.push([metodo, ...args]); return q; };
      },
    });
    llamadas.push({ tabla, ops });
    return q;
  };
  return {
    llamadas,
    from: (tabla) => consulta(tabla),
    rpc: (nombre, args) => { llamadas.push({ rpc: nombre, args }); return Promise.resolve(responder(`rpc:${nombre}`, args)); },
  };
};

let errorLog;
beforeEach(() => { errorLog = jest.spyOn(console, 'error').mockImplementation(() => {}); });
afterEach(() => errorLog.mockRestore());

describe('022 · textos de los avisos (criterios 4, 5, 6 y 9)', () => {
  test('casi sin cupo: saldo y viajes que alcanzan, canal cuenta, abre créditos', () => {
    const [m] = avisoCupo({ tipo: 'casi_sin_cupo', saldo: 0.9, comisionViaje: 0.1 }, [TOKEN]);
    expect(m).toMatchObject({ to: TOKEN, title: 'Te quedan pocos créditos', channelId: CANAL_CUENTA, data: { tipo: 'cupo' } });
    expect(m.body).toContain('$0.90');
    expect(m.body).toContain('unos 9 viajes');
  });

  test('sin cupo: menciona los pedidos perdidos del día si los hubo', () => {
    const [con] = avisoCupo({ tipo: 'sin_cupo', saldo: 0.1, pedidosPerdidos: 2, comisionViaje: 0.1 }, [TOKEN]);
    expect(con.title).toBe('Te quedaste sin créditos');
    expect(con.body).toContain('2 pedidos sin conductor');
    const [sin] = avisoCupo({ tipo: 'sin_cupo', saldo: 0, pedidosPerdidos: 0, comisionViaje: 0.1 }, [TOKEN]);
    expect(sin.body).not.toContain('pedidos sin conductor');
  });

  test('demanda: solo el sector, nunca datos del pasajero', () => {
    const [m] = avisoDemanda('La Boca', [TOKEN]);
    expect(m.body).toContain('La Boca');
    expect(m.data).toEqual({ tipo: 'demanda' });
    expect(Object.keys(m.data)).not.toContain('viajeId');
    const [sinSector] = avisoDemanda(null, [TOKEN]);
    expect(sinSector.body).toContain('Crucita');
  });
});

describe('022 · envío de avisos según la BD', () => {
  const montar = (respuestas) => {
    const db = crearDb((clave, args) => respuestas(clave, args));
    const cliente = { enviar: jest.fn(async () => ({ enviados: 1, invalidos: [], fallidos: 0 })) };
    const avisos = crearAvisos({ obtenerDb: () => db, cliente, activos: true });
    return { db, cliente, avisos };
  };

  test('saldo: envía a quien devuelve tomar_avisos_saldo, con su saldo', async () => {
    const { db, cliente, avisos } = montar((clave) => {
      if (clave === 'rpc:tomar_avisos_saldo') return { data: [{ conductor_id: CONDUCTOR, tipo: 'casi_sin_cupo', saldo: '0.90', pedidos_perdidos: 0 }], error: null };
      if (clave === 'parametros_cobro') return { data: { comision_viaje: '0.10' }, error: null };
      if (clave === 'dispositivos_push') return { data: [{ token: TOKEN, usuario_id: CONDUCTOR }], error: null };
      return { data: null, error: null };
    });
    await avisos.saldo(CONDUCTOR);
    expect(db.llamadas.find((l) => l.rpc === 'tomar_avisos_saldo').args).toEqual({ p_conductor: CONDUCTOR });
    expect(cliente.enviar).toHaveBeenCalledTimes(1);
    expect(cliente.enviar.mock.calls[0][0][0].body).toContain('unos 9 viajes');
  });

  test('saldo sin conductor revisa a todos; si la BD no devuelve nadie, no envía', async () => {
    const { db, cliente, avisos } = montar(() => ({ data: [], error: null }));
    await avisos.saldo();
    expect(db.llamadas.find((l) => l.rpc === 'tomar_avisos_saldo').args).toEqual({});
    expect(cliente.enviar).not.toHaveBeenCalled();
  });

  test('demanda: envía a los elegidos con el nombre del sector', async () => {
    const { cliente, avisos } = montar((clave) => {
      if (clave === 'rpc:tomar_avisos_demanda') return { data: [{ conductor_id: CONDUCTOR }, { conductor_id: OTRO }], error: null };
      if (clave === 'sectores') return { data: [{ id: 'la_boca', nombre: 'La Boca' }], error: null };
      if (clave === 'dispositivos_push') return { data: [{ token: TOKEN, usuario_id: CONDUCTOR }], error: null };
      return { data: null, error: null };
    });
    await avisos.demanda('la_boca');
    // Solo CONDUCTOR tiene teléfono registrado.
    expect(cliente.enviar).toHaveBeenCalledTimes(1);
    expect(cliente.enviar.mock.calls[0][0][0].body).toContain('La Boca');
  });

  test('si la BD falla, no lanza (criterio 12 del 004)', async () => {
    const { avisos } = montar(() => ({ data: null, error: { message: 'caída' } }));
    await expect(avisos.saldo()).resolves.toBeUndefined();
    await expect(avisos.demanda('x')).resolves.toBeUndefined();
  });

  test('con AVISOS_ACTIVOS=false no consulta nada', async () => {
    const db = crearDb(() => ({ data: [], error: null }));
    const avisos = crearAvisos({ obtenerDb: () => db, cliente: { enviar: jest.fn() }, activos: false });
    await avisos.saldo();
    await avisos.demanda();
    expect(db.llamadas).toHaveLength(0);
  });

  test('la revisión periódica es de 15 min salvo que el .env diga otra cosa válida', () => {
    delete process.env.AVISOS_CUPO_CADA_MIN;
    expect(minutosRevisionCupo()).toBe(15);
    process.env.AVISOS_CUPO_CADA_MIN = '5';
    expect(minutosRevisionCupo()).toBe(5);
    process.env.AVISOS_CUPO_CADA_MIN = '0';
    expect(minutosRevisionCupo()).toBe(15);
    delete process.env.AVISOS_CUPO_CADA_MIN;
  });
});

describe('022 · GET /api/admin/conductores/cupo (criterios 1 y 2)', () => {
  const FILAS = [
    { conductor_id: CONDUCTOR, nombre: 'Carla', estado_verificacion: 'aprobado', saldo: '0.90', cupo: 'casi_sin_cupo', viajes_alcanza: 9, ultima_recarga: null, servicios_7d: 3, avisos_demanda: true },
    { conductor_id: OTRO, nombre: 'Diego', estado_verificacion: 'aprobado', saldo: '5.00', cupo: 'con_cupo', viajes_alcanza: 50, ultima_recarga: '2026-11-27T12:00:00Z', servicios_7d: 0, avisos_demanda: false },
  ];
  const db = () => crearDb((clave) => {
    if (clave === 'rpc:cupo_conductores') return { data: FILAS, error: null };
    if (clave === 'rpc:telefonos_admin') return { data: [{ id: CONDUCTOR, telefono: '0992222222' }], error: null };
    return { data: null, error: null };
  });

  test('lista con teléfono y números, sin filtro', async () => {
    const res = crearRes();
    await listarCupo({ query: {}, supabase: db(), user: { id: 'admin' } }, res);
    const { data } = cuerpo(res);
    expect(data).toHaveLength(2);
    expect(data[0]).toEqual({
      conductorId: CONDUCTOR, nombre: 'Carla', telefono: '0992222222', estadoVerificacion: 'aprobado', saldo: 0.9,
      cupo: 'casi_sin_cupo', viajesAlcanza: 9, ultimaRecarga: null, servicios7d: 3, avisosDemanda: true,
    });
    expect(data[1].telefono).toBeNull();
  });

  test('filtra por cupo y rechaza un filtro inválido', async () => {
    const res = crearRes();
    await listarCupo({ query: { cupo: 'casi_sin_cupo' }, supabase: db(), user: { id: 'admin' } }, res);
    expect(cuerpo(res).data.map((f) => f.nombre)).toEqual(['Carla']);
    const mal = crearRes();
    await listarCupo({ query: { cupo: 'todos' }, supabase: db(), user: { id: 'admin' } }, mal);
    expect(mal.status).toHaveBeenCalledWith(400);
  });

  test('sin rol admin la BD responde solo_admin → 403, sin detalles internos', async () => {
    const res = crearRes();
    const noAdmin = crearDb(() => ({ data: null, error: { message: 'solo_admin' } }));
    await listarCupo({ query: {}, supabase: noAdmin, user: { id: 'x' } }, res);
    expect(res.status).toHaveBeenCalledWith(403);
    expect(JSON.stringify(cuerpo(res))).not.toContain('solo_admin');
  });
});

describe('022 · preferencias del conductor (criterio 8)', () => {
  test('lee la preferencia (encendida por defecto)', async () => {
    const res = crearRes();
    const db = crearDb(() => ({ data: { avisos_demanda: true }, error: null }));
    await verPreferencias({ supabase: db, user: { id: CONDUCTOR } }, res);
    expect(cuerpo(res).data).toEqual({ avisosDemanda: true });
  });

  test('apaga los avisos de demanda de su propia fila', async () => {
    const res = crearRes();
    const db = crearDb(() => ({ data: { avisos_demanda: false }, error: null }));
    await cambiarPreferencias({ body: { avisosDemanda: false }, supabase: db, user: { id: CONDUCTOR } }, res);
    expect(cuerpo(res).data).toEqual({ avisosDemanda: false });
    const ops = db.llamadas[0].ops;
    expect(ops).toContainEqual(['update', { avisos_demanda: false }]);
    expect(ops).toContainEqual(['eq', 'id', CONDUCTOR]);
  });

  test('rechaza valores que no son booleanos', async () => {
    const res = crearRes();
    await cambiarPreferencias({ body: { avisosDemanda: 'no' }, supabase: crearDb(() => ({})), user: { id: CONDUCTOR } }, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });
});

describe('022 · parámetros de avisos en el panel', () => {
  const guardar = async (body) => {
    const res = crearRes();
    const db = crearDb(() => ({ data: { cobro_activo: true, ...body }, error: null }));
    await cambiarParametros({ body, supabase: db, user: { id: 'admin' } }, res);
    return { res, db };
  };

  test('acepta umbral, horario, recordatorio, intervalo y tope', async () => {
    const body = { umbral_aviso: 1.5, avisos_desde: 6, avisos_hasta: 21, recordatorio_hora: 7, demanda_cada_min: 45, demanda_max_dia: 4 };
    const { res, db } = await guardar(body);
    expect(res.status).not.toHaveBeenCalledWith(400);
    expect(db.llamadas[0].ops).toContainEqual(['update', body]);
  });

  test.each([
    [{ avisos_desde: 24 }], [{ avisos_hasta: 0 }], [{ demanda_cada_min: 2 }],
    [{ demanda_max_dia: 1.5 }], [{ recordatorio_hora: '7' }], [{ umbral_aviso: -1 }],
  ])('rechaza %p', async (body) => {
    const { res } = await guardar(body);
    expect(res.status).toHaveBeenCalledWith(400);
  });
});
