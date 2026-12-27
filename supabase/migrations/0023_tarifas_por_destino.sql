-- Paso 024 · Tarifas por destino, mínimo por viaje y tarifa nocturna (D-23, modifica D-08).
-- Los precios se cambian editando filas (panel de Supabase o service role): no hace falta publicar la app.

-- Tarifa nocturna de la zona. Con noche_desde null no se aplica.
alter table public.zonas
  add column precio_noche numeric(5,2) check (precio_noche > 0),
  add column noche_desde  time,
  add column noche_hasta  time,
  add constraint zonas_noche_completa
    check (num_nonnulls(precio_noche, noche_desde, noche_hasta) in (0, 3));

-- Destinos que cuestan más que el precio normal de la zona. Un punto pertenece a la tarifa
-- por su sector o por cercanía a un centro (el mirador y La Sequita no son sectores).
create table public.tarifas_destino (
  id                 text primary key check (id ~ '^[a-z][a-z0-9_]{1,39}$'),
  zona_id            text not null references public.zonas(id) on delete cascade,
  nombre             text not null check (char_length(btrim(nombre)) between 2 and 80),
  sector_id          text references public.sectores(id) on delete cascade,
  centro             extensions.geography(point, 4326),
  radio_m            integer check (radio_m between 50 and 5000),
  precio_por_persona numeric(5,2) not null check (precio_por_persona > 0),
  minimo_viaje       numeric(5,2) check (minimo_viaje > 0),
  activa             boolean not null default true,
  constraint tarifas_destino_sector_o_radio check (
    (sector_id is not null and centro is null and radio_m is null)
    or (sector_id is null and centro is not null and radio_m is not null))
);
create index idx_tarifas_destino_zona on public.tarifas_destino (zona_id);
create index idx_tarifas_destino_sector on public.tarifas_destino (sector_id);

alter table public.tarifas_destino enable row level security;
revoke all on public.tarifas_destino from anon, authenticated;
grant select on public.tarifas_destino to anon, authenticated;
grant all on public.tarifas_destino to service_role;
-- El precio es público: un visitante sin cuenta también ve el total.
create policy tarifas_destino_select on public.tarifas_destino for select to anon, authenticated
  using (activa);

-- Única fórmula del precio: la usan la app (para mostrar) y el trigger (para cobrar).
--   por persona = el mayor entre normal, destino especial y nocturna
--   total       = el mayor entre por persona × pasajeros y el mínimo del destino
-- Un destino especial cuenta si solo UNA punta del viaje está ahí: ir y volver cuestan igual,
-- y moverse dentro del mismo lugar paga el precio normal.
create function public.cotizar_viaje(
  p_origen_lat double precision, p_origen_lng double precision,
  p_destino_lat double precision, p_destino_lng double precision,
  p_sector_origen text default null, p_sector_destino text default null,
  p_pasajeros integer default 1, p_momento timestamptz default now())
returns table (total numeric, por_persona numeric, minimo numeric, nocturna boolean, destino_especial text)
language plpgsql stable security invoker set search_path = '' as $$
declare
  v_origen  extensions.geography := extensions.st_setsrid(extensions.st_makepoint(p_origen_lng, p_origen_lat), 4326)::extensions.geography;
  v_destino extensions.geography := extensions.st_setsrid(extensions.st_makepoint(p_destino_lng, p_destino_lat), 4326)::extensions.geography;
  v_sector_o text := p_sector_origen;
  v_sector_d text := p_sector_destino;
  v_zona public.zonas;
  v_hora time := (p_momento at time zone 'America/Guayaquil')::time;
  v_noche boolean;
  v_especial numeric;
begin
  if p_pasajeros is null or p_pasajeros not between 1 and 20 then
    raise exception 'pasajeros_no_validos' using errcode = 'check_violation';
  end if;
  if v_sector_o is null then
    select s.id into v_sector_o from public.sectores s where s.centro is not null
     order by extensions.st_distance(s.centro, v_origen) limit 1;
  end if;
  if v_sector_d is null then
    select s.id into v_sector_d from public.sectores s where s.centro is not null
     order by extensions.st_distance(s.centro, v_destino) limit 1;
  end if;

  select z.* into v_zona from public.zonas z
   where z.activa and (v_sector_o is null
     or z.id = (select s.zona_id from public.sectores s where s.id = v_sector_o))
   order by z.creado_en limit 1;
  if v_zona.id is null then
    raise exception 'No hay una zona activa con precio configurado' using errcode = 'check_violation';
  end if;

  -- El horario puede cruzar la medianoche (22:00 a 05:00).
  v_noche := coalesce(case when v_zona.noche_desde <= v_zona.noche_hasta
    then v_hora >= v_zona.noche_desde and v_hora < v_zona.noche_hasta
    else v_hora >= v_zona.noche_desde or  v_hora < v_zona.noche_hasta end, false);

  with aplicables as (
    select t.nombre, t.precio_por_persona, t.minimo_viaje
      from public.tarifas_destino t
     where t.activa and t.zona_id = v_zona.id
       and (case when t.sector_id is not null then t.sector_id = v_sector_o
                 else extensions.st_dwithin(t.centro, v_origen, t.radio_m) end)
        is distinct from
           (case when t.sector_id is not null then t.sector_id = v_sector_d
                 else extensions.st_dwithin(t.centro, v_destino, t.radio_m) end)
  )
  select max(a.precio_por_persona), max(a.minimo_viaje),
         (array_agg(a.nombre order by coalesce(a.minimo_viaje, 0) desc, a.precio_por_persona desc, a.nombre))[1]
    into v_especial, minimo, destino_especial
    from aplicables a;

  por_persona := greatest(v_zona.precio_por_persona, v_especial, case when v_noche then v_zona.precio_noche end);
  nocturna := v_noche and por_persona > greatest(v_zona.precio_por_persona, v_especial);
  total := greatest(por_persona * p_pasajeros, minimo);
  return next;
end;
$$;
revoke all on function public.cotizar_viaje(double precision, double precision, double precision, double precision, text, text, integer, timestamptz) from public;
grant execute on function public.cotizar_viaje(double precision, double precision, double precision, double precision, text, text, integer, timestamptz) to anon, authenticated, service_role;

-- El cobro lo sigue fijando la BD al crear el viaje. viajes_completar corre antes (orden
-- alfabético) y ya dejó el punto y el sector del lugar elegido: el cliente no puede moverlos.
create or replace function private.fijar_tarifa_viaje()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.tipo_servicio = 'encomienda' then
    if new.pasajeros <> 1 then raise exception 'Una encomienda es un solo servicio' using errcode = 'check_violation'; end if;
    new.tarifa := null;
    return new;
  end if;
  select c.total into new.tarifa from public.cotizar_viaje(
    extensions.st_y(new.origen::extensions.geometry),  extensions.st_x(new.origen::extensions.geometry),
    extensions.st_y(new.destino::extensions.geometry), extensions.st_x(new.destino::extensions.geometry),
    new.sector_origen_id, new.sector_destino_id, new.pasajeros, now()) c;
  return new;
end;
$$;

-- Precios que pasó un conductor de Crucita (26 dic 2026). Donde dio un rango va el valor bajo.
update public.zonas set precio_noche = 1.00, noche_desde = '22:00', noche_hasta = '05:00' where id = 'crucita';

insert into public.tarifas_destino (id, zona_id, nombre, sector_id, centro, radio_m, precio_por_persona, minimo_viaje)
select v.id, 'crucita', v.nombre, v.sector_id, v.centro, v.radio_m, v.precio, v.minimo
from (values
  ('la_boca',    'La Boca',    'la_boca',    null::extensions.geography, null::integer, 1.50, 3.00),
  ('las_gilces', 'Las Gilces', 'las_gilces', null, null, 1.00, null),
  ('mirador',    'Mirador',    null, (select s.centro from public.sectores s where s.id = 'la_loma'), 400, 1.00, null),
  ('la_sequita', 'La Sequita', null, extensions.st_geogfromtext('SRID=4326;POINT(-80.5070804 -0.8675863)'), 900, 1.00, null)
) as v(id, nombre, sector_id, centro, radio_m, precio, minimo)
where exists (select 1 from public.zonas z where z.id = 'crucita');
