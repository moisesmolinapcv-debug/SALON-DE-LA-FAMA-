-- 0010 · Cimientos del Panel de control (PLAN_DASHBOARD.md v1.3: §3.1, §4.1, §4.2, §4.4; fase P1).
--
-- QUÉ HACE (solo crea cosas nuevas, todas con prefijo panel_ o _panel_):
--   1) panel_acceso: la lista de personas que pueden entrar al Panel (correo en minúsculas, nombre, activo).
--      Arranca con una sola persona: moises.molinapcv@gmail.com (Moises Molina).
--   2) panel_bitacora: anota quién entró o consultó qué y cuándo (§4.4, aprobada el 24/10/2026).
--   3) _panel_exigir_acceso(): "la puerta" (§4.1). Función interna, como _exigir_alias de la 0004.
--      Deja pasar solo si se cumple TODO: hay usuario y no es anónimo; su correo (leído de auth.users,
--      no del token) está en panel_acceso con activo = true; el correo está verificado; entró con Google;
--      y la sesión actual se abrió hace menos de 12 horas (§4.2).
--      Si no, corta con uno de estos dos errores (el Panel los distingue por el código):
--        código PNL01 · 'panel: acceso denegado'  → el Panel muestra «No tienes acceso» y cierra la sesión.
--        código PNL02 · 'panel: sesion vencida'   → el Panel cierra la sesión y pide entrar de nuevo.
--   4) _panel_anotar(): interna, escribe una línea en panel_bitacora.
--   5) panel_quien_soy(): el Panel la llama solo al entrar. Pasa por la puerta, anota «entrada» en la
--      bitácora y devuelve {email, nombre}.
--   6) panel_comprobar(): igual que panel_quien_soy pero NO anota; el Panel la usa para revisar
--      periódicamente que el acceso sigue vigente.
--
-- QUÉ NO HACE: no toca ninguna tabla, fila, función ni permiso del juego. No borra nada.
-- Las dos tablas tienen RLS activa y SIN políticas, y se les quita todo permiso a public, anon y
-- authenticated: nadie las lee ni las escribe por la API, ni con la llave pública ni con sesión de jugador.
--
-- CÓMO SE CORRE: Supabase → SQL Editor → New query → pegar todo → Run. Se puede correr más de una vez
-- sin error y sin duplicar nada. Al final sale una fila de COMPROBACIÓN (ver abajo qué debe decir).
--
-- ─── CÓMO AGREGAR A ALGUIEN (lo hace Moises aquí, en el SQL Editor) ─────────────────────────────
--   insert into public.panel_acceso (email, nombre)
--   values (lower(btrim('correo.de.la.persona@gmail.com')), 'Nombre Apellido')
--   on conflict (email) do update set activo = true, nombre = excluded.nombre;
--   (Si la persona ya estuvo y se le quitó el acceso, esto mismo se lo devuelve.)
--   La persona debe entrar al Panel con esa misma cuenta de Google y tener el correo verificado.
--
-- ─── CÓMO QUITAR A ALGUIEN (nunca se borra la fila: §4.1, la exclusión de métricas la necesita) ───
--   update public.panel_acceso set activo = false
--   where email = lower(btrim('correo.de.la.persona@gmail.com'));
--   Surte efecto en su siguiente consulta: la puerta revisa la lista en cada llamada.
--
-- ─── CÓMO VER LA LISTA Y LA BITÁCORA ────────────────────────────────────────────────────────────
--   select * from public.panel_acceso order by agregado_en;
--   select * from public.panel_bitacora order by creado_en desc limit 100;

begin;

-- ─── 1) Lista de acceso ─────────────────────────────────────────────────────────────────────────
create table if not exists public.panel_acceso (
  email text primary key check (email = lower(btrim(email)) and email <> ''),
  nombre text not null,
  activo boolean not null default true,
  agregado_en timestamptz not null default now()
);
alter table public.panel_acceso enable row level security;
-- Sin políticas a propósito: solo se administra desde el SQL Editor.
revoke all on table public.panel_acceso from public, anon, authenticated;

-- ─── 2) Lista inicial (§2 y pendiente 11.7) ─────────────────────────────────────────────────────
insert into public.panel_acceso (email, nombre)
values ('moises.molinapcv@gmail.com', 'Moises Molina')
on conflict (email) do nothing;

-- ─── 3) Bitácora de consultas (§4.4) ────────────────────────────────────────────────────────────
create table if not exists public.panel_bitacora (
  id bigint generated always as identity primary key,
  email text not null check (char_length(email) between 1 and 320),
  accion text not null check (char_length(accion) between 1 and 60),
  detalle jsonb check (detalle is null or (jsonb_typeof(detalle) = 'object' and pg_column_size(detalle) <= 4096)),
  creado_en timestamptz not null default now()
);
alter table public.panel_bitacora enable row level security;
-- Sin políticas a propósito: solo escribe _panel_anotar() y se lee desde el SQL Editor (y luego M6).
revoke all on table public.panel_bitacora from public, anon, authenticated;
-- El contador del id también se cierra (Supabase da permisos por defecto sobre secuencias nuevas).
do $$
declare v_seq text := pg_get_serial_sequence('public.panel_bitacora', 'id');
begin
  if v_seq is not null then
    execute format('revoke all on sequence %s from public, anon, authenticated', v_seq);
  end if;
end $$;

-- ─── 4) La puerta (§4.1 y §4.2) ─────────────────────────────────────────────────────────────────
create or replace function public._panel_exigir_acceso() returns text
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid uuid := auth.uid();
  v_jwt jsonb := coalesce(auth.jwt(), '{}'::jsonb);
  v_sesion text;
  v_email text;
  v_creada timestamptz;
begin
  -- a) Hay usuario y la sesión no es anónima (según el token)
  if v_uid is null or coalesce(v_jwt ->> 'is_anonymous', 'false') = 'true' then
    raise exception using errcode = 'PNL01', message = 'panel: acceso denegado';
  end if;

  -- a) cuenta no anónima · b) correo de auth.users (no del token) en la lista y activo
  -- c) correo verificado · d) entró con Google
  select lower(u.email::text) into v_email
  from auth.users u
  where u.id = v_uid
    and coalesce(u.is_anonymous, false) = false
    and u.email_confirmed_at is not null
    and jsonb_typeof(u.raw_app_meta_data -> 'providers') = 'array'
    and (u.raw_app_meta_data -> 'providers') ? 'google'
    and exists (select 1 from public.panel_acceso a where a.email = lower(u.email::text) and a.activo);
  if v_email is null then
    raise exception using errcode = 'PNL01', message = 'panel: acceso denegado';
  end if;

  -- e) La sesión del token existe, es de este usuario y se abrió hace menos de 12 horas
  v_sesion := v_jwt ->> 'session_id';
  if v_sesion is null or v_sesion !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    raise exception using errcode = 'PNL01', message = 'panel: acceso denegado';
  end if;
  select s.created_at into v_creada
  from auth.sessions s
  where s.id = v_sesion::uuid and s.user_id = v_uid;
  if v_creada is null then
    raise exception using errcode = 'PNL01', message = 'panel: acceso denegado';
  end if;
  if v_creada <= now() - interval '12 hours' then
    raise exception using errcode = 'PNL02', message = 'panel: sesion vencida';
  end if;

  return v_email;
end;
$$;
revoke all on function public._panel_exigir_acceso() from public, anon, authenticated;

-- ─── 5) Anotar en la bitácora (interna) ─────────────────────────────────────────────────────────
create or replace function public._panel_anotar(p_email text, p_accion text, p_detalle jsonb) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  insert into public.panel_bitacora (email, accion, detalle) values (p_email, p_accion, p_detalle);
end;
$$;
revoke all on function public._panel_anotar(text, text, jsonb) from public, anon, authenticated;

-- ─── 6) ¿Quién soy? (lo único que usa el Panel en P1; se llama por POST porque anota) ─────────────
create or replace function public.panel_quien_soy() returns jsonb
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  v_email text;
  v_nombre text;
begin
  v_email := public._panel_exigir_acceso();
  select a.nombre into v_nombre from public.panel_acceso a where a.email = v_email;
  perform public._panel_anotar(v_email, 'entrada', null);
  return jsonb_build_object('email', v_email, 'nombre', v_nombre);
end;
$$;
revoke all on function public.panel_quien_soy() from public, anon;
grant execute on function public.panel_quien_soy() to authenticated;

-- ─── 7) Comprobar acceso sin anotar (para las revisiones periódicas del Panel; §4.4 anota consultas,
--        no cada comprobación). Misma puerta que panel_quien_soy, pero NO escribe en la bitácora.
create or replace function public.panel_comprobar() returns jsonb
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  v_email text;
  v_nombre text;
begin
  v_email := public._panel_exigir_acceso();
  select a.nombre into v_nombre from public.panel_acceso a where a.email = v_email;
  return jsonb_build_object('email', v_email, 'nombre', v_nombre);
end;
$$;
revoke all on function public.panel_comprobar() from public, anon;
grant execute on function public.panel_comprobar() to authenticated;

commit;

-- ─── COMPROBACIÓN (solo lectura). Debe salir UNA fila con:
--   acceso_rls_activa = true · bitacora_rls_activa = true · politicas_en_tablas_panel = 0
--   visitantes_tocan_tablas = false · jugadores_tocan_tablas = false
--   visitantes_entran_panel = false · cuentas_pueden_llamar_panel = true
--   visitantes_comprueban = false · cuentas_pueden_comprobar = true
--   cuentas_pueden_llamar_internas = false · visitantes_pueden_llamar_internas = false
--   dueno_lee_auth_users = true · dueno_lee_auth_sessions = true · esquema_auth_compatible = true
--   personas_activas = 1 (o las que haya)
-- Si algo no existe, la columna sale vacía (null) en vez de fallar.
with t as (
  select to_regclass('public.panel_acceso') as acceso,
         to_regclass('public.panel_bitacora') as bitacora,
         to_regprocedure('public.panel_quien_soy()') as quien_soy,
         to_regprocedure('public.panel_comprobar()') as comprobar,
         to_regprocedure('public._panel_exigir_acceso()') as puerta,
         to_regprocedure('public._panel_anotar(text, text, jsonb)') as anotar
)
select
  (select c.relrowsecurity from pg_class c where c.oid = t.acceso) as acceso_rls_activa,
  (select c.relrowsecurity from pg_class c where c.oid = t.bitacora) as bitacora_rls_activa,
  (select count(*) from pg_policy p where p.polrelid in (t.acceso, t.bitacora)) as politicas_en_tablas_panel,
  (select bool_or(has_any_column_privilege('anon', x, 'select') or has_any_column_privilege('anon', x, 'insert')
                  or has_table_privilege('anon', x, 'update') or has_table_privilege('anon', x, 'delete'))
     from unnest(array[t.acceso, t.bitacora]) x where x is not null) as visitantes_tocan_tablas,
  (select bool_or(has_any_column_privilege('authenticated', x, 'select') or has_any_column_privilege('authenticated', x, 'insert')
                  or has_table_privilege('authenticated', x, 'update') or has_table_privilege('authenticated', x, 'delete'))
     from unnest(array[t.acceso, t.bitacora]) x where x is not null) as jugadores_tocan_tablas,
  case when t.quien_soy is not null then has_function_privilege('anon', t.quien_soy, 'execute') end as visitantes_entran_panel,
  case when t.quien_soy is not null then has_function_privilege('authenticated', t.quien_soy, 'execute') end as cuentas_pueden_llamar_panel,
  case when t.comprobar is not null then has_function_privilege('anon', t.comprobar, 'execute') end as visitantes_comprueban,
  case when t.comprobar is not null then has_function_privilege('authenticated', t.comprobar, 'execute') end as cuentas_pueden_comprobar,
  (select bool_or(has_function_privilege('authenticated', f, 'execute'))
     from unnest(array[t.puerta, t.anotar]) f where f is not null) as cuentas_pueden_llamar_internas,
  (select bool_or(has_function_privilege('anon', f, 'execute') or has_function_privilege('public', f, 'execute'))
     from unnest(array[t.puerta, t.anotar]) f where f is not null) as visitantes_pueden_llamar_internas,
  case when to_regclass('auth.users') is not null then has_table_privilege(to_regclass('auth.users'), 'select') end as dueno_lee_auth_users,
  case when to_regclass('auth.sessions') is not null then has_table_privilege(to_regclass('auth.sessions'), 'select') end as dueno_lee_auth_sessions,
  (select count(*) = 5 from information_schema.columns c
    where c.table_schema = 'auth'
      and (c.table_name, c.column_name) in (('users', 'is_anonymous'), ('users', 'raw_app_meta_data'),
           ('users', 'email_confirmed_at'), ('sessions', 'created_at'), ('sessions', 'user_id'))) as esquema_auth_compatible,
  case when t.acceso is not null then
    (xpath('/row/n/text()', query_to_xml('select count(*) as n from public.panel_acceso where activo', false, true, '')))[1]::text::int
  end as personas_activas
from t;
