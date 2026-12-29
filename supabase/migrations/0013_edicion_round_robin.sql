-- 0013 · Edición Round Robin 2026-27 (reinicio limpio de historial + respaldo de premios + nuevos códigos).
--
-- NO EJECUTAR HASTA:
--   1) Reemplazar abajo los 5 códigos y cantidades de stock definitivos entregados por Parley.
--   2) Publicar primero la app con `EDICION_ACTUAL = "round-robin-2026-27"` (src/lib/edicion.ts),
--      para que ningún teléfono vuelva a subir rachas o placas viejas desde localStorage.
--
-- QUÉ HACE:
--   1) Crea `public.premios_archivo_regular` (RLS activado, sin acceso público) y respalda allí
--      todos los registros actuales de `public.premios` (conservando IDs P-XXXXXXXX para soporte).
--   2) Vacía `public.premios`, `public.resultados` y `public.progreso` para que los usuarios ya
--      registrados arranquen desde cero en la Edición Round Robin.
--   3) NO TOCA `auth.users`, `public.perfiles` (alias, equipo), `public.ligas`,
--      `public.liga_miembros`, `public.umbrales`, `public.reportes` ni `public.panel_acceso`.
--   4) Recrea el índice único `premios_un_tipo_por_cuenta` sobre `(user_id, carta)` sin corte de fecha.
--   5) Actualiza `public.cartas_bono` con los 5 códigos promocionales y el stock de Round Robin
--      (reiniciando `otorgados = 0`).
--   6) Registra la ejecución en `public.panel_bitacora`.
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

-- 4) Códigos promocionales y stock de la Edición Round Robin (PARAMETRIZADO)
--    Reemplazar estos valores con los 5 códigos definitivos de Parley antes de ejecutar en producción.
do $$
declare
  v_aplicar_codigos boolean := true;
  v_codigo_1 text := 'REEMPLAZAR_CODIGO_1';
  v_pct_1 integer := 10;
  v_stock_1 integer := 100;

  v_codigo_2 text := 'REEMPLAZAR_CODIGO_2';
  v_pct_2 integer := 10;
  v_stock_2 integer := 100;

  v_codigo_3 text := 'REEMPLAZAR_CODIGO_3';
  v_pct_3 integer := 10;
  v_stock_3 integer := 100;

  v_codigo_4 text := 'REEMPLAZAR_CODIGO_4';
  v_pct_4 integer := 15;
  v_stock_4 integer := 100;

  v_codigo_5 text := 'REEMPLAZAR_CODIGO_5';
  v_pct_5 integer := 20;
  v_stock_5 integer := 100;
begin
  if not v_aplicar_codigos then
    return;
  end if;

  -- Cinturón de seguridad: impide ejecutar en producción si los marcadores no fueron reemplazados
  if v_codigo_1 like 'REEMPLAZAR_%'
     or v_codigo_2 like 'REEMPLAZAR_%'
     or v_codigo_3 like 'REEMPLAZAR_%'
     or v_codigo_4 like 'REEMPLAZAR_%'
     or v_codigo_5 like 'REEMPLAZAR_%' then
    raise exception 'Antes de ejecutar 0013 en producción, reemplaza los 5 códigos promocionales REEMPLAZAR_CODIGO_* y sus cantidades de stock.';
  end if;

  update public.cartas_bono set codigo = v_codigo_1, porcentaje = v_pct_1, disponibles = v_stock_1, otorgados = 0 where id = 1;
  update public.cartas_bono set codigo = v_codigo_2, porcentaje = v_pct_2, disponibles = v_stock_2, otorgados = 0 where id = 2;
  update public.cartas_bono set codigo = v_codigo_3, porcentaje = v_pct_3, disponibles = v_stock_3, otorgados = 0 where id = 3;
  update public.cartas_bono set codigo = v_codigo_4, porcentaje = v_pct_4, disponibles = v_stock_4, otorgados = 0 where id = 4;
  update public.cartas_bono set codigo = v_codigo_5, porcentaje = v_pct_5, disponibles = v_stock_5, otorgados = 0 where id = 5;
end $$;

-- 5) Registro en bitácora del panel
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
        'ligas_conservadas', (select count(*) from public.ligas)
      )
    );
  end if;
end $$;

commit;

-- COMPROBACIÓN: premios_activos, resultados_activos y progreso_activo deben ser 0.
select
  (select count(*) from public.perfiles) as perfiles_conservados,
  (select count(*) from public.ligas) as ligas_conservadas,
  (select count(*) from public.liga_miembros) as miembros_conservados,
  (select count(*) from public.premios_archivo_regular) as premios_archivados,
  (select count(*) from public.premios) as premios_activos,
  (select count(*) from public.resultados) as resultados_activos,
  (select count(*) from public.progreso) as progreso_activo,
  exists (select 1 from pg_indexes where schemaname = 'public' and indexname = 'premios_un_tipo_por_cuenta') as indice_unico_listo;
