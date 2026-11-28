/**
 * Instancia única del despachador (un solo proceso de backend; plan, riesgo "un solo proceso").
 * index.js la arranca; los controladores la usan para iniciar, cancelar y avisar aceptaciones.
 * Sin arrancar (por ejemplo en las pruebas de controladores) devuelve null y nadie despacha.
 */
const { crearDespachador } = require('./despachador');
const { conexiones } = require('./conexiones');
const { leerConfigDespacho } = require('./config');
const { getAdminClient } = require('../config/supabase');
const { crearAvisos } = require('../avisos');

let despachador = null;
let barrido = null;
let revisionCupo = null;

/** Cada cuánto se revisan los avisos de cupo pendientes (022): recordatorios y los que esperaban el horario. */
const minutosRevisionCupo = () => {
  const n = Number(process.env.AVISOS_CUPO_CADA_MIN);
  return Number.isInteger(n) && n >= 1 && n <= 180 ? n : 15;
};

/**
 * @param {import('socket.io').Server} io
 * @param {ReturnType<typeof leerConfigDespacho>} [config]
 */
const iniciarDespacho = async (io, config = leerConfigDespacho()) => {
  getAdminClient(); // falla al arrancar si falta SUPABASE_SERVICE_ROLE_KEY
  // Avisos con la app cerrada (paso 004, D-12): leen los teléfonos con la misma clave de servicio.
  const avisos = crearAvisos({ obtenerDb: getAdminClient });
  despachador = crearDespachador({ obtenerDb: getAdminClient, io, conexiones, config, avisos });
  await despachador.recuperar();
  barrido = setInterval(() => despachador.barrer(), config.barridoSeg * 1000);
  barrido.unref?.();
  // La BD decide a quién avisar y lo registra, así que repetir la revisión nunca duplica avisos.
  revisionCupo = setInterval(() => avisos.saldo(), minutosRevisionCupo() * 60 * 1000);
  revisionCupo.unref?.();
  return despachador;
};

const detenerDespacho = () => {
  clearInterval(barrido);
  clearInterval(revisionCupo);
  despachador?.detener();
  despachador = null;
};

const obtenerDespachador = () => despachador;

module.exports = { iniciarDespacho, detenerDespacho, obtenerDespachador, minutosRevisionCupo };
