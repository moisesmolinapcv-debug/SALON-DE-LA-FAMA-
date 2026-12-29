-- Reglas y premios (PLAN v1.8): nuevos topes, tiempo de desempate, umbrales para ganar,
-- un bono por día y referencia en los reportes.
-- Se pega completo en Supabase → SQL Editor → New query → Run. Se puede ejecutar una sola vez.

alter table resultados add column segundos integer check (segundos is null or (segundos > 0 and segundos <= 86400));
alter table reportes add column ref text check (ref is null or length(ref) <= 24);

-- ─── Umbrales para ganar (se pueden cambiar aquí sin publicar la app de nuevo) ─
create table umbrales (
  modo text primary key check (modo in ('millonario', 'almanaque', 'quien-es', 'rosco', 'mas-o-menos')),
  minimo integer not null check (minimo >= 1)
);
insert into umbrales (modo, minimo) values ('millonario', 10), ('almanaque', 9), ('quien-es', 1), ('rosco', 15), ('mas-o-menos', 4);
alter table umbrales enable row level security;
create policy "umbrales: son públicos" on umbrales for select to anon, authenticated using (true);

-- ─── Premios: un bono por cuenta y día, del primer modo ganado ───────────────
create table premios (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  dia date not null,
  modo text not null,
  creado_en timestamptz not null default now(),
  unique (user_id, dia)
);
alter table premios enable row level security;
create policy "premios: los ve su dueño" on premios for select using (auth.uid() = user_id);
-- Sin política de escritura: solo reclamar_premio().

-- ─── Enviar un resultado: ahora con tiempo y los topes nuevos ────────────────
drop function enviar_resultado(text, date, integer);
create or replace function enviar_resultado(p_modo text, p_dia date, p_carreras integer, p_segundos integer default null)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  hoy date := (now() at time zone 'America/Caracas')::date;
  tope integer;
  filas integer;
begin
  if auth.uid() is null then raise exception 'Hay que entrar con la cuenta'; end if;
  if not exists (select 1 from perfiles where id = auth.uid() and alias is not null) then
    raise exception 'Elige un alias primero';
  end if;
  if p_dia <> hoy then raise exception 'Solo cuenta el reto de hoy'; end if;
  tope := case p_modo
    when 'millonario' then 15
    when 'almanaque' then 15
    when 'quien-es' then 6
    when 'rosco' then 30
    when 'mas-o-menos' then 5
    else null end;
  if tope is null then raise exception 'Modo no válido'; end if;
  if p_carreras < 0 or p_carreras > tope then raise exception 'Carreras fuera de rango'; end if;
  insert into resultados (user_id, modo, dia, carreras, segundos)
  values (auth.uid(), p_modo, p_dia, p_carreras, case when p_segundos between 1 and 86400 then p_segundos end)
  on conflict do nothing;
  get diagnostics filas = row_count;
  return filas > 0;
end;
$$;
revoke all on function enviar_resultado(text, date, integer, integer) from public, anon;
grant execute on function enviar_resultado(text, date, integer, integer) to authenticated;

-- ─── Reclamar el bono del día ────────────────────────────────────────────────
create or replace function reclamar_premio(p_modo text, p_dia date)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  hoy date := (now() at time zone 'America/Caracas')::date;
  primero text;
  existente premios%rowtype;
  nuevo uuid;
begin
  if auth.uid() is null then raise exception 'Hay que entrar con la cuenta'; end if;
  if not exists (select 1 from auth.users where id = auth.uid() and email_confirmed_at is not null) then
    raise exception 'Confirma tu correo primero';
  end if;
  if not exists (select 1 from perfiles where id = auth.uid() and alias is not null) then
    raise exception 'Elige un alias primero';
  end if;
  if p_dia <> hoy then raise exception 'El bono solo se reclama el mismo día'; end if;

  select * into existente from premios where user_id = auth.uid() and dia = p_dia;
  if found then
    if existente.modo = p_modo then
      return jsonb_build_object('estado', 'otorgado', 'modo', existente.modo, 'premio', existente.id);
    end if;
    return jsonb_build_object('estado', 'ya_tenia_otro', 'modo', existente.modo, 'premio', existente.id);
  end if;

  if not exists (select 1 from resultados where user_id = auth.uid() and dia = p_dia and modo = p_modo) then
    return jsonb_build_object('estado', 'sin_resultado');
  end if;
  if not exists (select 1 from resultados r join umbrales u on u.modo = r.modo
                 where r.user_id = auth.uid() and r.dia = p_dia and r.modo = p_modo and r.carreras >= u.minimo) then
    return jsonb_build_object('estado', 'no_gano');
  end if;
  -- El bono es del primer modo ganado del día
  select r.modo into primero
  from resultados r join umbrales u on u.modo = r.modo
  where r.user_id = auth.uid() and r.dia = p_dia and r.carreras >= u.minimo
  order by r.creado_en asc limit 1;
  if primero is null then return jsonb_build_object('estado', 'no_gano'); end if;

  insert into premios (user_id, dia, modo) values (auth.uid(), p_dia, primero)
  on conflict (user_id, dia) do nothing returning id into nuevo;
  if nuevo is null then
    select * into existente from premios where user_id = auth.uid() and dia = p_dia;
    nuevo := existente.id; primero := existente.modo;
  end if;
  return jsonb_build_object('estado', case when primero = p_modo then 'otorgado' else 'ya_tenia_otro' end, 'modo', primero, 'premio', nuevo);
end;
$$;
revoke all on function reclamar_premio(text, date) from public, anon;
grant execute on function reclamar_premio(text, date) to authenticated;

-- ─── Rankings: desempate por menor tiempo total y luego por quién terminó primero ─
create or replace function ranking_diario(p_modo text, p_dia date)
returns table (posicion bigint, alias text, equipo text, carreras integer)
language sql
security definer
set search_path = public
stable
as $$
  select row_number() over (order by r.carreras desc, coalesce(r.segundos, 86401) asc, r.creado_en asc), p.alias, p.equipo, r.carreras
  from resultados r join perfiles p on p.id = r.user_id
  where r.modo = p_modo and r.dia = p_dia and p.alias is not null
  order by 1
  limit 100;
$$;

create or replace function ranking_semanal(p_dia date)
returns table (posicion bigint, alias text, equipo text, carreras bigint, retos bigint)
language sql
security definer
set search_path = public
stable
as $$
  select row_number() over (order by sum(r.carreras) desc, sum(coalesce(r.segundos, 86401)) asc, max(r.creado_en) asc), p.alias, p.equipo, sum(r.carreras), count(*)
  from resultados r join perfiles p on p.id = r.user_id
  where r.dia >= date_trunc('week', p_dia::timestamp)::date and r.dia < date_trunc('week', p_dia::timestamp)::date + 7 and p.alias is not null
  group by p.id, p.alias, p.equipo
  order by 1
  limit 100;
$$;
