-- 022 · Seguimiento de cupo y avisos al conductor (spec 022, aprobada el 28 nov 2026).
-- Solo agrega: parámetros de avisos, la preferencia de avisos de demanda, el registro de avisos
-- enviados (para respetar los topes) y tres funciones. No cambia el cobro del 020. El backend de
-- antes sigue funcionando igual con esta migración aplicada.

-- 1. PARÁMETROS (los cambia el administrador, como los del 020) ----------------------
alter table public.parametros_cobro
  add column umbral_aviso       numeric(5,2) not null default 1.00 check (umbral_aviso >= 0),
  add column avisos_desde       smallint not null default 6  check (avisos_desde between 0 and 23),
  add column avisos_hasta       smallint not null default 21 check (avisos_hasta between 1 and 24),
  add column recordatorio_hora  smallint not null default 7  check (recordatorio_hora between 0 and 23),
  add column demanda_cada_min   smallint not null default 45 check (demanda_cada_min between 5 and 1440),
  add column demanda_max_dia    smallint not null default 4  check (demanda_max_dia between 0 and 24),
  add constraint horario_avisos check (avisos_desde < avisos_hasta);
grant update (umbral_aviso, avisos_desde, avisos_hasta, recordatorio_hora, demanda_cada_min, demanda_max_dia)
  on public.parametros_cobro to authenticated;

-- 2. PREFERENCIA DEL CONDUCTOR (criterio 8) ----------------------------------------
-- La política perfiles_update_propio (0005) ya limita la fila; el permiso por columna limita qué cambia.
alter table public.perfiles add column avisos_demanda boolean not null default true;
grant select (avisos_demanda), update (avisos_demanda) on public.perfiles to authenticated;

-- 3. REGISTRO DE AVISOS (criterio 9) -----------------------------------------------
-- Sin datos del pasajero: solo quién, qué tipo y cuándo. Lo escriben solo las funciones de abajo.
create table public.avisos_conductor (
  id            uuid primary key default gen_random_uuid(),
  conductor_id  uuid not null references public.perfiles(id) on delete cascade,
  tipo          text not null check (tipo in ('casi_sin_cupo', 'sin_cupo', 'demanda')),
  enviado_en    timestamptz not null default now()
);
create index idx_avisos_conductor on public.avisos_conductor (conductor_id, tipo, enviado_en desc);

alter table public.avisos_conductor enable row level security;
create policy avisos_conductor_select_propio_o_admin on public.avisos_conductor for select to authenticated
  using (conductor_id = (select auth.uid()) or private.rol_actual() = 'admin');
revoke all on public.avisos_conductor from anon, authenticated, service_role;
grant select on public.avisos_conductor to authenticated, service_role;

-- 4. AUXILIARES -----------------------------------------------------------------------
create or replace function private.hora_ecuador()
returns integer language sql stable set search_path = '' as $$
  select extract(hour from now() at time zone 'America/Guayaquil')::integer;
$$;

create or replace function private.hoy_ecuador()
returns date language sql stable set search_path = '' as $$
  select (now() at time zone 'America/Guayaquil')::date;
$$;

create or replace function private.en_horario_avisos()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select private.hora_ecuador() >= avisos_desde and private.hora_ecuador() < avisos_hasta
                     from public.parametros_cobro), false);
$$;

-- Con el cobro apagado todos tienen cupo (spec 022, «Estados de cupo»).
create or replace function private.estado_cupo(p_saldo numeric)
returns text language sql stable security definer set search_path = '' as $$
  select case
           when not p.cobro_activo then 'con_cupo'
           when p_saldo < greatest(p.comision_viaje, p.comision_encomienda) then 'sin_cupo'
           when p_saldo < p.umbral_aviso then 'casi_sin_cupo'
           else 'con_cupo'
         end
    from public.parametros_cobro p;
$$;

-- Última vez que el saldo subió por dinero nuevo (bono, recarga o ajuste a favor). Una devolución
-- de 0,10 no cuenta: si no, cada cancelación volvería a habilitar el aviso.
create or replace function private.ultima_subida(p_conductor uuid)
returns timestamptz language sql stable security definer set search_path = '' as $$
  select coalesce(max(creado_en), '-infinity'::timestamptz)
    from public.movimientos_credito
   where conductor_id = p_conductor
     and (tipo in ('bono', 'recarga') or (tipo = 'ajuste' and monto > 0));
$$;

-- 5. AVISOS DE SALDO (criterios 4, 5, 7 y 10) -----------------------------------------
-- Decide y registra en una sola operación a quién avisar; el backend envía. Sin p_conductor revisa
-- a todos (tarea cada hora); con p_conductor, solo a ese (justo después de aceptar un servicio).
-- «Casi sin cupo»: uno por cada vez que el saldo baja del umbral tras una recarga.
-- «Sin cupo»: el primero en cuanto ocurre (dentro del horario) y luego uno por día desde
-- recordatorio_hora, máximo 3 desde la última recarga.
create or replace function private.tomar_avisos_saldo(p_conductor uuid default null)
returns table (conductor_id uuid, tipo text, saldo numeric, pedidos_perdidos integer)
language plpgsql volatile security definer set search_path = '' as $$
#variable_conflict use_column
declare
  v_hora integer := private.hora_ecuador();
  v_recordatorio smallint;
begin
  if not private.cobro_activo() or not private.en_horario_avisos() then
    return;
  end if;
  select p.recordatorio_hora into v_recordatorio from public.parametros_cobro p;
  -- La tarea de cada hora y una aceptación pueden coincidir: una a la vez, para no avisar dos veces.
  perform pg_advisory_xact_lock(hashtext('crucidrive.avisos_saldo'));

  return query
  with candidatos as (
    select s.conductor_id as cid, s.saldo as sal, private.estado_cupo(s.saldo) as cupo,
           private.ultima_subida(s.conductor_id) as desde
      from public.saldos_credito s
      join public.perfiles p on p.id = s.conductor_id and p.rol = 'conductor' and p.activo
      join public.conductores_verificacion cv on cv.conductor_id = s.conductor_id and cv.estado = 'aprobado'
     where p_conductor is null or s.conductor_id = p_conductor
  ), conteos as (
    select c.*,
           (select count(*) from public.avisos_conductor a
             where a.conductor_id = c.cid and a.tipo = c.cupo and a.enviado_en > c.desde) as previos,
           exists (select 1 from public.avisos_conductor a
                    where a.conductor_id = c.cid and a.tipo = 'sin_cupo'
                      and (a.enviado_en at time zone 'America/Guayaquil')::date = private.hoy_ecuador()) as sin_cupo_hoy
      from candidatos c
     where c.cupo in ('casi_sin_cupo', 'sin_cupo')
  ), elegidos as (
    select k.cid, k.cupo, k.sal from conteos k
     where (k.cupo = 'casi_sin_cupo' and k.previos = 0)
        or (k.cupo = 'sin_cupo' and k.previos = 0)
        or (k.cupo = 'sin_cupo' and k.previos < 3 and not k.sin_cupo_hoy and v_hora >= v_recordatorio)
  ), registrados as (
    insert into public.avisos_conductor (conductor_id, tipo)
    select e.cid, e.cupo from elegidos e
    returning avisos_conductor.conductor_id as cid, avisos_conductor.tipo as cupo
  )
  select r.cid, r.cupo, e.sal,
         (select count(*)::integer from public.viajes v
           where v.estado = 'sin_conductor'
             and (v.creado_en at time zone 'America/Guayaquil')::date = private.hoy_ecuador())
    from registrados r
    join elegidos e on e.cid = r.cid;
end;
$$;

-- 6. AVISO DE DEMANDA (criterios 6, 7 y 8) --------------------------------------------
-- Un pedido se cerró sin conductor porque no había ninguno disponible. Avisa a los aprobados
-- desconectados (tricimoto inactiva), con cupo y con la preferencia encendida, dentro del horario,
-- respetando el intervalo y el tope diario. No usa la ubicación del conductor.
create or replace function private.tomar_avisos_demanda()
returns table (conductor_id uuid)
language plpgsql volatile security definer set search_path = '' as $$
#variable_conflict use_column
declare
  v_p public.parametros_cobro%rowtype;
begin
  if not private.en_horario_avisos() then
    return;
  end if;
  select * into v_p from public.parametros_cobro;
  perform pg_advisory_xact_lock(hashtext('crucidrive.avisos_demanda'));

  return query
  with elegidos as (
    select p.id as cid
      from public.perfiles p
      join public.conductores_verificacion cv on cv.conductor_id = p.id and cv.estado = 'aprobado'
      join public.tricimotos t on t.conductor_id = p.id and t.estado = 'inactivo'
     where p.rol = 'conductor' and p.activo and p.avisos_demanda
       and (not v_p.cobro_activo
            or private.saldo_de(p.id) >= greatest(v_p.comision_viaje, v_p.comision_encomienda))
       and not exists (select 1 from public.avisos_conductor a
                        where a.conductor_id = p.id and a.tipo = 'demanda'
                          and a.enviado_en > now() - make_interval(mins => v_p.demanda_cada_min))
       and (select count(*) from public.avisos_conductor a
             where a.conductor_id = p.id and a.tipo = 'demanda'
               and (a.enviado_en at time zone 'America/Guayaquil')::date = private.hoy_ecuador())
           < v_p.demanda_max_dia
  )
  insert into public.avisos_conductor (conductor_id, tipo)
  select e.cid, 'demanda' from elegidos e
  returning avisos_conductor.conductor_id;
end;
$$;

-- 7. CUPO DE LOS CONDUCTORES PARA EL PANEL (criterio 1) ---------------------------------
create or replace function private.cupo_conductores()
returns table (conductor_id uuid, nombre text, estado_verificacion text, saldo numeric, cupo text,
               viajes_alcanza integer, ultima_recarga timestamptz, servicios_7d integer, avisos_demanda boolean)
language plpgsql stable security definer set search_path = '' as $$
declare
  v_comision numeric;
begin
  if private.rol_actual() is distinct from 'admin' then
    raise exception 'solo_admin' using errcode = 'insufficient_privilege';
  end if;
  select comision_viaje into v_comision from public.parametros_cobro;
  return query
    select p.id, p.nombre, coalesce(cv.estado, 'sin_solicitud'),
           coalesce(s.saldo, 0),
           private.estado_cupo(coalesce(s.saldo, 0)),
           case when v_comision > 0 then floor(coalesce(s.saldo, 0) / v_comision)::integer end,
           (select max(m.creado_en) from public.movimientos_credito m
             where m.conductor_id = p.id and m.tipo = 'recarga'),
           (select count(*)::integer from public.viajes v
             where v.conductor_id = p.id and v.aceptado_en >= now() - interval '7 days'
               and v.estado in ('aceptado', 'en_curso', 'finalizado')),
           p.avisos_demanda
      from public.perfiles p
      left join public.conductores_verificacion cv on cv.conductor_id = p.id
      left join public.saldos_credito s on s.conductor_id = p.id
     where p.rol = 'conductor'
     order by coalesce(s.saldo, 0) asc, p.nombre;
end;
$$;

-- 8. ENVOLTURAS EN public Y PERMISOS ------------------------------------------------------
-- Las de avisos son tareas del sistema: solo la clave de servicio del backend (como el despacho).
create or replace function public.tomar_avisos_saldo(p_conductor uuid default null)
returns table (conductor_id uuid, tipo text, saldo numeric, pedidos_perdidos integer)
language sql volatile security invoker set search_path = '' as $$
  select * from private.tomar_avisos_saldo(p_conductor)
$$;

create or replace function public.tomar_avisos_demanda()
returns table (conductor_id uuid)
language sql volatile security invoker set search_path = '' as $$
  select * from private.tomar_avisos_demanda()
$$;

create or replace function public.cupo_conductores()
returns table (conductor_id uuid, nombre text, estado_verificacion text, saldo numeric, cupo text,
               viajes_alcanza integer, ultima_recarga timestamptz, servicios_7d integer, avisos_demanda boolean)
language sql stable security invoker set search_path = '' as $$
  select * from private.cupo_conductores()
$$;

revoke all on function private.hora_ecuador() from public, anon;
revoke all on function private.hoy_ecuador() from public, anon;
revoke all on function private.en_horario_avisos() from public, anon;
revoke all on function private.estado_cupo(numeric) from public, anon;
revoke all on function private.ultima_subida(uuid) from public, anon, authenticated;
revoke all on function private.cupo_conductores() from public, anon;
revoke all on function private.tomar_avisos_saldo(uuid) from public, anon, authenticated;
revoke all on function private.tomar_avisos_demanda() from public, anon, authenticated;
grant execute on function private.hora_ecuador(), private.hoy_ecuador(), private.en_horario_avisos(),
  private.estado_cupo(numeric), private.cupo_conductores() to authenticated, service_role;
grant execute on function private.ultima_subida(uuid), private.tomar_avisos_saldo(uuid),
  private.tomar_avisos_demanda() to service_role;

revoke all on function public.tomar_avisos_saldo(uuid) from public, anon, authenticated;
revoke all on function public.tomar_avisos_demanda() from public, anon, authenticated;
revoke all on function public.cupo_conductores() from public, anon;
grant execute on function public.tomar_avisos_saldo(uuid), public.tomar_avisos_demanda() to service_role;
grant execute on function public.cupo_conductores() to authenticated;
