-- Ligas semanales privadas (PLAN v1.9): ranking semanal entre amigos con código de invitación.
-- Hasta 10 jugadores por liga y 3 ligas por jugador. Se pega completo en Supabase → SQL Editor → Run, una sola vez.

create table ligas (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (char_length(nombre) between 3 and 24),
  codigo text not null unique check (codigo ~ '^[A-Z0-9]{6}$'),
  dueno uuid not null references auth.users (id) on delete cascade,
  creada_en timestamptz not null default now()
);
create table liga_miembros (
  liga_id uuid not null references ligas (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  unido_en timestamptz not null default now(),
  primary key (liga_id, user_id)
);
create index liga_miembros_por_usuario on liga_miembros (user_id);
alter table ligas enable row level security;
alter table liga_miembros enable row level security;
-- Sin políticas: nadie lee ni escribe directo; todo pasa por las funciones de abajo.

-- ─── Utilidades internas ─────────────────────────────────────────────────────
create or replace function _exigir_alias() returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Hay que entrar con la cuenta'; end if;
  if not exists (select 1 from perfiles where id = auth.uid() and alias is not null) then
    raise exception 'Elige un alias primero';
  end if;
end;
$$;
revoke all on function _exigir_alias() from public, anon, authenticated;

-- ─── Crear una liga ──────────────────────────────────────────────────────────
create or replace function crear_liga(p_nombre text)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_nombre text := regexp_replace(btrim(p_nombre), '\s+', ' ', 'g');
  letras constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  nuevo_codigo text;
  nueva uuid;
  intentos integer := 0;
begin
  perform _exigir_alias();
  if char_length(v_nombre) not between 3 and 24 then raise exception 'El nombre debe tener de 3 a 24 caracteres'; end if;
  if (select count(*) from liga_miembros where user_id = auth.uid()) >= 3 then
    return jsonb_build_object('estado', 'limite');
  end if;
  loop
    nuevo_codigo := (select string_agg(substr(letras, 1 + floor(random() * 32)::int, 1), '') from generate_series(1, 6));
    begin
      insert into ligas (nombre, codigo, dueno) values (v_nombre, nuevo_codigo, auth.uid()) returning id into nueva;
      exit;
    exception when unique_violation then
      intentos := intentos + 1;
      if intentos > 8 then raise exception 'No se pudo crear la liga, intenta de nuevo'; end if;
    end;
  end loop;
  insert into liga_miembros (liga_id, user_id) values (nueva, auth.uid());
  return jsonb_build_object('estado', 'creada', 'id', nueva, 'codigo', nuevo_codigo);
end;
$$;

-- ─── Unirse con un código ────────────────────────────────────────────────────
create or replace function unirse_liga(p_codigo text)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  l ligas%rowtype;
begin
  perform _exigir_alias();
  select * into l from ligas where codigo = upper(btrim(p_codigo)) for update;
  if not found then return jsonb_build_object('estado', 'no_existe'); end if;
  if exists (select 1 from liga_miembros where liga_id = l.id and user_id = auth.uid()) then
    return jsonb_build_object('estado', 'ya_estaba', 'id', l.id, 'nombre', l.nombre);
  end if;
  if (select count(*) from liga_miembros where user_id = auth.uid()) >= 3 then
    return jsonb_build_object('estado', 'limite');
  end if;
  if (select count(*) from liga_miembros where liga_id = l.id) >= 10 then
    return jsonb_build_object('estado', 'llena');
  end if;
  insert into liga_miembros (liga_id, user_id) values (l.id, auth.uid());
  return jsonb_build_object('estado', 'unido', 'id', l.id, 'nombre', l.nombre);
end;
$$;

-- ─── Mis ligas ───────────────────────────────────────────────────────────────
create or replace function mis_ligas()
returns table (id uuid, nombre text, codigo text, miembros bigint, soy_dueno boolean)
language sql security definer set search_path = public stable as $$
  select l.id, l.nombre, l.codigo, (select count(*) from liga_miembros x where x.liga_id = l.id), l.dueno = auth.uid()
  from ligas l join liga_miembros m on m.liga_id = l.id and m.user_id = auth.uid()
  order by m.unido_en;
$$;

-- ─── Ranking semanal de una liga (solo para sus miembros) ────────────────────
create or replace function ranking_liga(p_liga uuid, p_dia date)
returns table (posicion bigint, alias text, equipo text, carreras bigint, retos bigint)
language plpgsql security definer set search_path = public stable as $$
begin
  if auth.uid() is null or not exists (select 1 from liga_miembros where liga_id = p_liga and user_id = auth.uid()) then
    raise exception 'No eres parte de esta liga';
  end if;
  return query
  select row_number() over (order by coalesce(sum(r.carreras), 0) desc, coalesce(sum(coalesce(r.segundos, 86401)), 0) asc, coalesce(max(r.creado_en), 'infinity'::timestamptz) asc, p.alias),
         p.alias, p.equipo, coalesce(sum(r.carreras), 0)::bigint, count(r.modo)
  from liga_miembros m
  join perfiles p on p.id = m.user_id and p.alias is not null
  left join resultados r on r.user_id = m.user_id
    and r.dia >= date_trunc('week', p_dia::timestamp)::date and r.dia < date_trunc('week', p_dia::timestamp)::date + 7
  where m.liga_id = p_liga
  group by p.id, p.alias, p.equipo
  order by 1;
end;
$$;

-- ─── Salir, renombrar y expulsar ─────────────────────────────────────────────
create or replace function salir_liga(p_liga uuid)
returns boolean
language plpgsql security definer set search_path = public as $$
declare
  heredero uuid;
begin
  if auth.uid() is null then raise exception 'Hay que entrar con la cuenta'; end if;
  delete from liga_miembros where liga_id = p_liga and user_id = auth.uid();
  if not found then return false; end if;
  select user_id into heredero from liga_miembros where liga_id = p_liga order by unido_en limit 1;
  if heredero is null then
    delete from ligas where id = p_liga;
  elsif exists (select 1 from ligas where id = p_liga and dueno = auth.uid()) then
    update ligas set dueno = heredero where id = p_liga;
  end if;
  return true;
end;
$$;

create or replace function renombrar_liga(p_liga uuid, p_nombre text)
returns boolean
language plpgsql security definer set search_path = public as $$
declare
  v_nombre text := regexp_replace(btrim(p_nombre), '\s+', ' ', 'g');
begin
  if auth.uid() is null then raise exception 'Hay que entrar con la cuenta'; end if;
  if char_length(v_nombre) not between 3 and 24 then raise exception 'El nombre debe tener de 3 a 24 caracteres'; end if;
  update ligas set nombre = v_nombre where id = p_liga and dueno = auth.uid();
  return found;
end;
$$;

create or replace function expulsar_de_liga(p_liga uuid, p_alias text)
returns boolean
language plpgsql security definer set search_path = public as $$
declare
  objetivo uuid;
begin
  if auth.uid() is null then raise exception 'Hay que entrar con la cuenta'; end if;
  if not exists (select 1 from ligas where id = p_liga and dueno = auth.uid()) then return false; end if;
  select id into objetivo from perfiles where lower(alias) = lower(p_alias);
  if objetivo is null or objetivo = auth.uid() then return false; end if;
  delete from liga_miembros where liga_id = p_liga and user_id = objetivo;
  return found;
end;
$$;

revoke all on function crear_liga(text), unirse_liga(text), mis_ligas(), ranking_liga(uuid, date), salir_liga(uuid), renombrar_liga(uuid, text), expulsar_de_liga(uuid, text) from public, anon;
grant execute on function crear_liga(text), unirse_liga(text), mis_ligas(), ranking_liga(uuid, date), salir_liga(uuid), renombrar_liga(uuid, text), expulsar_de_liga(uuid, text) to authenticated;
