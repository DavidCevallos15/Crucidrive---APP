-- Pruebas de BD del 024 (0023): tarifas por destino, mínimo por viaje, noche y permisos.
-- Debe terminar con 'RLS 011: TODAS LAS PRUEBAS TERMINARON' y todas las filas en t.
\set ON_ERROR_STOP 1
\set QUIET 1
insert into auth.users values ('11111111-1111-1111-1111-111111111111');
insert into consentimientos (user_id, version) select id, 'prueba' from auth.users;
insert into perfiles (id, rol, nombre, telefono) values ('11111111-1111-1111-1111-111111111111', 'pasajero', 'Ana', '0991111111');

create or replace function pg_temp.como(uid text) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', uid, false); end $$;
create or replace function pg_temp.debe_fallar(q text, nombre text) returns void language plpgsql as $$
begin
  begin execute q; exception when others then raise notice 'OK  % (bloqueado: %)', nombre, sqlerrm; return; end;
  raise exception 'FALLO: % se permitió', nombre;
end $$;
-- Total entre dos sectores (centro a centro) a una hora local de Ecuador.
create or replace function pg_temp.total(o text, d text, n int, hora text) returns numeric language sql as $$
  select c.total from sectores a, sectores b, cotizar_viaje(
    extensions.st_y(a.centro::extensions.geometry), extensions.st_x(a.centro::extensions.geometry),
    extensions.st_y(b.centro::extensions.geometry), extensions.st_x(b.centro::extensions.geometry),
    n, ('2026-12-26 ' || hora || '-05')::timestamptz) c
  where a.id = o and b.id = d $$;

\echo '--- criterio 1: rutas normales a 0,50 por persona ---'
select pg_temp.total('los_arenales', 'malecon', 1, '15:00') = 0.50 as normal_una;
select pg_temp.total('los_arenales', 'malecon', 4, '15:00') = 2.00 as normal_cuatro;

\echo '--- criterio 2: destinos especiales, ida y vuelta ---'
select pg_temp.total('malecon', 'la_loma', 2, '15:00') = 2.00 as mirador;
select pg_temp.total('los_arenales', 'las_gilces', 3, '15:00') = 3.00 as las_gilces;
select pg_temp.total('las_gilces', 'los_arenales', 3, '15:00') = 3.00 as las_gilces_vuelta;
select (select total from cotizar_viaje(-0.8700, -80.5399, -0.8676, -80.5071, 2, '2026-12-26 15:00-05')) = 2.00 as la_sequita_por_cercania;
select (select total from cotizar_viaje(-0.8700, -80.5399, -0.8795, -80.54368, 1, '2026-12-26 15:00-05')) = 0.50 as sector_la_loma_fuera_del_mirador_normal;
select pg_temp.total('las_gilces', 'las_gilces', 1, '15:00') = 0.50 as dentro_del_mismo_lugar_normal;

\echo '--- criterio 3: La Boca, mínimo 3,00 por viaje ---'
select pg_temp.total('malecon', 'la_boca', 1, '15:00') = 3.00 as boca_una;
select pg_temp.total('malecon', 'la_boca', 2, '15:00') = 3.00 as boca_dos;
select pg_temp.total('malecon', 'la_boca', 3, '15:00') = 4.50 as boca_tres;
select pg_temp.total('las_gilces', 'la_boca', 1, '15:00') = 3.00 as gana_la_tarifa_mayor;

\echo '--- criterio 4: tarifa nocturna de 22:00 a 05:00 ---'
select pg_temp.total('los_arenales', 'malecon', 2, '21:59') = 1.00 as antes_de_las_diez;
select pg_temp.total('los_arenales', 'malecon', 2, '22:00') = 2.00 as desde_las_diez;
select pg_temp.total('los_arenales', 'malecon', 2, '04:59') = 2.00 as madrugada;
select pg_temp.total('los_arenales', 'malecon', 2, '05:00') = 1.00 as termina_a_las_cinco;
select pg_temp.total('malecon', 'la_boca', 3, '23:00') = 4.50 as no_suma_al_destino_especial;
select nocturna and destino_especial is null as marca_nocturna
  from cotizar_viaje(-0.8568, -80.5319, -0.8700, -80.5399, 1, '2026-12-26 23:00-05');
select not nocturna and minimo = 3.00 and por_persona = 1.50 and destino_especial = 'La Boca' as detalle_de_la_boca
  from cotizar_viaje(-0.8700, -80.5399, -0.8015, -80.5210, 1, '2026-12-26 23:00-05');

\echo '--- criterio 5: el servidor cobra lo mismo que cotiza y el cliente no decide ---'
set role authenticated;
select pg_temp.como('11111111-1111-1111-1111-111111111111');
insert into viajes (id, pasajero_id, origen, destino, pasajeros, tarifa) values
  ('a0000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111',
   extensions.st_geogfromtext('SRID=4326;POINT(-80.5399 -0.8700)'), extensions.st_geogfromtext('SRID=4326;POINT(-80.5210 -0.8015)'), 1, 0.01);
select tarifa = 3.00 as viaje_a_la_boca_cobra_minimo from viajes where id = 'a0000000-0000-0000-0000-000000000001';

reset role;
update viajes set estado = 'cancelado' where id = 'a0000000-0000-0000-0000-000000000001';
set role authenticated;
insert into viajes (id, pasajero_id, origen, destino, sector_origen_id, sector_destino_id) values
  ('a0000000-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111',
   extensions.st_geogfromtext('SRID=4326;POINT(-80.5399 -0.8700)'), extensions.st_geogfromtext('SRID=4326;POINT(-80.5210 -0.8015)'), 'malecon', 'malecon');
select tarifa = 3.00 as sector_falso_no_baja_el_precio from viajes where id = 'a0000000-0000-0000-0000-000000000002';

\echo '--- criterio 6: permisos ---'
select count(*) = 4 as usuario_lee_tarifas from tarifas_destino;
select pg_temp.debe_fallar($q$update tarifas_destino set precio_por_persona = 0.01$q$, 'usuario cambia un precio');
select pg_temp.debe_fallar($q$insert into tarifas_destino (id, zona_id, nombre, sector_id, precio_por_persona) values ('x1','crucita','Xx','malecon',1)$q$, 'usuario crea una tarifa');
update zonas set precio_noche = 0.01;  -- RLS sin política de escritura: 0 filas
select precio_noche = 1.00 as usuario_no_cambia_la_noche from zonas where id = 'crucita';
reset role;
set role anon;
select pg_temp.debe_fallar($q$delete from tarifas_destino$q$, 'visitante borra tarifas');
select total = 3.00 as visitante_cotiza from cotizar_viaje(-0.8700, -80.5399, -0.8015, -80.5210, 2, '2026-12-26 15:00-05');
reset role;
select pg_temp.debe_fallar($q$select * from cotizar_viaje(-0.87,-80.53,-0.80,-80.52,0)$q$, 'cero pasajeros');

\echo '--- criterio 7: cambiar una fila cambia el precio ---'
update tarifas_destino set precio_por_persona = 2.00 where id = 'la_boca';
select pg_temp.total('malecon', 'la_boca', 3, '15:00') = 6.00 as precio_editado;
update tarifas_destino set activa = false where id = 'la_boca';
select pg_temp.total('malecon', 'la_boca', 1, '15:00') = 0.50 as tarifa_apagada;
update zonas set precio_noche = null, noche_desde = null, noche_hasta = null;
select pg_temp.total('los_arenales', 'malecon', 1, '23:00') = 0.50 as sin_noche;

\echo 'RLS 011: TODAS LAS PRUEBAS TERMINARON'
