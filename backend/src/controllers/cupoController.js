// @ts-check
/**
 * Seguimiento de cupo (022, criterio 1) y preferencia de avisos del conductor (criterio 8).
 * Todo con el JWT del usuario (`req.supabase`): la BD (0022) decide permisos y calcula el cupo.
 */
const asyncHandler = require('../utils/asyncHandler');
const { errorResponse, successResponse } = require('../utils/response');

/**
 * @typedef {import('express').Request & { user: { id: string, rol?: string }, supabase: any }} Req
 * @typedef {import('express').Response} Res
 */

const CUPOS = ['con_cupo', 'casi_sin_cupo', 'sin_cupo'];

/**
 * GET /api/admin/conductores/cupo?cupo=casi_sin_cupo: todos los conductores con su aprobación,
 * saldo, estado de cupo, viajes que les alcanzan, última recarga, servicios de 7 días y teléfono
 * (para «Recordar por WhatsApp», criterio 2). Los de menos saldo primero.
 */
const listarCupo = asyncHandler(async (/** @type {Req} */ req, /** @type {Res} */ res) => {
  const filtro = req.query.cupo;
  if (filtro !== undefined && (typeof filtro !== 'string' || !CUPOS.includes(filtro))) {
    return errorResponse(res, 400, `El cupo debe ser uno de: ${CUPOS.join(', ')}.`);
  }
  const db = req.supabase;
  const { data, error } = await db.rpc('cupo_conductores');
  if (error) {
    if (String(error.message).includes('solo_admin')) return errorResponse(res, 403, 'Solo un administrador puede ver el cupo.');
    return errorResponse(res, 500, 'No se pudo consultar el cupo de los conductores.', error.message);
  }
  const filas = (data || []).filter((/** @type {any} */ f) => !filtro || f.cupo === filtro);

  /** @type {Record<string, string | null>} */
  let telefonos = {};
  if (filas.length > 0) {
    const t = await db.rpc('telefonos_admin', { p_ids: filas.map((/** @type {any} */ f) => f.conductor_id) });
    if (t.error) return errorResponse(res, 500, 'No se pudo consultar los teléfonos.', t.error.message);
    telefonos = Object.fromEntries((t.data || []).map((/** @type {any} */ x) => [x.id, x.telefono]));
  }

  return successResponse(res, filas.map((/** @type {any} */ f) => ({
    conductorId: f.conductor_id,
    nombre: f.nombre,
    telefono: telefonos[f.conductor_id] ?? null,
    estadoVerificacion: f.estado_verificacion,
    saldo: Number(f.saldo ?? 0),
    cupo: f.cupo,
    viajesAlcanza: f.viajes_alcanza == null ? null : Number(f.viajes_alcanza),
    ultimaRecarga: f.ultima_recarga ?? null,
    servicios7d: Number(f.servicios_7d ?? 0),
    avisosDemanda: f.avisos_demanda !== false,
  })));
});

/** GET /api/conductores/preferencias: si recibe avisos de pedidos sin conductor. */
const verPreferencias = asyncHandler(async (/** @type {Req} */ req, /** @type {Res} */ res) => {
  const { data, error } = await req.supabase.from('perfiles').select('avisos_demanda').eq('id', req.user.id).maybeSingle();
  if (error) return errorResponse(res, 500, 'No se pudo consultar tus preferencias.', error.message);
  return successResponse(res, { avisosDemanda: data?.avisos_demanda !== false });
});

/** PATCH /api/conductores/preferencias { avisosDemanda: boolean } (criterio 8). */
const cambiarPreferencias = asyncHandler(async (/** @type {Req} */ req, /** @type {Res} */ res) => {
  const valor = req.body?.avisosDemanda;
  if (typeof valor !== 'boolean') return errorResponse(res, 400, '"avisosDemanda" debe ser true o false.');
  const { data, error } = await req.supabase.from('perfiles')
    .update({ avisos_demanda: valor }).eq('id', req.user.id).select('avisos_demanda').maybeSingle();
  if (error) return errorResponse(res, 500, 'No se pudo guardar tu preferencia.', error.message);
  if (!data) return errorResponse(res, 404, 'No encontramos tu perfil.');
  return successResponse(res, { avisosDemanda: data.avisos_demanda },
    valor ? 'Te avisaremos cuando haya pedidos sin conductor.' : 'Ya no te avisaremos de pedidos sin conductor.');
});

module.exports = { listarCupo, verPreferencias, cambiarPreferencias, CUPOS };
