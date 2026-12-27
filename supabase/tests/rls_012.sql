-- Pruebas de BD de la Enmienda 1 del 024 (0024): referencia de encomiendas por ruta y permisos.
-- Debe terminar con 'RLS 012: TODAS LAS PRUEBAS TERMINARON' y todas las filas en t.
\set ON_ERROR_STOP 1
\set QUIET 1
insert into auth.users values ('11111111-1111-1111-1111-111111111111');
insert into consentimientos (user_id, version) select id, 'prueba' from auth.users;
insert into perfiles (id, rol, nombre, telefono) values ('11111111-1111-1111-1111-111111111111', 'pasajero', 'Ana', '0991111111');

create or replace function pg_temp.debe_fallar(q text, nombre text) returns void language plpgsql as $$
begin
  begin execute q; exception when others then raise notice 'OK  % (bloqueado: %)', nombre, sqlerrm; return; end;
  raise exception 'FALLO: % se permitió', nombre;
end $$;
create or replace function pg_temp.ref(o text, d text, hora text) returns numeric language sql as $$
  select r.precio from puntos_encomienda a, puntos_encomienda b, referencia_encomienda(
    extensions.st_y(a.centro::extensions.geometry), extensions.st_x(a.centro::extensions.geometry),
    extensions.st_y(b.centro::extensions.geometry), extensions.st_x(b.centro::extensions.geometry),
    ('2026-12-27 ' || hora || '-05')::timestamptz) r
  where a.id = o and b.id = d $$;

\echo '--- criterio 9: precio de la lista, ida y vuelta ---'
select (pg_temp.ref(v.o, v.d, '15:00') = v.p and pg_temp.ref(v.d, v.o, '15:00') = v.p) as ruta_ok
from (values ('los_arenales','los_arenales',1.50),('los_arenales','los_ranchos',1.50),('los_arenales','crucita',2.00),
  ('los_arenales','las_gilces',2.50),('los_arenales','la_sequita',2.50),('los_arenales','la_boca',2.75),
  ('crucita','los_ranchos',2.00),('crucita','las_gilces',2.75),('crucita','la_boca',3.00)) v(o, d, p);
select (select precio from referencia_encomienda(-0.87042, -80.54016, -0.79313, -80.51688, '2026-12-27 15:00-05')) = 3.00 as letras_a_manglar_la_boca;

\echo '--- criterio 11: sin precio en la lista no hay cifra ---'
select pg_temp.ref('los_ranchos', 'la_boca', '15:00') is null as ruta_sin_precio;
select not exists (select 1 from referencia_encomienda(-0.86998, -80.53995, -0.88464, -80.54802)) as mirador_fuera_de_la_lista;
select not exists (select 1 from referencia_encomienda(-0.86998, -80.53995, -1.05, -80.45)) as fuera_de_crucita;

\echo '--- noche: 0,50 mas de 22:00 a 05:00 ---'
select pg_temp.ref('los_arenales', 'crucita', '21:59') = 2.00 as antes;
select pg_temp.ref('los_arenales', 'crucita', '22:00') = 2.50 as desde_las_diez;
select pg_temp.ref('crucita', 'la_boca', '04:59') = 3.50 as madrugada;
select pg_temp.ref('crucita', 'la_boca', '05:00') = 3.00 as termina_a_las_cinco;

\echo '--- sigue a convenir y nadie cambia la lista ---'
set role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false) is not null as sesion;
select count(*) = 9 as usuario_lee_rutas from rutas_encomienda;
select pg_temp.debe_fallar($q$update rutas_encomienda set precio = 0.01$q$, 'usuario cambia una ruta');
select pg_temp.debe_fallar($q$delete from puntos_encomienda$q$, 'usuario borra un punto');
reset role;
set role anon;
select precio = 2.00 as visitante_consulta from referencia_encomienda(-0.85761, -80.53305, -0.86998, -80.53995, '2026-12-27 15:00-05');
reset role;
select pg_temp.debe_fallar($q$insert into rutas_encomienda values ('crucita','los_arenales',9)$q$, 'mismo par al reves');
update rutas_encomienda set activa = false where desde_id = 'crucita' and hasta_id = 'la_boca';
select pg_temp.ref('crucita', 'la_boca', '15:00') is null as ruta_apagada;
select total = 0.50 as pasajeros_no_cambian from cotizar_viaje(-0.85676, -80.53187, -0.86998, -80.53995, 1, '2026-12-27 15:00-05');

\echo 'RLS 012: TODAS LAS PRUEBAS TERMINARON'
