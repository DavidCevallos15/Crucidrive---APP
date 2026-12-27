-- Paso 024, Enmienda 1 · Precio de referencia de encomiendas por ruta (criterios 9 y 11).
-- Orienta y no cobra: la tarifa de una encomienda sigue null y se acuerda por el chat (D-14).
-- Se edita por filas, como tarifas_destino: no hace falta publicar la app.

-- Se suma al precio de la ruta en el horario nocturno de la zona (0023).
alter table public.zonas
  add column recargo_noche_encomienda numeric(5,2) check (recargo_noche_encomienda > 0);

-- Lugares de la lista de precios. Un punto pertenece al centro más cercano, si está dentro de su radio.
create table public.puntos_encomienda (
  id      text primary key check (id ~ '^[a-z][a-z0-9_]{1,39}$'),
  zona_id text not null references public.zonas(id) on delete cascade,
  nombre  text not null check (char_length(btrim(nombre)) between 2 and 80),
  centro  extensions.geography(point, 4326) not null,
  radio_m integer not null check (radio_m between 50 and 5000)
);
create index idx_puntos_encomienda_zona on public.puntos_encomienda (zona_id);

-- Ida y vuelta cuestan igual: cada par se guarda una sola vez, en cualquier orden.
create table public.rutas_encomienda (
  desde_id text not null references public.puntos_encomienda(id) on delete cascade,
  hasta_id text not null references public.puntos_encomienda(id) on delete cascade,
  precio   numeric(5,2) not null check (precio > 0),
  activa   boolean not null default true,
  primary key (desde_id, hasta_id)
);
create unique index rutas_encomienda_par on public.rutas_encomienda (least(desde_id, hasta_id), greatest(desde_id, hasta_id));
create index idx_rutas_encomienda_hasta on public.rutas_encomienda (hasta_id);

alter table public.puntos_encomienda enable row level security;
alter table public.rutas_encomienda enable row level security;
revoke all on public.puntos_encomienda, public.rutas_encomienda from anon, authenticated;
grant select on public.puntos_encomienda, public.rutas_encomienda to anon, authenticated;
grant all on public.puntos_encomienda, public.rutas_encomienda to service_role;
create policy puntos_encomienda_select on public.puntos_encomienda for select to anon, authenticated using (true);
create policy rutas_encomienda_select on public.rutas_encomienda for select to anon, authenticated using (activa);

-- Sin filas si la ruta no está en la lista: la app no inventa un precio.
create function public.referencia_encomienda(
  p_origen_lat double precision, p_origen_lng double precision,
  p_destino_lat double precision, p_destino_lng double precision,
  p_momento timestamptz default now())
returns table (precio numeric, nocturna boolean)
language sql stable security invoker set search_path = '' as $$
  with puntas as (
    select extensions.st_setsrid(extensions.st_makepoint(p_origen_lng, p_origen_lat), 4326)::extensions.geography as o,
           extensions.st_setsrid(extensions.st_makepoint(p_destino_lng, p_destino_lat), 4326)::extensions.geography as d,
           (p_momento at time zone 'America/Guayaquil')::time as hora
  ), lugares as (
    select (select p.id from public.puntos_encomienda p where extensions.st_dwithin(p.centro, x.o, p.radio_m)
             order by extensions.st_distance(p.centro, x.o) limit 1) as o_id,
           (select p.id from public.puntos_encomienda p where extensions.st_dwithin(p.centro, x.d, p.radio_m)
             order by extensions.st_distance(p.centro, x.d) limit 1) as d_id,
           x.hora
      from puntas x
  ), ruta as (
    select r.precio, z.recargo_noche_encomienda as recargo,
           -- El horario puede cruzar la medianoche, igual que en cotizar_viaje.
           coalesce(z.recargo_noche_encomienda is not null and case when z.noche_desde <= z.noche_hasta
             then l.hora >= z.noche_desde and l.hora < z.noche_hasta
             else l.hora >= z.noche_desde or  l.hora < z.noche_hasta end, false) as noche
      from lugares l
      join public.rutas_encomienda r on r.activa
       and least(r.desde_id, r.hasta_id) = least(l.o_id, l.d_id)
       and greatest(r.desde_id, r.hasta_id) = greatest(l.o_id, l.d_id)
      join public.puntos_encomienda p on p.id = r.desde_id
      join public.zonas z on z.id = p.zona_id and z.activa
     where l.o_id is not null and l.d_id is not null
  )
  select ruta.precio + case when ruta.noche then ruta.recargo else 0 end, ruta.noche from ruta;
$$;
revoke all on function public.referencia_encomienda(double precision, double precision, double precision, double precision, timestamptz) from public;
grant execute on function public.referencia_encomienda(double precision, double precision, double precision, double precision, timestamptz) to anon, authenticated, service_role;

-- Lista de precios que confirmó David (27 dic 2026). Falta Playa Kids: no se conoce su ubicación.
update public.zonas set recargo_noche_encomienda = 0.50 where id = 'crucita';

insert into public.puntos_encomienda (id, zona_id, nombre, centro, radio_m)
select v.id, 'crucita', v.nombre, extensions.st_setsrid(extensions.st_makepoint(v.lng, v.lat), 4326)::extensions.geography, v.radio
from (values
  ('crucita',      'Crucita',      -0.86998, -80.53995, 1300),
  ('los_arenales', 'Los Arenales', -0.85761, -80.53305, 1200),
  ('los_ranchos',  'Los Ranchos',  -0.84971, -80.53152,  900),
  ('las_gilces',   'Las Gilces',   -0.82141, -80.52406, 2000),
  ('la_boca',      'La Boca',      -0.80148, -80.52098, 2000),
  ('la_sequita',   'La Sequita',   -0.86759, -80.50708,  900)
) as v(id, nombre, lat, lng, radio)
where exists (select 1 from public.zonas z where z.id = 'crucita');

insert into public.rutas_encomienda (desde_id, hasta_id, precio)
select v.desde, v.hasta, v.precio
from (values
  ('los_arenales', 'los_arenales', 1.50),
  ('los_arenales', 'los_ranchos',  1.50),
  ('los_arenales', 'crucita',      2.00),
  ('los_arenales', 'las_gilces',   2.50),
  ('los_arenales', 'la_sequita',   2.50),
  ('los_arenales', 'la_boca',      2.75),
  ('crucita',      'los_ranchos',  2.00),
  ('crucita',      'las_gilces',   2.75),
  ('crucita',      'la_boca',      3.00)
) as v(desde, hasta, precio)
where exists (select 1 from public.puntos_encomienda p where p.id = v.desde);
