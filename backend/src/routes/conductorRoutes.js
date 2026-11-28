// @ts-check
const express = require('express');
const { rateLimit } = require('express-rate-limit');
const router = express.Router();
const { enviarVerificacion, obtenerMiVerificacion, cambiarDisponibilidad, actualizarUbicacion } = require('../controllers/conductorController');
const authMiddleware = require('../middlewares/authMiddleware');
const { misResenas } = require('../controllers/viajeEnCursoController');
const roleMiddleware = require('../middlewares/roleMiddleware');
const { misCreditos } = require('../controllers/creditosController');
const { verPreferencias, cambiarPreferencias } = require('../controllers/cupoController');

// Solo conductores: enviar o corregir su solicitud de verificación y ver su estado.
router.post('/verificacion', authMiddleware, roleMiddleware(['conductor']), enviarVerificacion);
router.get('/verificacion', authMiddleware, roleMiddleware(['conductor']), obtenerMiVerificacion);

// Ponerse disponible o dejar de estarlo (paso 003). La ubicación va por socket (update_location).
router.patch('/disponibilidad', authMiddleware, roleMiddleware(['conductor']), cambiarDisponibilidad);

// Reseñas propias, sin autor (paso 005, criterio 17).
router.get('/resenas', authMiddleware, roleMiddleware(['conductor']), misResenas);

// Saldo, reglas y movimientos de créditos propios (020, criterio 7).
router.get('/creditos', authMiddleware, roleMiddleware(['conductor']), misCreditos);

// Avisos de pedidos sin conductor encendidos o apagados (022, criterio 8).
router.get('/preferencias', authMiddleware, roleMiddleware(['conductor']), verPreferencias);
router.patch('/preferencias', authMiddleware, roleMiddleware(['conductor']), cambiarPreferencias);

// Respaldo REST de update_location (paso 004, plan P11). Límite por conductor, no por IP:
// detrás del CGNAT de las operadoras muchos conductores comparten IP. La app envía como mucho
// cada 5 s; 2 envíos cada 5 s dan margen a un reintento.
const limiteUbicacion = rateLimit({
  windowMs: 5000,
  limit: 2,
  keyGenerator: (req) => /** @type {any} */ (req).user.id,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { status: 'error', message: 'Envías tu ubicación demasiado seguido.' },
});
router.post('/ubicacion', authMiddleware, roleMiddleware(['conductor']), limiteUbicacion, actualizarUbicacion);

module.exports = router;
