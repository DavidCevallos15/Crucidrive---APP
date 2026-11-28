-- Pruebas de BD del 022 (0022): estados de cupo, avisos de saldo y de demanda con sus topes,
-- preferencia del conductor, permisos y vista de cupo del administrador.
-- Debe terminar con 'RLS 010: TODAS LAS PRUEBAS TERMINARON' y todas las filas en t.
\set ON_ERROR_STOP 1
\set QUIET 1
insert into auth.users values
  ('11111111-1111-1111-1111-111111111111'),  -- pasajera Ana
  ('22222222-2222-2222-2222-222222222222'),  -- conductora Carla (desconectada)
  ('44444444-4444-4444-4444-444444444444'),  -- conductor Diego (disponible)
  ('55555555-5555-5555-5555-555555555555'),  -- administrador
  ('66666666-6666-6666-6666-666666666666'),  -- conductora Eva (avisos de demanda apagados)
  ('77777777-7777-7777-7777-777777777777'),  -- conductor Fito (pendiente de aprobación)
  ('88888888-8888-8888-8888-888888888888');  -- conductora Gina (sin cupo)

create or replace function pg_temp.como(uid text) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', uid, false); end $$;
create or replace function pg_temp.debe_fallar_con(q text, patron text, nombre text) returns void language plpgsql as $$
begin
  begin
    execute q;
  exception when others then
    if sqlerrm like '%' || patron || '%' then raise notice 'OK  % (%)', nombre, sqlerrm; return; end if;
    raise exception 'FALLO: % falló con otro error: %', nombre, sqlerrm;
  end;
  raise exception 'FALLO: % se permitió', nombre;
end $$;
create or replace function pg_temp.filas(q text) returns bigint language plpgsql as $$
declare n bigint;
begin execute q; get diagnostics n = row_count; return n; end $$;
create or replace function pg_temp.mover(uid text, monto numeric) returns void language plpgsql as $$
begin perform private.registrar_movimiento(uid::uuid, 'ajuste', monto, p_motivo => 'prueba 022'); end $$;
-- Corre la tarea de saldo como el backend (clave de servicio) y devuelve 'tipo:saldo' por conductor.
create or replace function pg_temp.saldo_avisos(uid text default null) returns text language plpgsql as $$
declare r text;
begin
  set local role service_role;
  select string_agg(tipo || ':' || saldo::text, ',' order by tipo) into r
    from public.tomar_avisos_saldo(uid::uuid);
  reset role;
  return coalesce(r, '');
end $$;
create or replace function pg_temp.demanda() returns text language plpgsql as $$
declare r text;
begin
  set local role service_role;
  select string_agg(conductor_id::text, ',' order by conductor_id) into r from public.tomar_avisos_demanda();
  reset role;
  return coalesce(r, '');
end $$;
-- El libro es inmutable; solo esta prueba (dueña de la BD) adelanta fechas para simular días.
create or replace function pg_temp.atrasar_libro(uid text, dias int) returns void language plpgsql as $$
begin
  alter table movimientos_credito disable trigger movimientos_inmutables;
  update movimientos_credito set creado_en = creado_en - make_interval(days => dias) where conductor_id = uid::uuid;
  alter table movimientos_credito enable trigger movimientos_inmutables;
end $$;
create or replace function pg_temp.atrasar_avisos(uid text, tipo_aviso text, intervalo interval) returns void language sql as $$
  update avisos_conductor set enviado_en = enviado_en - intervalo where conductor_id = uid::uuid and tipo = tipo_aviso $$;
create or replace function pg_temp.horario_todo_el_dia() returns void language sql as $$
  update parametros_cobro set avisos_desde = 0, avisos_hasta = 24, recordatorio_hora = 0 $$;
-- Un horario que deja fuera la hora actual de Ecuador.
create or replace function pg_temp.fuera_de_horario() returns void language plpgsql as $$
declare h int := private.hora_ecuador();
begin
  if h = 23 then update parametros_cobro set avisos_desde = 0, avisos_hasta = 23;
  else update parametros_cobro set avisos_desde = h + 1, avisos_hasta = 24; end if;
end $$;
grant execute on all functions in schema pg_temp to authenticated, anon, service_role;

insert into consentimientos (user_id, version) select id, 'prueba' from auth.users;
insert into perfiles (id, rol, nombre, telefono) values
  ('11111111-1111-1111-1111-111111111111', 'pasajero', 'Ana', '0991111111'),
  ('22222222-2222-2222-2222-222222222222', 'conductor', 'Carla', '0992222222'),
  ('44444444-4444-4444-4444-444444444444', 'conductor', 'Diego', '0994444444'),
  ('55555555-5555-5555-5555-555555555555', 'admin', 'Admin', '0995555555'),
  ('66666666-6666-6666-6666-666666666666', 'conductor', 'Eva', '0996666666'),
  ('77777777-7777-7777-7777-777777777777', 'conductor', 'Fito', '0997777777'),
  ('88888888-8888-8888-8888-888888888888', 'conductor', 'Gina', '0998888888');
insert into tricimotos (conductor_id, placa, estado) values
  ('22222222-2222-2222-2222-222222222222', 'ABC-122', 'inactivo'),
  ('44444444-4444-4444-4444-444444444444', 'ABC-144', 'disponible'),
  ('66666666-6666-6666-6666-666666666666', 'ABC-166', 'inactivo'),
  ('77777777-7777-7777-7777-777777777777', 'ABC-177', 'inactivo'),
  ('88888888-8888-8888-8888-888888888888', 'ABC-188', 'inactivo');
insert into conductores_verificacion (conductor_id, cedula, foto_conductor, foto_cedula, foto_vehiculo, estado)
select id, c, id || '/conductor.jpg', id || '/cedula.jpg', id || '/vehiculo.jpg', e
from (values ('22222222-2222-2222-2222-222222222222'::uuid, '1700000022', 'aprobado'),
             ('44444444-4444-4444-4444-444444444444'::uuid, '1700000044', 'aprobado'),
             ('66666666-6666-6666-6666-666666666666'::uuid, '1700000066', 'aprobado'),
             ('77777777-7777-7777-7777-777777777777'::uuid, '1700000077', 'pendiente'),
             ('88888888-8888-8888-8888-888888888888'::uuid, '1700000088', 'aprobado')) as t(id, c, e);
-- Bono de 2,00 a los aprobados; Gina queda en 0,10.
select pg_temp.mover('88888888-8888-8888-8888-888888888888', -1.90);

\echo '--- parámetros por defecto (C1 a C4) ---'
select umbral_aviso = 1.00 and avisos_desde = 6 and avisos_hasta = 21 and recordatorio_hora = 7
   and demanda_cada_min = 45 and demanda_max_dia = 4 as parametros_por_defecto from parametros_cobro;
select avisos_demanda as demanda_encendida_por_defecto from perfiles where id = '22222222-2222-2222-2222-222222222222';
select pg_temp.horario_todo_el_dia();

\echo '--- criterio 10: con el cobro apagado no hay avisos de saldo ---'
select pg_temp.saldo_avisos() = '' as sin_avisos_con_cobro_apagado;
update parametros_cobro set cobro_activo = true;

\echo '--- criterio 4: «casi sin cupo» una vez al cruzar el umbral ---'
select pg_temp.mover('22222222-2222-2222-2222-222222222222', -0.90);   -- 1,10
select pg_temp.saldo_avisos('22222222-2222-2222-2222-222222222222') = '' as con_cupo_sin_aviso;
select pg_temp.mover('22222222-2222-2222-2222-222222222222', -0.10);   -- 1,00 (igual al umbral)
select pg_temp.saldo_avisos('22222222-2222-2222-2222-222222222222') = '' as en_el_umbral_sin_aviso;
select pg_temp.mover('22222222-2222-2222-2222-222222222222', -0.10);   -- 0,90
select pg_temp.saldo_avisos('22222222-2222-2222-2222-222222222222') = 'casi_sin_cupo:0.90' as cruza_umbral_avisa;
select pg_temp.mover('22222222-2222-2222-2222-222222222222', -0.10);   -- 0,80
select pg_temp.saldo_avisos('22222222-2222-2222-2222-222222222222') = '' as segundo_descuento_no_repite;
select pg_temp.mover('22222222-2222-2222-2222-222222222222', 5.00);    -- recarga: 5,80
select pg_temp.saldo_avisos('22222222-2222-2222-2222-222222222222') = '' as tras_recargar_con_cupo;
select pg_temp.mover('22222222-2222-2222-2222-222222222222', -4.90);   -- 0,90 otra vez
select pg_temp.saldo_avisos('22222222-2222-2222-2222-222222222222') = 'casi_sin_cupo:0.90' as nuevo_cruce_tras_recarga_avisa;

\echo '--- criterio 5: «sin cupo» al quedarse sin saldo, luego 1 por día, máximo 3 ---'
select pg_temp.saldo_avisos('88888888-8888-8888-8888-888888888888') = 'sin_cupo:0.10' as sin_cupo_avisa;
select pg_temp.saldo_avisos('88888888-8888-8888-8888-888888888888') = '' as mismo_dia_no_repite;
select pg_temp.atrasar_libro('88888888-8888-8888-8888-888888888888', 10);
select pg_temp.atrasar_avisos('88888888-8888-8888-8888-888888888888', 'sin_cupo', interval '1 day');
select pg_temp.saldo_avisos('88888888-8888-8888-8888-888888888888') = 'sin_cupo:0.10' as recordatorio_dia_2;
select pg_temp.atrasar_avisos('88888888-8888-8888-8888-888888888888', 'sin_cupo', interval '1 day');
update parametros_cobro set recordatorio_hora = 23, avisos_hasta = 24;
select private.hora_ecuador() = 23 or pg_temp.saldo_avisos('88888888-8888-8888-8888-888888888888') = ''
   as recordatorio_espera_su_hora;
update parametros_cobro set recordatorio_hora = 0;
select pg_temp.saldo_avisos('88888888-8888-8888-8888-888888888888') = 'sin_cupo:0.10' as recordatorio_dia_3;
select pg_temp.atrasar_avisos('88888888-8888-8888-8888-888888888888', 'sin_cupo', interval '1 day');
select pg_temp.saldo_avisos('88888888-8888-8888-8888-888888888888') = '' as no_mas_de_3;
select (select count(*) from avisos_conductor where conductor_id = '88888888-8888-8888-8888-888888888888') = 3
   as tres_registrados;

\echo '--- criterio 7: fuera del horario no hay avisos de saldo ni de demanda ---'
select pg_temp.mover('66666666-6666-6666-6666-666666666666', -1.50);   -- Eva: 0,50
select pg_temp.fuera_de_horario();
select pg_temp.saldo_avisos() = '' as saldo_espera_el_horario;
select pg_temp.demanda() = '' as demanda_no_fuera_de_horario;
select pg_temp.horario_todo_el_dia();
select pg_temp.saldo_avisos() = 'casi_sin_cupo:0.50' as saldo_sale_al_entrar_al_horario;

\echo '--- criterios 6 y 8: aviso de demanda, topes y preferencia ---'
update perfiles set avisos_demanda = false where id = '66666666-6666-6666-6666-666666666666';
-- Carla: aprobada, desconectada, con cupo. Diego: disponible. Eva: apagó la demanda.
-- Fito: pendiente. Gina: sin cupo.
select pg_temp.demanda() = '22222222-2222-2222-2222-222222222222' as solo_carla_recibe_demanda;
select pg_temp.demanda() = '' as no_repite_antes_del_intervalo;
select pg_temp.atrasar_avisos('22222222-2222-2222-2222-222222222222', 'demanda', interval '46 minutes');
select pg_temp.demanda() = '22222222-2222-2222-2222-222222222222' as repite_tras_el_intervalo;
update parametros_cobro set demanda_max_dia = 2;
select pg_temp.atrasar_avisos('22222222-2222-2222-2222-222222222222', 'demanda', interval '46 minutes');
select private.hora_ecuador() = 0 or pg_temp.demanda() = '' as respeta_tope_diario;  -- a medianoche el atraso cae en otro día
update parametros_cobro set demanda_max_dia = 4, cobro_activo = false;
select pg_temp.demanda() like '%88888888-8888-8888-8888-888888888888%' as sin_cobro_todos_tienen_cupo;
update parametros_cobro set cobro_activo = true;

\echo '--- criterio 9 y permisos ---'
set role authenticated;
select pg_temp.como('22222222-2222-2222-2222-222222222222');
select count(*) > 0 and bool_and(conductor_id = '22222222-2222-2222-2222-222222222222') as conductora_ve_solo_sus_avisos
  from avisos_conductor;
select pg_temp.debe_fallar_con($q$insert into avisos_conductor (conductor_id, tipo) values
  ('22222222-2222-2222-2222-222222222222', 'demanda')$q$, 'permission denied', 'conductora no escribe avisos');
select pg_temp.debe_fallar_con($q$select * from tomar_avisos_saldo()$q$, 'permission denied', 'conductora no corre la tarea de saldo');
select pg_temp.debe_fallar_con($q$select * from tomar_avisos_demanda()$q$, 'permission denied', 'conductora no corre la demanda');
select pg_temp.debe_fallar_con($q$select * from cupo_conductores()$q$, 'solo_admin', 'conductora no ve el cupo de todos');
select pg_temp.filas($q$update perfiles set avisos_demanda = false where id = '22222222-2222-2222-2222-222222222222'$q$) = 1
   as conductora_apaga_su_demanda;
select pg_temp.filas($q$update perfiles set avisos_demanda = false where id = '44444444-4444-4444-4444-444444444444'$q$) = 0
   as no_cambia_la_de_otro;
select avisos_demanda = false as lee_su_preferencia from perfiles where id = '22222222-2222-2222-2222-222222222222';
select pg_temp.filas($q$update parametros_cobro set umbral_aviso = 0$q$) = 0 as conductora_no_cambia_umbral;
select pg_temp.como('55555555-5555-5555-5555-555555555555');
select count(*) = 3 as admin_ve_avisos_de_todos from (select distinct conductor_id from avisos_conductor) a;
select pg_temp.filas($q$update parametros_cobro set umbral_aviso = 1.50, demanda_cada_min = 30$q$) = 1 as admin_cambia_parametros;
reset role;
set role anon;
select pg_temp.debe_fallar_con($q$select * from tomar_avisos_demanda()$q$, 'permission denied', 'anónimo no corre la demanda');
reset role;

\echo '--- criterio 1: cupo de todos los conductores para el panel ---'
set role authenticated;
select pg_temp.como('55555555-5555-5555-5555-555555555555');
select count(*) = 5 as admin_ve_5_conductores from cupo_conductores();
select cupo = 'sin_cupo' and saldo = 0.10 and viajes_alcanza = 1 and estado_verificacion = 'aprobado'
   as gina_sin_cupo from cupo_conductores() where nombre = 'Gina';
select cupo = 'casi_sin_cupo' and saldo = 0.90 and viajes_alcanza = 9 as carla_casi_sin_cupo
  from cupo_conductores() where nombre = 'Carla';
select cupo = 'con_cupo' and saldo = 2.00 and viajes_alcanza = 20 as diego_con_cupo
  from cupo_conductores() where nombre = 'Diego';
select estado_verificacion = 'pendiente' and saldo = 0 as fito_pendiente from cupo_conductores() where nombre = 'Fito';
select (select nombre from cupo_conductores() limit 1) = 'Fito' as ordena_por_saldo_menor;
reset role;

\echo 'RLS 010: TODAS LAS PRUEBAS TERMINARON'
