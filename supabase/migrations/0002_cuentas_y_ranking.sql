-- F4b · Cuentas, progreso, resultados, ranking y reportes (PLAN v1.7).
-- Se pega completo en Supabase → SQL Editor → New query → Run. Se puede ejecutar una sola vez.

-- ─── Perfiles: alias público y equipo (fanaticada) ───────────────────────────
create table perfiles (
  id uuid primary key references auth.users (id) on delete cascade,
  alias text check (alias ~ '^[A-Za-z0-9ÁÉÍÓÚÜÑáéíóúüñ_. -]{3,16}$'),
  equipo text check (equipo in ('aguilas', 'bravos', 'caribes', 'cardenales', 'leones', 'magallanes', 'tigres', 'tiburones')),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);
create unique index perfiles_alias_unico on perfiles (lower(alias));
alter table perfiles enable row level security;
create policy "perfiles: cada quien ve el suyo" on perfiles for select using (auth.uid() = id);
create policy "perfiles: cada quien crea el suyo" on perfiles for insert with check (auth.uid() = id);
create policy "perfiles: cada quien edita el suyo" on perfiles for update using (auth.uid() = id) with check (auth.uid() = id);

-- ─── Progreso: racha, protectores y placas, tal como los guarda la app ───────
create table progreso (
  user_id uuid primary key references auth.users (id) on delete cascade,
  datos jsonb not null default '{}'::jsonb,
  actualizado_en timestamptz not null default now()
);
alter table progreso enable row level security;
create policy "progreso: lo ve su dueño" on progreso for select using (auth.uid() = user_id);
create policy "progreso: lo crea su dueño" on progreso for insert with check (auth.uid() = user_id);
create policy "progreso: lo edita su dueño" on progreso for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ─── Resultados de los retos del día (solo entran por la función de abajo) ───
create table resultados (
  user_id uuid not null references auth.users (id) on delete cascade,
  modo text not null check (modo in ('millonario', 'almanaque', 'quien-es', 'rosco', 'mas-o-menos')),
  dia date not null,
  carreras integer not null check (carreras >= 0),
  creado_en timestamptz not null default now(),
  primary key (user_id, modo, dia)
);
alter table resultados enable row level security;
create policy "resultados: los ve su dueño" on resultados for select using (auth.uid() = user_id);
-- Sin política de insert/update/delete: nadie escribe directo, solo enviar_resultado().

-- ─── Reportes de error (cualquiera puede enviar, nadie puede leer desde la app) ─
create table reportes (
  id bigint generated always as identity primary key,
  user_id uuid default auth.uid(),
  modo text not null check (length(modo) <= 30),
  item text check (length(item) <= 40),
  motivo text not null check (motivo in ('dato-incorrecto', 'respuesta-dudosa', 'texto-confuso', 'otro')),
  nota text check (length(nota) <= 280),
  estado text not null default 'nuevo' check (estado in ('nuevo', 'revisado', 'descartado')),
  creado_en timestamptz not null default now()
);
alter table reportes enable row level security;
create policy "reportes: se pueden enviar" on reportes for insert to anon, authenticated with check (user_id is null or user_id = auth.uid());

-- ─── Enviar un resultado: valida usuario, alias, día y tope de carreras ──────
create or replace function enviar_resultado(p_modo text, p_dia date, p_carreras integer)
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
    when 'millonario' then 3000
    when 'almanaque' then 150
    when 'quien-es' then 6
    when 'rosco' then 130
    when 'mas-o-menos' then 12
    else null end;
  if tope is null then raise exception 'Modo no válido'; end if;
  if p_carreras < 0 or p_carreras > tope then raise exception 'Carreras fuera de rango'; end if;
  insert into resultados (user_id, modo, dia, carreras) values (auth.uid(), p_modo, p_dia, p_carreras)
  on conflict do nothing;
  get diagnostics filas = row_count;
  return filas > 0;
end;
$$;
revoke all on function enviar_resultado(text, date, integer) from public, anon;
grant execute on function enviar_resultado(text, date, integer) to authenticated;

-- ─── Rankings públicos (solo alias, equipo y carreras; nunca ids ni correos) ──
create or replace function ranking_diario(p_modo text, p_dia date)
returns table (posicion bigint, alias text, equipo text, carreras integer)
language sql
security definer
set search_path = public
stable
as $$
  select row_number() over (order by r.carreras desc, r.creado_en asc), p.alias, p.equipo, r.carreras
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
  select row_number() over (order by sum(r.carreras) desc, min(r.creado_en) asc), p.alias, p.equipo, sum(r.carreras), count(*)
  from resultados r join perfiles p on p.id = r.user_id
  where r.dia >= date_trunc('week', p_dia::timestamp)::date and r.dia < date_trunc('week', p_dia::timestamp)::date + 7 and p.alias is not null
  group by p.id, p.alias, p.equipo
  order by 1
  limit 100;
$$;

create or replace function ranking_fanaticadas(p_dia date)
returns table (posicion bigint, equipo text, jugadores bigint, promedio numeric)
language sql
security definer
set search_path = public
stable
as $$
  with por_jugador as (
    select p.id, p.equipo, sum(r.carreras) as total
    from resultados r join perfiles p on p.id = r.user_id
    where r.dia >= date_trunc('week', p_dia::timestamp)::date and r.dia < date_trunc('week', p_dia::timestamp)::date + 7
      and p.alias is not null and p.equipo is not null
    group by p.id, p.equipo
  )
  select row_number() over (order by avg(total) desc), equipo, count(*), round(avg(total), 1)
  from por_jugador
  group by equipo
  having count(*) >= 5
  order by 1;
$$;

grant execute on function ranking_diario(text, date), ranking_semanal(date), ranking_fanaticadas(date) to anon, authenticated;
