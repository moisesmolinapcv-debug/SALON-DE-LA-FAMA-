-- 0013 · Edición Round Robin 2026-27 (reinicio limpio + respaldo + códigos oficiales 5%–25% + sorteo ponderado).
--
-- NO EJECUTAR HASTA EL GO FINAL:
--   Publicar primero la app en producción con `EDICION_ACTUAL = "round-robin-2026-27"` (src/lib/edicion.ts)
--   y los nuevos códigos (src/lib/cartas-bono.ts), para que ningún teléfono vuelva a subir rachas o placas viejas.
--
-- QUÉ HACE:
--   1) Crea `public.premios_archivo_regular` (RLS activado, sin acceso público) y respalda allí
--      todos los registros actuales de `public.premios` (conservando IDs P-XXXXXXXX para soporte).
--   2) Vacía `public.premios`, `public.resultados` y `public.progreso` para que los usuarios ya
--      registrados arranquen desde cero en la Edición Round Robin.
--   3) NO TOCA `auth.users`, `public.perfiles` (alias, equipo), `public.ligas`,
--      `public.liga_miembros`, `public.umbrales`, `public.reportes` ni `public.panel_acceso`.
--   4) Recrea el índice único `premios_un_tipo_por_cuenta` sobre `(user_id, carta)` sin corte de fecha.
--   5) Agrega `public.cartas_bono.peso` y carga los 5 códigos oficiales (100 c/u, `otorgados = 0`):
--        id=1 Bronce  · NOVATO   ·  5% · stock 100 · peso 35
--        id=2 Plata   · PROMESA  · 10% · stock 100 · peso 25
--        id=3 Oro     · ESTRELLA · 15% · stock 100 · peso 20
--        id=4 Platino · MVP      · 20% · stock 100 · peso 12
--        id=5 Leyenda · LEYENDA  · 25% · stock 100 · peso  8
--   6) Actualiza `public.reclamar_premio` para mantener 1 código de cada tipo por cuenta y sortear
--      de forma ponderada según `peso` entre los tipos que la cuenta aún no tiene y con stock > 0.
--   7) Registra la ejecución en `public.panel_bitacora`.
--
-- CÓMO SE CORRE: Supabase → SQL Editor → New query → pegar todo → Run (idempotente).
--
-- VERIFICACIÓN PREVIA (lectura real del 29/12/2026 sobre wmpfrokfzoejqjtoybks):
--   perfiles=933 · ligas=10 · liga_miembros=10 · premios=414 · resultados=2204 · progreso=1106 · reportes=11

begin;

-- 1) Respaldo de premios de Temporada Regular para trazabilidad de soporte
create table if not exists public.premios_archivo_regular (
  id uuid primary key,
  user_id uuid not null,
  dia date not null,
  modo text not null,
  creado_en timestamptz not null,
  carta smallint not null,
  codigo text,
  porcentaje integer,
  edicion text not null default 'temporada-regular-2026',
  archivado_en timestamptz not null default now()
);

alter table public.premios_archivo_regular enable row level security;
revoke all on table public.premios_archivo_regular from public, anon, authenticated;

insert into public.premios_archivo_regular (id, user_id, dia, modo, creado_en, carta, codigo, porcentaje)
select id, user_id, dia, modo, creado_en, carta, codigo, porcentaje
from public.premios
on conflict (id) do nothing;

-- 2) Reinicio limpio de premios, resultados y progreso (perfiles y ligas quedan intactos)
delete from public.premios;
delete from public.resultados;
delete from public.progreso;

-- 3) Índice limpio de un tipo de código por cuenta para la Edición Round Robin
drop index if exists public.premios_un_tipo_por_cuenta;
create unique index premios_un_tipo_por_cuenta on public.premios (user_id, carta);

-- 4) Columna `peso` y códigos oficiales de la Edición Round Robin 2026-27 (100 por código)
alter table public.cartas_bono
  add column if not exists peso numeric not null default 1 check (peso > 0);

update public.cartas_bono set codigo = 'NOVATO',   porcentaje = 5,  disponibles = 100, otorgados = 0, peso = 35 where id = 1;
update public.cartas_bono set codigo = 'PROMESA',  porcentaje = 10, disponibles = 100, otorgados = 0, peso = 25 where id = 2;
update public.cartas_bono set codigo = 'ESTRELLA', porcentaje = 15, disponibles = 100, otorgados = 0, peso = 20 where id = 3;
update public.cartas_bono set codigo = 'MVP',      porcentaje = 20, disponibles = 100, otorgados = 0, peso = 12 where id = 4;
update public.cartas_bono set codigo = 'LEYENDA',  porcentaje = 25, disponibles = 100, otorgados = 0, peso = 8  where id = 5;

-- 5) reclamar_premio: 1 tipo por cuenta + sorteo ponderado según `peso` entre cartas elegibles
create or replace function public.reclamar_premio(p_modo text, p_dia date)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  hoy date := (now() at time zone 'America/Caracas')::date;
  primero text;
  existente premios%rowtype;
  nuevo uuid;
  v_carta cartas_bono%rowtype;
  v_carta_id smallint;
  v_azar double precision;
  v_ganada boolean := false;
  v_tipos_total integer;
  v_tipos_ganados integer;
  v_intento integer := 0;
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
  if not found then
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

    -- Un tipo de código por cuenta: quien ya tiene todos los tipos no recibe más.
    select count(*) into v_tipos_total from cartas_bono;
    select count(distinct carta) into v_tipos_ganados from premios where user_id = auth.uid();
    if v_tipos_ganados >= v_tipos_total then
      return jsonb_build_object('estado', 'completo', 'tipos_total', v_tipos_total);
    end if;

    -- Sorteo ponderado según `cartas_bono.peso` entre los tipos que la cuenta no tiene y con stock > 0.
    -- `v_azar` se fija en PL/pgSQL para que random() se evalúe exactamente una vez por intento.
    -- Si otra reclamación agota el elegido antes del bloqueo FOR UPDATE, se reintenta (máx. 3 veces).
    loop
      v_intento := v_intento + 1;
      v_carta_id := null;
      v_azar := random();

      with elegibles as (
        select c.id, c.peso::double precision as peso
        from cartas_bono c
        where c.disponibles > 0
          and not exists (select 1 from premios p where p.user_id = auth.uid() and p.carta = c.id)
      ),
      rangos as (
        select id,
               sum(peso) over (order by id) - peso as inicio,
               sum(peso) over (order by id) as fin,
               sum(peso) over () as total
        from elegibles
      )
      select rangos.id into v_carta_id
      from rangos
      where (v_azar * rangos.total) >= rangos.inicio
        and (v_azar * rangos.total) < rangos.fin
      limit 1;

      if v_carta_id is null then
        select c.id into v_carta_id
        from cartas_bono c
        where c.disponibles > 0
          and not exists (select 1 from premios p where p.user_id = auth.uid() and p.carta = c.id)
        order by c.peso desc, c.id asc
        limit 1;
      end if;

      exit when v_carta_id is null;

      select * into v_carta
      from cartas_bono c
      where c.id = v_carta_id
        and c.disponibles > 0
        and not exists (select 1 from premios p where p.user_id = auth.uid() and p.carta = c.id)
      for update of c;

      if found then
        v_ganada := true;
        exit;
      end if;

      exit when v_intento >= 3;
    end loop;

    if not v_ganada then
      if exists (select 1 from cartas_bono where disponibles > 0) then
        return jsonb_build_object('estado', 'agotado_para_ti');
      end if;
      return jsonb_build_object('estado', 'agotado');
    end if;

    update cartas_bono
    set disponibles = disponibles - 1,
        otorgados = otorgados + 1
    where id = v_carta.id;

    insert into premios (user_id, dia, modo, carta, codigo, porcentaje)
    values (auth.uid(), p_dia, primero, v_carta.id, v_carta.codigo, v_carta.porcentaje)
    on conflict do nothing returning id into nuevo;

    if nuevo is null then
      -- Otro proceso ya le había otorgado el premio a esta cuenta hoy: devolvemos el stock
      update cartas_bono
      set disponibles = disponibles + 1,
          otorgados = otorgados - 1
      where id = v_carta.id;
      select * into existente from premios where user_id = auth.uid() and dia = p_dia;
      if not found then
        raise exception 'No se pudo asignar el bono. Intenta de nuevo.';
      end if;
    else
      select * into existente from premios where id = nuevo;
    end if;
  end if;

  select * into v_carta from cartas_bono where id = existente.carta;

  return jsonb_build_object(
    'estado', case when existente.modo = p_modo then 'otorgado' else 'ya_tenia_otro' end,
    'modo', existente.modo,
    'premio', existente.id,
    'carta', v_carta.id,
    'porcentaje', coalesce(existente.porcentaje, v_carta.porcentaje),
    'codigo', coalesce(existente.codigo, v_carta.codigo)
  );
end;
$$;
revoke all on function public.reclamar_premio(text, date) from public, anon;
grant execute on function public.reclamar_premio(text, date) to authenticated;

-- 6) Registro en bitácora del panel
do $$
begin
  if exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'panel_bitacora') then
    insert into public.panel_bitacora (email, accion, detalle)
    values (
      'sistema@salon-de-la-fama',
      'migracion_0013_edicion_round_robin',
      jsonb_build_object(
        'edicion', 'round-robin-2026-27',
        'premios_archivados', (select count(*) from public.premios_archivo_regular),
        'perfiles_conservados', (select count(*) from public.perfiles),
        'ligas_conservadas', (select count(*) from public.ligas),
        'cartas', (select jsonb_agg(jsonb_build_object('id', id, 'codigo', codigo, 'porcentaje', porcentaje, 'disponibles', disponibles, 'peso', peso) order by id) from public.cartas_bono)
      )
    );
  end if;
end $$;

commit;

-- COMPROBACIÓN: premios_activos, resultados_activos y progreso_activo deben ser 0;
-- indice_unico_listo y funcion_ponderada deben ser true; cartas debe listar NOVATO(5%)..LEYENDA(25%).
select
  (select count(*) from public.perfiles) as perfiles_conservados,
  (select count(*) from public.ligas) as ligas_conservadas,
  (select count(*) from public.liga_miembros) as miembros_conservados,
  (select count(*) from public.premios_archivo_regular) as premios_archivados,
  (select count(*) from public.premios) as premios_activos,
  (select count(*) from public.resultados) as resultados_activos,
  (select count(*) from public.progreso) as progreso_activo,
  exists (select 1 from pg_indexes where schemaname = 'public' and indexname = 'premios_un_tipo_por_cuenta') as indice_unico_listo,
  exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
          where n.nspname = 'public' and p.proname = 'reclamar_premio'
            and p.prosrc like '%v_azar%' and p.prosrc like '%c.peso%') as funcion_ponderada,
  (select jsonb_agg(jsonb_build_object('id', id, 'codigo', codigo, 'porcentaje', porcentaje, 'disponibles', disponibles, 'otorgados', otorgados, 'peso', peso) order by id)
   from public.cartas_bono) as cartas;
