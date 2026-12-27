-- Pruebas de RLS del paso 001. Debe terminar con 'RLS: TODAS LAS PRUEBAS TERMINARON' y todas las filas en t.
\set ON_ERROR_STOP 1
\set QUIET 1
-- Sin tarifa nocturna (0023): estas pruebas comprueban el precio normal a cualquier hora.
update zonas set precio_noche = null, noche_desde = null, noche_hasta = null;
insert into auth.users values ('11111111-1111-1111-1111-111111111111'),('22222222-2222-2222-2222-222222222222'),('33333333-3333-3333-3333-333333333333'),('44444444-4444-4444-4444-444444444444');

create or replace function pg_temp.como(uid text) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', uid, false); end $$;
create or replace function pg_temp.debe_fallar(q text, nombre text) returns void language plpgsql as $$
declare n int;
begin
  begin
    execute q; get diagnostics n = row_count;
    if n = 0 then raise notice 'OK  % (0 filas afectadas)', nombre; return; end if;
  exception when insufficient_privilege or check_violation or not_null_violation then
    raise notice 'OK  % (bloqueado: %)', nombre, sqlerrm; return;
  end;
  raise exception 'FALLO: % se permitió (% filas)', nombre, n;
end $$;
grant execute on all functions in schema pg_temp to authenticated;

\echo '--- criterio 2 y 3: catálogo ---'
select (select count(*) from sectores) = 5 and (select count(*) from sectores where id in ('la_boca','las_gilces','los_arenales','malecon','la_loma')) = 5 as semilla_ok;
select (select precio_por_persona from zonas where id = 'crucita') = 0.50 as precio_por_persona_ok;
select to_regclass('public.tarifas') is null and to_regproc('public.obtener_tarifa') is null as sin_tarifas_por_ruta;

-- Paso 002: sin consentimiento no hay perfil, y solo los conductores aprobados operan.
insert into consentimientos (user_id, version) select id, 'test' from auth.users;

set role authenticated;
\echo '--- perfiles ---'
select pg_temp.como('11111111-1111-1111-1111-111111111111');
insert into perfiles (id, rol, nombre, telefono) values ('11111111-1111-1111-1111-111111111111','pasajero','Pedro','0991111111');
select pg_temp.debe_fallar($q$insert into perfiles (id, rol, nombre, telefono) values ('33333333-3333-3333-3333-333333333333','pasajero','Suplantado','0993333330')$q$, 'insertar perfil ajeno');
select pg_temp.como('33333333-3333-3333-3333-333333333333');
select pg_temp.debe_fallar($q$insert into perfiles (id, rol, nombre, telefono) values ('33333333-3333-3333-3333-333333333333','admin','Hacker','0993333333')$q$, 'auto-asignarse admin');
insert into perfiles (id, rol, nombre, telefono) values ('33333333-3333-3333-3333-333333333333','pasajero','Xavi','0993333333');
select pg_temp.como('11111111-1111-1111-1111-111111111111');
select pg_temp.debe_fallar($q$update perfiles set rol='admin' where id='11111111-1111-1111-1111-111111111111'$q$, 'cambiar su propio rol');
select pg_temp.como('22222222-2222-2222-2222-222222222222');
insert into perfiles (id, rol, nombre, telefono) values ('22222222-2222-2222-2222-222222222222','conductor','Carla','0992222222');
select pg_temp.como('44444444-4444-4444-4444-444444444444');
insert into perfiles (id, rol, nombre, telefono) values ('44444444-4444-4444-4444-444444444444','conductor','Diego','0994444444');
reset role;
insert into conductores_verificacion (conductor_id, cedula, foto_conductor, foto_cedula, foto_vehiculo, estado, revisado_por) values
  ('22222222-2222-2222-2222-222222222222','1700000002','22222222-2222-2222-2222-222222222222/conductor.jpg','22222222-2222-2222-2222-222222222222/cedula.jpg','22222222-2222-2222-2222-222222222222/vehiculo.jpg','aprobado',null),
  ('44444444-4444-4444-4444-444444444444','1700000004','44444444-4444-4444-4444-444444444444/conductor.jpg','44444444-4444-4444-4444-444444444444/cedula.jpg','44444444-4444-4444-4444-444444444444/vehiculo.jpg','aprobado',null);
set role authenticated;

\echo '--- tricimotos ---'
select pg_temp.como('11111111-1111-1111-1111-111111111111');
select pg_temp.debe_fallar($q$insert into tricimotos (conductor_id, placa) values ('11111111-1111-1111-1111-111111111111','PAS-001')$q$, 'pasajero registra tricimoto');
select pg_temp.como('22222222-2222-2222-2222-222222222222');
insert into tricimotos (conductor_id, placa) values ('22222222-2222-2222-2222-222222222222','ABC-123');
update tricimotos set estado='disponible', sector_id='malecon', ubicacion_actual=extensions.st_geogfromtext('SRID=4326;POINT(-80.5432 -1.0448)') where conductor_id='22222222-2222-2222-2222-222222222222';
select pg_temp.debe_fallar($q$update tricimotos set placa='ZZZ-999' where conductor_id='22222222-2222-2222-2222-222222222222'$q$, 'cambiar su placa');
select pg_temp.como('44444444-4444-4444-4444-444444444444');
insert into tricimotos (conductor_id, placa) values ('44444444-4444-4444-4444-444444444444','DEF-456');
select pg_temp.debe_fallar($q$update tricimotos set estado='inactivo' where conductor_id='22222222-2222-2222-2222-222222222222'$q$, 'modificar tricimoto ajena');
select pg_temp.como('11111111-1111-1111-1111-111111111111');
select count(*) = 1 as pasajero_ve_solo_disponibles from tricimotos;

\echo '--- viajes ---'
-- Un viaje activo por pasajero (0012): el de 3 pasajeros se prueba y se cancela antes del otro.
insert into viajes (id, pasajero_id, origen, destino, pasajeros, destino_descripcion) values ('aaaaaaaa-0000-0000-0000-000000000002','11111111-1111-1111-1111-111111111111', extensions.st_geogfromtext('SRID=4326;POINT(-80.5375 -0.8706)'), extensions.st_geogfromtext('SRID=4326;POINT(-80.5400 -0.8350)'), 3, 'Frente al muelle');
-- El destino cae en el sector Las Gilces: 1,00 por persona desde la 0023.
select tarifa = 3.00 as tarifa_tres_pasajeros_ok from viajes where id = 'aaaaaaaa-0000-0000-0000-000000000002';
select pg_temp.debe_fallar($q$insert into viajes (pasajero_id, origen, destino, pasajeros) values ('11111111-1111-1111-1111-111111111111', extensions.st_geogfromtext('SRID=4326;POINT(0 0)'), extensions.st_geogfromtext('SRID=4326;POINT(0 0)'), 0)$q$, 'viaje con 0 pasajeros');
select pg_temp.debe_fallar($q$update viajes set pasajeros=1 where id='aaaaaaaa-0000-0000-0000-000000000002'$q$, 'pasajero cambia el numero de pasajeros');
-- Desde el 005 el estado cambia solo por funciones (cancelar mientras busca: sin motivo).
select cancelar_viaje('aaaaaaaa-0000-0000-0000-000000000002');
-- El cliente intenta fijar su propia tarifa (9.99): la BD la recalcula a 0,50 x 1 pasajero.
insert into viajes (id, pasajero_id, origen, destino, tarifa) values ('aaaaaaaa-0000-0000-0000-000000000001','11111111-1111-1111-1111-111111111111', extensions.st_geogfromtext('SRID=4326;POINT(-80.5375 -0.8706)'), extensions.st_geogfromtext('SRID=4326;POINT(-80.5428 -0.8728)'), 9.99);
select tarifa = 0.50 and pasajeros = 1 as tarifa_un_pasajero_ok from viajes where id = 'aaaaaaaa-0000-0000-0000-000000000001';
select pg_temp.debe_fallar($q$update viajes set tarifa=0.01 where id='aaaaaaaa-0000-0000-0000-000000000001'$q$, 'pasajero cambia la tarifa');
select pg_temp.como('22222222-2222-2222-2222-222222222222');
select pg_temp.debe_fallar($q$insert into viajes (pasajero_id, origen, destino) values ('22222222-2222-2222-2222-222222222222', extensions.st_geogfromtext('SRID=4326;POINT(0 0)'), extensions.st_geogfromtext('SRID=4326;POINT(0 0)'))$q$, 'conductor crea viaje');
select count(*) = 0 as conductor_sin_oferta_no_ve_solicitado from viajes where estado='solicitado';
-- Desde 0012 se acepta solo con una oferta del despachador (clave de servicio) y por aceptar_viaje().
reset role; set role service_role;
select count(*) = 1 as oferta_creada from crear_ofertas('aaaaaaaa-0000-0000-0000-000000000001', array['22222222-2222-2222-2222-222222222222']::uuid[], 'secuencial', now() + interval '15 seconds');
reset role; set role authenticated;
select pg_temp.como('22222222-2222-2222-2222-222222222222');
select count(*) = 1 as conductor_con_oferta_ve_solicitado from viajes where estado='solicitado';
select count(*) = 1 as conductor_acepta from aceptar_viaje('aaaaaaaa-0000-0000-0000-000000000001');
-- aceptar_viaje ya crea el chat; se borra para probar abajo sus políticas paso a paso.
reset role; delete from threads where viaje_id = 'aaaaaaaa-0000-0000-0000-000000000001'; set role authenticated;
select pg_temp.como('44444444-4444-4444-4444-444444444444');
select count(*) = 0 as otro_conductor_ya_no_lo_ve from viajes;
select pg_temp.como('33333333-3333-3333-3333-333333333333');
select count(*) = 0 as otro_pasajero_no_lo_ve from viajes;

\echo '--- chat ---'
select pg_temp.como('22222222-2222-2222-2222-222222222222');
insert into threads (id, viaje_id, created_by) values ('bbbbbbbb-0000-0000-0000-000000000001','aaaaaaaa-0000-0000-0000-000000000001','22222222-2222-2222-2222-222222222222');
insert into thread_members (thread_id, user_id) values ('bbbbbbbb-0000-0000-0000-000000000001','11111111-1111-1111-1111-111111111111'),('bbbbbbbb-0000-0000-0000-000000000001','22222222-2222-2222-2222-222222222222');
select pg_temp.debe_fallar($q$insert into thread_members (thread_id, user_id) values ('bbbbbbbb-0000-0000-0000-000000000001','33333333-3333-3333-3333-333333333333')$q$, 'meter a un tercero al chat');
insert into messages (thread_id, sender_id, content) values ('bbbbbbbb-0000-0000-0000-000000000001','22222222-2222-2222-2222-222222222222','Voy en camino');
select pg_temp.como('11111111-1111-1111-1111-111111111111');
select count(*) = 1 as pasajero_lee_mensaje from messages;
select nombre = 'Carla' as pasajero_ve_nombre_conductor from perfiles where id='22222222-2222-2222-2222-222222222222';
select pg_temp.debe_fallar($q$insert into messages (thread_id, sender_id, content) values ('bbbbbbbb-0000-0000-0000-000000000001','22222222-2222-2222-2222-222222222222','suplantación')$q$, 'enviar mensaje como otro');
select pg_temp.como('33333333-3333-3333-3333-333333333333');
select count(*) = 0 as tercero_no_lee_mensajes from messages;
select count(*) = 0 as tercero_no_ve_perfil_conductor from perfiles where id='22222222-2222-2222-2222-222222222222';

\echo '--- estados y trigger ---'
select pg_temp.como('22222222-2222-2222-2222-222222222222');
select iniciar_viaje('aaaaaaaa-0000-0000-0000-000000000001');
select updated_at > creado_en as trigger_updated_at_ok from viajes where id='aaaaaaaa-0000-0000-0000-000000000001';

\echo '--- anon ---'
reset role; set role anon;
select count(*) = 5 as anon_lee_sectores from sectores;
-- Desde la 0019 (007) anon ni siquiera tiene permiso de lectura sobre perfiles.
select pg_temp.debe_fallar($q$select count(*) from perfiles$q$, 'anon lee perfiles');
select count(*) = 0 as anon_no_lee_viajes from viajes;
reset role;
\echo 'RLS: TODAS LAS PRUEBAS TERMINARON'
