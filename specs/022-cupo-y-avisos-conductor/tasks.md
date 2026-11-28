# 022 · Tareas

- [x] **T1 · Migración 0022: parámetros, preferencia, registro de avisos y funciones (criterios 1, 4 a 10).** *Prueba:* `supabase/tests/rls_010.sql` (37 en verde) y `rls_001` a `rls_009` sin cambios, en Postgres 16 + PostGIS local, 28 nov 2026.
- [x] **T2 · API: cupo, preferencias y parámetros nuevos (criterios 1, 2 y 8).** *Prueba:* `backend/tests/cupo022.test.js`.
- [x] **T3 · Avisos de saldo y de demanda desde el despachador y la revisión periódica (criterios 4 a 7, 9).** *Prueba:* `cupo022.test.js` y `despachador.test.js` (demanda solo sin disponibles; saldo al aceptar; un aviso que lanza no detiene el cierre). Backend 540/540, `npm run typecheck` y `npm audit` limpios.
- [x] **T4 · Panel: vista «Cupo», «Recordar por WhatsApp», recarga rápida y parámetros (criterios 1 a 3).** *Prueba:* `frontend/tests/cupo022.test.ts`.
- [x] **T5 · Conductor: preferencia de demanda, canal `cuenta` y destino al tocar el aviso (criterios 4 a 6 y 8).** *Prueba:* `cupo022.test.ts`. Frontend 644/644, `tsc --noEmit` sin errores.
- [ ] **T6 · Producción:** 0022 aplicada, advisors sin hallazgos nuevos, backend actualizado en la VM y EAS Update publicado.
- [ ] **T7 · Prueba de campo:** un conductor baja de 1,00 USD y recibe «casi sin cupo»; uno desconectado recibe el aviso de demanda; David manda un recordatorio por WhatsApp desde el panel.
