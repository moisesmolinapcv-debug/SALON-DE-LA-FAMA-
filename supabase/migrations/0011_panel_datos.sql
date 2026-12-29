-- 0011 · Datos del Panel de control (PLAN_DASHBOARD.md v1.4: §3.1, §3.3, §4.1, §4.4, §5 M1 a M7; fases P2 a P5).
-- Requiere la 0010 ya corrida. Las cifras de M2, M3 y M5 son las consultas de FICHA_METRICAS.md v0.2, puestas tal cual.
--
-- QUÉ HACE (solo crea funciones nuevas con prefijo panel_; ninguna tabla nueva):
--   panel_buscar(texto)                       M1 · buscar por correo, alias, P-XXXXXXXX, R-…, ID de cuenta o de premio.
--   panel_ficha(cuenta[, resultados_desde])   M1 · ficha completa de un jugador (resultados: 120 días o desde la fecha dada, máx. 400).
--   panel_verificar_dia(cuenta, dia)          M1 · datos del verificador de relato con su conclusión sugerida.
--   panel_reportes(desde, hasta, filtros…)    M4 · reportes de error, paginados, y los elementos más reportados
--                                             (anota 'reportes' solo si p_anotar = true).
--   panel_sistemas()                          M6 · tamaño, filas, últimas llegadas, umbrales, migraciones y bitácora.
--   panel_anotar_exportacion(que, filtros)    M7 · solo anota en la bitácora que se descargó un CSV.
--   panel_bonos(desde, hasta)                 M2 · inventario, bonos por día, proyección y reparto (M2-01 a M2-05).
--   panel_premios(desde, hasta, filtros…)     M2 · lista de premios paginada (anota 'premios' solo si p_anotar = true).
--   panel_metricas(desde, hasta)              M3 · las 11 cifras de comportamiento (M3-01 a M3-11).
--   panel_portada()                           M5 · hoy contra la semana pasada y avisos (M5-01 a M5-03).
--   _panel_rango(desde, hasta)                interna · valida el rango de fechas (por defecto 30 días, máximo 92).
--   M2, M3 y M5 no cuentan las cuentas del Panel ni las anónimas (§4.1 y decisión D-01 de la ficha).
--   El detalle exacto de cada una (parámetros, respuesta y errores) está en CONTRATO_PANEL.md.
--
-- REGLAS QUE CUMPLEN TODAS (§3.1): security definer; ruta de búsqueda fija (public, pg_temp); pasan por la puerta
-- _panel_exigir_acceso() ANTES de leer nada; solo hacen SELECT sobre tablas del juego; lo único que escriben es la
-- bitácora del Panel, mediante _panel_anotar. Única excepción a «solo crea»: se quita la versión de prueba de
-- 7 parámetros de panel_reportes (objeto del Panel, nunca del juego). Permiso: solo cuentas con sesión (authenticated); nunca anon.
-- Todas usan la hora de Venezuela (America/Caracas): las fechas y horas salen con su desfase (-04:00) (§3.3).
-- Rangos acotados: máximo 92 días por consulta y listas de hasta 200 filas por página (el límite de tiempo de
-- Supabase para las cuentas es de unos 8 s).
-- Errores propios (además de PNL01 y PNL02 de la puerta):
--   código PNL10 · 'panel: parametro no valido' (el detalle dice cuál) → el Panel muestra el aviso, no saca a nadie.
--
-- QUÉ NO HACE: no toca ninguna tabla, fila, función ni permiso del juego ni de la 0010. No crea índices.
--
-- CÓMO SE CORRE: Supabase → SQL Editor → New query → pegar todo → Run. Se puede correr más de una vez sin error.
-- Al final sale una fila de COMPROBACIÓN (ver abajo qué debe decir).

begin;

-- ─── 1) M1 · Buscar ─────────────────────────────────────────────────────────────────────────────
create or replace function public.panel_buscar(p_texto text) returns jsonb
language plpgsql volatile security definer
set search_path = public, pg_temp set timezone to 'America/Caracas' as $$
declare
  v_email text;
  v_t text;
  v_lt text;
  v_patron text;
  v_hex text;
  v_uuid uuid;
  v_lista jsonb;
  v_n integer;
begin
  v_email := public._panel_exigir_acceso();
  v_t := btrim(coalesce(p_texto, ''));
  perform public._panel_anotar(v_email, 'buscar', jsonb_build_object('texto', left(v_t, 200)));

  -- Texto vacío, corto o desmedido: nunca «todos»
  if char_length(v_t) < 3 or char_length(v_t) > 320 then
    return jsonb_build_object('resultados', '[]'::jsonb, 'hay_mas', false);
  end if;

  v_lt := lower(v_t);
  -- Los comodines que escriba la persona (% _ \) se buscan como letras, no como comodines
  v_patron := '%' || replace(replace(replace(v_lt, '\', '\\'), '%', '\%'), '_', '\_') || '%';
  if v_lt ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    v_uuid := v_lt::uuid;
  end if;
  if v_lt ~ '^p-[0-9a-f-]+$' then
    v_hex := replace(substr(v_lt, 3), '-', '');
    if char_length(v_hex) not between 4 and 32 then v_hex := null; end if;
  end if;

  with c as (
    select u.id as user_id, 1 as prioridad, 'cuenta_id'::text as tipo, null::jsonb as detalle
    from auth.users u where v_uuid is not null and u.id = v_uuid
    union all
    select p.user_id, 2, 'premio',
           jsonb_build_object('premio_id', p.id, 'id_corto', 'P-' || upper(substring(replace(p.id::text, '-', '') from 1 for 8)),
                              'dia', p.dia, 'modo', p.modo)
    from public.premios p
    where (v_uuid is not null and p.id = v_uuid) or (v_hex is not null and replace(p.id::text, '-', '') like v_hex || '%')
    union all
    select r.user_id, 3, 'reporte', jsonb_build_object('reporte_id', r.id, 'ref', r.ref, 'creado_en', r.creado_en)
    from public.reportes r where v_lt like 'r-%' and lower(r.ref) = v_lt
    union all
    select u.id, case when lower(u.email::text) = v_lt then 4 else 5 end, 'correo', null
    from auth.users u where lower(u.email::text) like v_patron escape '\'
    union all
    select pf.id, case when lower(pf.alias) = v_lt then 4 else 6 end, 'alias', null
    from public.perfiles pf where lower(pf.alias) like v_patron escape '\'
  ),
  -- Una cuenta que coincide por correo y por alias sale una sola vez (la coincidencia más fuerte)
  d as (
    select distinct on (c.user_id, coalesce(c.detalle::text, '')) c.*
    from c order by c.user_id, coalesce(c.detalle::text, ''), c.prioridad
  ),
  o as (
    select d.*, u.email::text as email, pf.alias, pf.equipo
    from d left join auth.users u on u.id = d.user_id left join public.perfiles pf on pf.id = d.user_id
    order by d.prioridad, u.email nulls last, pf.alias nulls last, d.detalle::text
    limit 26
  )
  select coalesce(jsonb_agg(jsonb_build_object('user_id', o.user_id, 'email', o.email, 'alias', o.alias, 'equipo', o.equipo,
                                               'tipo_coincidencia', o.tipo, 'detalle', o.detalle)
                            order by o.prioridad, o.email nulls last, o.alias nulls last, o.detalle::text), '[]'::jsonb),
         count(*)
    into v_lista, v_n
  from o;

  if v_n > 25 then
    v_lista := v_lista - 25;   -- quita la fila 26, que solo servía para saber si hay más
  end if;
  return jsonb_build_object('resultados', v_lista, 'hay_mas', v_n > 25);
end;
$$;
revoke all on function public.panel_buscar(text) from public, anon;
grant execute on function public.panel_buscar(text) to authenticated;

-- ─── 2) M1 · Ficha del jugador ──────────────────────────────────────────────────────────────────
-- p_resultados_desde (opcional): trae los resultados desde esa fecha, hasta 400 días hacia atrás. Sin él, 120 días.
-- Se quita la versión anterior de un solo parámetro (solo existió en pruebas); las llamadas con solo p_user siguen igual.
drop function if exists public.panel_ficha(uuid);
create or replace function public.panel_ficha(p_user uuid, p_resultados_desde date default null) returns jsonb
language plpgsql volatile security definer
set search_path = public, pg_temp set timezone to 'America/Caracas' as $$
declare
  v_email text;
  v_hoy date;
  v_desde date;
  v_cuenta jsonb;
begin
  v_email := public._panel_exigir_acceso();
  perform public._panel_anotar(v_email, 'ficha', jsonb_build_object('user_id', p_user));
  if p_user is null then
    raise exception using errcode = 'PNL10', message = 'panel: parametro no valido', detail = 'p_user';
  end if;

  v_hoy := (now() at time zone 'America/Caracas')::date;
  v_desde := coalesce(p_resultados_desde, v_hoy - 119);   -- por defecto, últimos 120 días, hoy incluido
  if v_desde < v_hoy - 399 or v_desde > v_hoy then
    raise exception using errcode = 'PNL10', message = 'panel: parametro no valido', detail = 'p_resultados_desde (hasta 400 dias atras)';
  end if;

  select jsonb_build_object(
           'user_id', u.id,
           'email', u.email,
           'providers', coalesce(u.raw_app_meta_data -> 'providers', '[]'::jsonb),
           'creado', u.created_at,
           'email_confirmed_at', u.email_confirmed_at,
           'last_sign_in_at', u.last_sign_in_at,
           'es_anonima', coalesce(u.is_anonymous, false),
           'es_cuenta_panel', exists (select 1 from public.panel_acceso a where a.email = lower(u.email::text)),
           'ultima_actividad', greatest(
              (select max(r.creado_en) from public.resultados r where r.user_id = u.id),
              (select max(p.creado_en) from public.premios p where p.user_id = u.id),
              (select max(x.creado_en) from public.reportes x where x.user_id = u.id)))
    into v_cuenta
  from auth.users u where u.id = p_user;

  if v_cuenta is null then
    return jsonb_build_object('encontrada', false, 'user_id', p_user);
  end if;

  return jsonb_build_object(
    'encontrada', true,
    'cuenta', v_cuenta,
    'perfil', (select jsonb_build_object('alias', pf.alias, 'equipo', pf.equipo, 'creado_en', pf.creado_en, 'actualizado_en', pf.actualizado_en)
               from public.perfiles pf where pf.id = p_user),
    'progreso', (select jsonb_build_object('datos', g.datos, 'actualizado_en', g.actualizado_en)
                 from public.progreso g where g.user_id = p_user),
    'resultados_desde', v_desde,
    'resultados_total', (select count(*) from public.resultados r where r.user_id = p_user),
    'resultados', coalesce((
       select jsonb_agg(jsonb_build_object('modo', r.modo, 'dia', r.dia, 'carreras', r.carreras, 'segundos', r.segundos,
                                           'creado_en', r.creado_en, 'minimo', um.minimo,
                                           'alcanzo_minimo', case when um.minimo is null then null else r.carreras >= um.minimo end,
                                           'detalle', r.detalle)
                        order by r.dia desc, r.creado_en desc)
       from public.resultados r left join public.umbrales um on um.modo = r.modo
       where r.user_id = p_user and r.dia >= v_desde), '[]'::jsonb),
    'premios', coalesce((
       select jsonb_agg(jsonb_build_object('id', p.id, 'id_corto', 'P-' || upper(substring(replace(p.id::text, '-', '') from 1 for 8)),
                                           'dia', p.dia, 'modo', p.modo, 'carta', p.carta,
                                           'porcentaje', coalesce(p.porcentaje, cb.porcentaje), 'codigo', coalesce(p.codigo, cb.codigo),
                                           'creado_en', p.creado_en)
                        order by p.dia desc, p.creado_en desc)
       from public.premios p left join public.cartas_bono cb on cb.id = p.carta
       where p.user_id = p_user), '[]'::jsonb),
    'ligas', coalesce((
       select jsonb_agg(jsonb_build_object('liga_id', l.id, 'nombre', l.nombre, 'codigo', l.codigo, 'unido_en', m.unido_en,
                                           'es_dueno_actual', l.dueno = p_user)
                        order by m.unido_en)
       from public.liga_miembros m join public.ligas l on l.id = m.liga_id
       where m.user_id = p_user), '[]'::jsonb),
    'reportes_total', (select count(*) from public.reportes x where x.user_id = p_user),
    'reportes', coalesce((
       select jsonb_agg(jsonb_build_object('id', x.id, 'modo', x.modo, 'item', x.item, 'motivo', x.motivo, 'nota', x.nota,
                                           'ref', x.ref, 'estado', x.estado, 'creado_en', x.creado_en)
                        order by x.creado_en desc)
       from (select * from public.reportes x0 where x0.user_id = p_user order by x0.creado_en desc limit 200) x), '[]'::jsonb)
  );
end;
$$;
revoke all on function public.panel_ficha(uuid, date) from public, anon;
grant execute on function public.panel_ficha(uuid, date) to authenticated;

-- ─── 3) M1 · Verificador de relato (un día) ─────────────────────────────────────────────────────
create or replace function public.panel_verificar_dia(p_user uuid, p_dia date) returns jsonb
language plpgsql volatile security definer
set search_path = public, pg_temp set timezone to 'America/Caracas' as $$
declare
  v_email text;
  v_existe boolean;
  v_confirmado timestamptz;
  v_resultados jsonb;
  v_hay_resultado boolean;
  v_premio jsonb;
  v_primer_modo text;
  v_primer_hora timestamptz;
  v_verificado_ese_dia boolean;
  v_en_curso boolean;
  v_disponibles integer;
  v_despues integer;
  v_inventario jsonb;
  v_conclusion jsonb;
begin
  v_email := public._panel_exigir_acceso();
  perform public._panel_anotar(v_email, 'verificar', jsonb_build_object('user_id', p_user, 'dia', p_dia));
  if p_user is null or p_dia is null then
    raise exception using errcode = 'PNL10', message = 'panel: parametro no valido', detail = 'p_user, p_dia';
  end if;

  select true, u.email_confirmed_at into v_existe, v_confirmado from auth.users u where u.id = p_user;
  if v_existe is null then
    return jsonb_build_object('encontrada', false, 'user_id', p_user, 'dia', p_dia,
                              'dia_en_curso', p_dia = (now() at time zone 'America/Caracas')::date,
                              'conclusion', jsonb_build_object('nivel', 'no_consta', 'clave', 'cuenta_no_encontrada'));
  end if;

  -- Probado (servidor): resultados de ese día contra los mínimos vigentes (§3.4)
  select coalesce(jsonb_agg(jsonb_build_object('modo', r.modo, 'carreras', r.carreras, 'segundos', r.segundos, 'creado_en', r.creado_en,
                                               'minimo', um.minimo,
                                               'alcanzo_minimo', case when um.minimo is null then null else r.carreras >= um.minimo end)
                            order by r.creado_en), '[]'::jsonb),
         count(*) > 0
    into v_resultados, v_hay_resultado
  from public.resultados r left join public.umbrales um on um.modo = r.modo
  where r.user_id = p_user and r.dia = p_dia;

  -- El primer resultado de ese día que alcanzó el mínimo (el bono es de ese modo)
  select r.modo, r.creado_en into v_primer_modo, v_primer_hora
  from public.resultados r join public.umbrales um on um.modo = r.modo
  where r.user_id = p_user and r.dia = p_dia and r.carreras >= um.minimo
  order by r.creado_en asc limit 1;

  -- Probado (servidor): el premio de ese día, si existe (uno por cuenta y día)
  select jsonb_build_object('id', p.id, 'id_corto', 'P-' || upper(substring(replace(p.id::text, '-', '') from 1 for 8)),
                            'dia', p.dia, 'modo', p.modo, 'carta', p.carta,
                            'porcentaje', coalesce(p.porcentaje, cb.porcentaje), 'codigo', coalesce(p.codigo, cb.codigo),
                            'creado_en', p.creado_en)
    into v_premio
  from public.premios p left join public.cartas_bono cb on cb.id = p.carta
  where p.user_id = p_user and p.dia = p_dia;

  -- Correo verificado ese día: tenía fecha de verificación y no era posterior a ese día (hora de Venezuela)
  v_verificado_ese_dia := v_confirmado is not null and (v_confirmado at time zone 'America/Caracas')::date <= p_dia;

  -- Deducido: inventario TOTAL reconstruido a la hora del primer resultado que alcanzó el mínimo.
  -- = disponibles de hoy + premios creados después de esa hora. No considera reposiciones hechas a mano.
  if v_primer_hora is not null and v_premio is null then
    select coalesce(sum(cb.disponibles), 0) into v_disponibles from public.cartas_bono cb;
    select count(*) into v_despues from public.premios p where p.creado_en > v_primer_hora;
    v_inventario := jsonb_build_object('a_la_hora', v_primer_hora, 'disponibles_hoy', v_disponibles,
                                       'premios_despues', v_despues, 'estimado', v_disponibles + v_despues,
                                       'aviso', 'no_considera_reposiciones_manuales');
  end if;

  v_en_curso := p_dia = (now() at time zone 'America/Caracas')::date;
  v_conclusion := case
    when v_premio is not null then
      jsonb_build_object('nivel', 'probado', 'clave', 'bono_otorgado', 'modo', v_premio ->> 'modo', 'premio_id', v_premio -> 'id')
    when not v_hay_resultado then
      jsonb_build_object('nivel', 'no_consta', 'clave', 'sin_resultado')
    when v_primer_hora is null then
      jsonb_build_object('nivel', 'probado', 'clave', 'no_alcanzo_minimo')
    when not v_verificado_ese_dia then
      jsonb_build_object('nivel', 'deducido', 'clave', 'correo_sin_verificar', 'email_confirmed_at', v_confirmado)
    when (v_inventario ->> 'estimado')::integer <= 0 then
      jsonb_build_object('nivel', 'deducido', 'clave', 'codigos_agotados', 'estimado', (v_inventario ->> 'estimado')::integer)
    -- Si el día es hoy, el jugador todavía puede reclamar: no se concluye que el reclamo no llegó
    when v_en_curso then
      jsonb_build_object('nivel', 'no_consta', 'clave', 'dia_en_curso')
    else
      jsonb_build_object('nivel', 'no_consta', 'clave', 'reclamo_no_llego')
  end;

  return jsonb_build_object(
    'encontrada', true,
    'user_id', p_user,
    'dia', p_dia,
    'dia_en_curso', v_en_curso,
    'resultados', v_resultados,
    'primer_minimo', case when v_primer_hora is null then null
                          else jsonb_build_object('modo', v_primer_modo, 'creado_en', v_primer_hora) end,
    'premio', v_premio,
    'correo', jsonb_build_object('email_confirmed_at', v_confirmado, 'verificado_ese_dia', v_verificado_ese_dia),
    'inventario', v_inventario,
    'conclusion', v_conclusion
  );
end;
$$;
revoke all on function public.panel_verificar_dia(uuid, date) from public, anon;
grant execute on function public.panel_verificar_dia(uuid, date) to authenticated;

-- ─── 4) M4 · Reportes de error ──────────────────────────────────────────────────────────────────
-- p_anotar: el Panel lo pasa en true en la primera carga y cuando la persona cambia filtros; en los refrescos
-- automáticos de cada 2 minutos va en false, para no llenar la bitácora (decisión del director, 24/10/2026).
-- Se quita la versión anterior de 7 parámetros (solo existió en pruebas) para que no queden dos con el mismo nombre.
drop function if exists public.panel_reportes(date, date, text, text, text, integer, integer);
create or replace function public.panel_reportes(
  p_desde date default null, p_hasta date default null,
  p_modo text default null, p_motivo text default null, p_estado text default null,
  p_limite integer default 50, p_desplazamiento integer default 0, p_anotar boolean default false) returns jsonb
language plpgsql volatile security definer
set search_path = public, pg_temp set timezone to 'America/Caracas' as $$
declare
  v_email text;
  v_hasta date;
  v_desde date;
  v_ini timestamptz;
  v_fin timestamptz;
  v_limite integer;
  v_desp integer;
  v_total bigint;
  v_lista jsonb;
  v_top jsonb;
begin
  v_email := public._panel_exigir_acceso();

  v_hasta := coalesce(p_hasta, (now() at time zone 'America/Caracas')::date);
  v_desde := coalesce(p_desde, v_hasta - 29);
  if v_desde > v_hasta or v_hasta - v_desde > 91 then
    raise exception using errcode = 'PNL10', message = 'panel: parametro no valido', detail = 'rango de fechas (maximo 92 dias)';
  end if;
  v_limite := least(greatest(coalesce(p_limite, 50), 1), 200);
  v_desp := greatest(coalesce(p_desplazamiento, 0), 0);
  -- Límites del día en hora de Venezuela
  v_ini := v_desde::timestamp at time zone 'America/Caracas';
  v_fin := (v_hasta + 1)::timestamp at time zone 'America/Caracas';
  if coalesce(p_anotar, false) then
    perform public._panel_anotar(v_email, 'reportes', jsonb_build_object(
      'desde', v_desde, 'hasta', v_hasta, 'modo', p_modo, 'motivo', p_motivo, 'estado', p_estado,
      'limite', v_limite, 'desplazamiento', v_desp));
  end if;

  select count(*) into v_total
  from public.reportes x
  where x.creado_en >= v_ini and x.creado_en < v_fin
    and (p_modo is null or x.modo = p_modo) and (p_motivo is null or x.motivo = p_motivo) and (p_estado is null or x.estado = p_estado);

  select coalesce(jsonb_agg(jsonb_build_object('id', q.id, 'user_id', q.user_id, 'email', q.email, 'alias', q.alias,
                                               'modo', q.modo, 'item', q.item, 'motivo', q.motivo, 'nota', q.nota, 'ref', q.ref,
                                               'estado', q.estado, 'creado_en', q.creado_en)
                            order by q.creado_en desc, q.id desc), '[]'::jsonb)
    into v_lista
  from (
    select x.*, u.email::text as email, pf.alias
    from public.reportes x
    left join auth.users u on u.id = x.user_id
    left join public.perfiles pf on pf.id = x.user_id
    where x.creado_en >= v_ini and x.creado_en < v_fin
      and (p_modo is null or x.modo = p_modo) and (p_motivo is null or x.motivo = p_motivo) and (p_estado is null or x.estado = p_estado)
    order by x.creado_en desc, x.id desc
    limit v_limite offset v_desp
  ) q;

  -- Elementos más reportados en el rango (sin los demás filtros), para revisar primero lo que más falla
  select coalesce(jsonb_agg(jsonb_build_object('modo', t.modo, 'item', t.item, 'reportes', t.n) order by t.n desc, t.modo, t.item nulls last), '[]'::jsonb)
    into v_top
  from (
    select x.modo, x.item, count(*) as n
    from public.reportes x
    where x.creado_en >= v_ini and x.creado_en < v_fin
    group by x.modo, x.item
    order by count(*) desc, x.modo, x.item nulls last
    limit 10
  ) t;

  return jsonb_build_object('desde', v_desde, 'hasta', v_hasta, 'total', v_total, 'limite', v_limite,
                            'desplazamiento', v_desp, 'reportes', v_lista, 'mas_reportados', v_top);
end;
$$;
revoke all on function public.panel_reportes(date, date, text, text, text, integer, integer, boolean) from public, anon;
grant execute on function public.panel_reportes(date, date, text, text, text, integer, integer, boolean) to authenticated;

-- ─── 5) M6 · Sistemas ───────────────────────────────────────────────────────────────────────────
create or replace function public.panel_sistemas() returns jsonb
language plpgsql volatile security definer
set search_path = public, pg_temp set timezone to 'America/Caracas' as $$
declare
  v_email text;
  v_tablas jsonb;
  v_migraciones jsonb;
begin
  v_email := public._panel_exigir_acceso();

  -- Filas aproximadas (estadísticas de Postgres; no cuenta fila por fila para no pesar)
  select jsonb_agg(jsonb_build_object('tabla', t.nombre, 'existe', c.oid is not null,
                                      'filas_aprox', case when c.oid is null then null
                                                          else coalesce(s.n_live_tup, greatest(c.reltuples, 0)::bigint) end)
                   order by t.orden)
    into v_tablas
  from (values (1, 'auth.users'), (2, 'public.perfiles'), (3, 'public.progreso'), (4, 'public.resultados'),
               (5, 'public.premios'), (6, 'public.cartas_bono'), (7, 'public.umbrales'), (8, 'public.reportes'),
               (9, 'public.ligas'), (10, 'public.liga_miembros'), (11, 'public.fuentes'), (12, 'public.hechos'),
               (13, 'public.hecho_fuentes'), (14, 'public.preguntas'), (15, 'public.pregunta_hechos'),
               (16, 'public.panel_acceso'), (17, 'public.panel_bitacora')) t(orden, nombre)
  left join pg_class c on c.oid = to_regclass(t.nombre)
  left join pg_stat_all_tables s on s.relid = c.oid;

  -- Migraciones aplicadas: existen sus tablas, columnas y funciones clave
  with req(orden, nombre, tipo, obj, col) as (values
    (1,  '0002 · tabla perfiles',                       'tabla',   'public.perfiles', null),
    (2,  '0002 · tabla progreso',                       'tabla',   'public.progreso', null),
    (3,  '0002 · tabla resultados',                     'tabla',   'public.resultados', null),
    (4,  '0002 · tabla reportes',                       'tabla',   'public.reportes', null),
    (5,  '0002 · funcion ranking_diario',               'funcion', 'public.ranking_diario(text, date)', null),
    (6,  '0003 · resultados.segundos',                  'columna', 'public.resultados', 'segundos'),
    (7,  '0003 · reportes.ref',                         'columna', 'public.reportes', 'ref'),
    (8,  '0003 · tabla umbrales',                       'tabla',   'public.umbrales', null),
    (9,  '0003 · tabla premios',                        'tabla',   'public.premios', null),
    (10, '0003 · funcion reclamar_premio',              'funcion', 'public.reclamar_premio(text, date)', null),
    (11, '0004 · tablas ligas y liga_miembros',         'tabla',   'public.liga_miembros', null),
    (12, '0004 · funcion crear_liga',                   'funcion', 'public.crear_liga(text)', null),
    (13, '0005 · tabla cartas_bono',                    'tabla',   'public.cartas_bono', null),
    (14, '0005 · premios.carta',                        'columna', 'public.premios', 'carta'),
    (15, '0006 · tope de tamano del progreso',          'restriccion', 'progreso_tamano', null),
    (16, '0007 · resultados.detalle',                   'columna', 'public.resultados', 'detalle'),
    (17, '0007 · enviar_resultado con detalle',         'funcion', 'public.enviar_resultado(text, date, integer, integer, jsonb)', null),
    (18, '0008 · cartas_bono.disponibles',              'columna', 'public.cartas_bono', 'disponibles'),
    (19, '0008 · cartas_bono.otorgados',                'columna', 'public.cartas_bono', 'otorgados'),
    (20, '0008 · premios.codigo',                       'columna', 'public.premios', 'codigo'),
    (21, '0008 · premios.porcentaje',                   'columna', 'public.premios', 'porcentaje'),
    (23, '0010 · tabla panel_acceso',                   'tabla',   'public.panel_acceso', null),
    (24, '0010 · tabla panel_bitacora',                 'tabla',   'public.panel_bitacora', null),
    (25, '0010 · funcion panel_quien_soy',              'funcion', 'public.panel_quien_soy()', null),
    (26, '0010 · funcion panel_comprobar',              'funcion', 'public.panel_comprobar()', null),
    (27, '0011 · funcion panel_ficha',                  'funcion', 'public.panel_ficha(uuid, date)', null),
    (28, '0011 · funcion panel_anotar_exportacion',     'funcion', 'public.panel_anotar_exportacion(text, jsonb)', null),
    (29, '0011 · funcion panel_bonos',                  'funcion', 'public.panel_bonos(date, date)', null),
    (30, '0011 · funcion panel_premios',                'funcion', 'public.panel_premios(date, date, text, integer, integer, integer, boolean)', null),
    (31, '0011 · funcion panel_metricas',               'funcion', 'public.panel_metricas(date, date)', null),
    (32, '0011 · funcion panel_portada',                'funcion', 'public.panel_portada()', null)
  ),
  ev as (
    select r.orden, r.nombre,
           case r.tipo
             when 'tabla' then to_regclass(r.obj) is not null
             when 'funcion' then to_regprocedure(r.obj) is not null
             when 'columna' then exists (select 1 from pg_attribute a
                                         where a.attrelid = to_regclass(r.obj) and a.attname = r.col and not a.attisdropped)
             when 'restriccion' then exists (select 1 from pg_constraint k where k.conname = r.obj)
           end as ok
    from req r
    union all
    -- 0009: la función de soporte existe pero ni jugadores ni visitantes pueden ejecutarla
    select 22, '0009 · soporte_consultar_bono cerrada a jugadores y visitantes',
           coalesce((select not has_function_privilege('authenticated', f, 'execute') and not has_function_privilege('anon', f, 'execute')
                     from to_regprocedure('public.soporte_consultar_bono(text)') f where f is not null), false)
  )
  select jsonb_agg(jsonb_build_object('nombre', ev.nombre, 'ok', ev.ok) order by ev.orden) into v_migraciones from ev;

  return jsonb_build_object(
    'base', jsonb_build_object('tamano_bytes', pg_database_size(current_database()),
                               'limite_plan_gratuito_bytes', 524288000),
    'tablas', v_tablas,
    'ultimos', jsonb_build_object(
       'resultado', (select max(r.creado_en) from public.resultados r),
       'premio', (select max(p.creado_en) from public.premios p),
       'cuenta', (select max(u.created_at) from auth.users u),
       'reporte', (select max(x.creado_en) from public.reportes x)),
    'umbrales', coalesce((select jsonb_agg(jsonb_build_object('modo', um.modo, 'minimo', um.minimo) order by um.modo)
                          from public.umbrales um), '[]'::jsonb),
    'migraciones', v_migraciones,
    'bitacora', coalesce((select jsonb_agg(jsonb_build_object('id', b.id, 'email', b.email, 'accion', b.accion,
                                                              'detalle', b.detalle, 'creado_en', b.creado_en) order by b.id desc)
                          from (select * from public.panel_bitacora b0 order by b0.id desc limit 50) b), '[]'::jsonb)
  );
end;
$$;
revoke all on function public.panel_sistemas() from public, anon;
grant execute on function public.panel_sistemas() to authenticated;

-- ─── 6) M7 · Anotar una descarga de CSV ─────────────────────────────────────────────────────────
create or replace function public.panel_anotar_exportacion(p_que text, p_filtros jsonb default null) returns jsonb
language plpgsql volatile security definer
set search_path = public, pg_temp set timezone to 'America/Caracas' as $$
declare
  v_email text;
  v_detalle jsonb;
begin
  v_email := public._panel_exigir_acceso();
  if p_que is null or char_length(btrim(p_que)) not between 1 and 100 then
    raise exception using errcode = 'PNL10', message = 'panel: parametro no valido', detail = 'p_que (1 a 100 caracteres)';
  end if;
  if p_filtros is not null and jsonb_typeof(p_filtros) <> 'object' then
    raise exception using errcode = 'PNL10', message = 'panel: parametro no valido', detail = 'p_filtros (objeto)';
  end if;
  v_detalle := jsonb_build_object('que', btrim(p_que), 'filtros', p_filtros);
  if pg_column_size(v_detalle) > 4096 then
    raise exception using errcode = 'PNL10', message = 'panel: parametro no valido', detail = 'p_filtros (maximo 4 KB)';
  end if;
  perform public._panel_anotar(v_email, 'exportar', v_detalle);
  return jsonb_build_object('anotado', true);
end;
$$;
revoke all on function public.panel_anotar_exportacion(text, jsonb) from public, anon;
grant execute on function public.panel_anotar_exportacion(text, jsonb) to authenticated;

-- ─── 7) Ayudante interno: rango de fechas (por defecto los últimos 30 días; máximo 92) ─────────────
create or replace function public._panel_rango(p_desde date, p_hasta date, out desde date, out hasta date)
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  hasta := coalesce(p_hasta, (now() at time zone 'America/Caracas')::date);
  desde := coalesce(p_desde, hasta - 29);
  if desde > hasta or hasta - desde > 91 then
    raise exception using errcode = 'PNL10', message = 'panel: parametro no valido', detail = 'rango de fechas (maximo 92 dias)';
  end if;
end;
$$;
revoke all on function public._panel_rango(date, date) from public, anon, authenticated;

-- ─── 8b) M2 · Lista de premios (para enlazar a la ficha). Excluye las cuentas del Panel y las anónimas,
--         como todo M2 (§4.1). Muestra correos y alias: anota 'premios' cuando p_anotar = true (primera
--         carga y cambio de filtros; no en los refrescos).
create or replace function public.panel_premios(
  p_desde date default null, p_hasta date default null, p_modo text default null, p_carta integer default null,
  p_limite integer default 50, p_desplazamiento integer default 0, p_anotar boolean default false) returns jsonb
language plpgsql volatile security definer
set search_path = public, pg_temp set timezone to 'America/Caracas' as $$
declare
  v_email text;
  v_desde date;
  v_hasta date;
  v_limite integer;
  v_desp integer;
  v_total bigint;
  v_lista jsonb;
begin
  v_email := public._panel_exigir_acceso();
  select r.desde, r.hasta into v_desde, v_hasta from public._panel_rango(p_desde, p_hasta) r;
  v_limite := least(greatest(coalesce(p_limite, 50), 1), 200);
  v_desp := greatest(coalesce(p_desplazamiento, 0), 0);
  if coalesce(p_anotar, false) then
    perform public._panel_anotar(v_email, 'premios', jsonb_build_object(
      'desde', v_desde, 'hasta', v_hasta, 'modo', p_modo, 'carta', p_carta, 'limite', v_limite, 'desplazamiento', v_desp));
  end if;

  with excluidas as (
    select u.id from auth.users u
    where coalesce(u.is_anonymous, false)
       or exists (select 1 from public.panel_acceso a where a.email = lower(btrim(u.email::text)))
  ),
  f as (
    select p.* from public.premios p
    where p.dia between v_desde and v_hasta
      and (p_modo is null or p.modo = p_modo) and (p_carta is null or p.carta = p_carta)
      and not exists (select 1 from excluidas e where e.id = p.user_id)
  ),
  pagina as (
    select f.* from f order by f.dia desc, f.creado_en desc, f.id limit v_limite offset v_desp
  )
  select (select count(*) from f),
         coalesce((select jsonb_agg(jsonb_build_object(
             'id', q.id, 'id_corto', 'P-' || upper(substring(replace(q.id::text, '-', '') from 1 for 8)),
             'user_id', q.user_id, 'email', u.email, 'alias', pf.alias, 'dia', q.dia, 'modo', q.modo, 'carta', q.carta,
             'porcentaje', coalesce(q.porcentaje, cb.porcentaje), 'codigo', coalesce(q.codigo, cb.codigo), 'creado_en', q.creado_en)
             order by q.dia desc, q.creado_en desc, q.id)
           from pagina q
           left join auth.users u on u.id = q.user_id
           left join public.perfiles pf on pf.id = q.user_id
           left join public.cartas_bono cb on cb.id = q.carta), '[]'::jsonb)
    into v_total, v_lista;

  return jsonb_build_object('desde', v_desde, 'hasta', v_hasta, 'total', v_total, 'limite', v_limite,
                            'desplazamiento', v_desp, 'premios', v_lista);
end;
$$;
revoke all on function public.panel_premios(date, date, text, integer, integer, integer, boolean) from public, anon;
grant execute on function public.panel_premios(date, date, text, integer, integer, integer, boolean) to authenticated;

-- ─── 8) M2 · Bonos e inventario (FICHA_METRICAS.md M2-01, M2-02, M2-03 y M2-05; M2-04 son las columnas
--        aviso_bajo y agotado de M2-01). No anota: se refresca cada 2 minutos.
create or replace function public.panel_bonos(p_desde date default null, p_hasta date default null) returns jsonb
language plpgsql volatile security definer
set search_path = public, pg_temp set timezone to 'America/Caracas' as $$
declare
  v_email text;
  v_desde date;
  v_hasta date;
  v_inventario jsonb;
  v_por_dia jsonb;
  v_proyeccion jsonb;
  v_reparto jsonb;
begin
  v_email := public._panel_exigir_acceso();
  select r.desde, r.hasta into v_desde, v_hasta from public._panel_rango(p_desde, p_hasta) r;

  -- M2-01 (consulta de FICHA_METRICAS.md tal cual)
  select coalesce(jsonb_agg(to_jsonb(q) order by case when q.carta = 'Todos' then 99 else q.carta::int end), '[]'::jsonb) into v_inventario from (
    with cartas as (
      select c.id::text as carta, c.codigo, c.porcentaje,
             c.disponibles, c.otorgados, c.disponibles + c.otorgados as inventario, c.id as orden
      from public.cartas_bono c
      union all
      select 'Todos', null, null, sum(c.disponibles)::int, sum(c.otorgados)::int,
             sum(c.disponibles + c.otorgados)::int, 99
      from public.cartas_bono c
    )
    select carta, codigo, porcentaje, disponibles, otorgados, inventario,
           round(100.0 * disponibles / nullif(inventario, 0), 1)  as pct_restante,
           (inventario > 0 and disponibles * 5 < inventario)      as aviso_bajo,
           (disponibles = 0)                                      as agotado
    from cartas
    order by orden
  ) q;

  -- M2-02 (consulta de FICHA_METRICAS.md tal cual)
  select coalesce(jsonb_agg(to_jsonb(q) order by q.dia), '[]'::jsonb) into v_por_dia from (
    with excluidas as (
      select u.id from auth.users u
      where coalesce(u.is_anonymous, false)
         or exists (select 1 from public.panel_acceso a where a.email = lower(btrim(u.email::text)))
    ),
    dias as (
      select d::date as dia from generate_series(v_desde::timestamp, v_hasta::timestamp, interval '1 day') d
    ),
    bonos as (
      select p.dia, count(*) as n
      from public.premios p
      where p.dia between v_desde and v_hasta
        and not exists (select 1 from excluidas e where e.id = p.user_id)
      group by p.dia
    )
    select d.dia, coalesce(b.n, 0)::int as bonos,
           (sum(coalesce(b.n, 0)) over ())::int as total_rango
    from dias d left join bonos b on b.dia = d.dia
    order by d.dia
  ) q;

  -- M2-03 (consulta de FICHA_METRICAS.md tal cual)
  select coalesce(jsonb_agg(to_jsonb(q) order by case when q.carta = 'Todos' then 99 else q.carta::int end), '[]'::jsonb) into v_proyeccion from (
    with excluidas as (
      select u.id from auth.users u
      where coalesce(u.is_anonymous, false)
         or exists (select 1 from public.panel_acceso a where a.email = lower(btrim(u.email::text)))
    ),
    hoy as (select (now() at time zone 'America/Caracas')::date as hoy),
    ritmo as (
      select p.carta, count(*) as bonos_7d
      from public.premios p, hoy
      where p.dia between hoy.hoy - 7 and hoy.hoy - 1
        and not exists (select 1 from excluidas e where e.id = p.user_id)
      group by p.carta
    ),
    filas as (
      select c.id::text as carta, c.codigo, c.disponibles, coalesce(r.bonos_7d, 0) as bonos_7d, c.id as orden
      from public.cartas_bono c left join ritmo r on r.carta = c.id
    ),
    todas as (
      select carta, codigo, disponibles, bonos_7d, orden from filas
      union all
      select 'Todos', null, sum(disponibles)::int, sum(bonos_7d), 99 from filas
    )
    select t.carta, t.codigo, t.disponibles, t.bonos_7d::int,
           round(t.bonos_7d / 7.0, 2) as bonos_por_dia_7d,
           case when t.disponibles = 0 then 'agotado'
                when t.bonos_7d = 0 then 'sin_ritmo'
                else 'estimado' end as estado,
           -- días = disponibles ÷ (bonos_7d ÷ 7), hecho con enteros para no arrastrar redondeos
           case when t.disponibles > 0 and t.bonos_7d > 0 then ceil(t.disponibles * 7.0 / t.bonos_7d)::int end as dias_restantes,
           case when t.disponibles > 0 and t.bonos_7d > 0 then hoy.hoy + ceil(t.disponibles * 7.0 / t.bonos_7d)::int end as fecha_estimada
    from todas t, hoy
    order by t.orden
  ) q;

  -- M2-05 (consulta de FICHA_METRICAS.md tal cual)
  select coalesce(jsonb_agg(to_jsonb(q) order by q.porcentaje_bono), '[]'::jsonb) into v_reparto from (
    with excluidas as (
      select u.id from auth.users u
      where coalesce(u.is_anonymous, false)
         or exists (select 1 from public.panel_acceso a where a.email = lower(btrim(u.email::text)))
    ),
    aprobado(porcentaje, pct_aprobado) as (values (10, 40.0), (15, 30.0), (20, 30.0)),
    reales as (
      select coalesce(p.porcentaje, c.porcentaje) as porcentaje, count(*) as n
      from public.premios p
      left join public.cartas_bono c on c.id = p.carta
      where p.dia between v_desde and v_hasta
        and not exists (select 1 from excluidas e where e.id = p.user_id)
      group by 1
    )
    select coalesce(a.porcentaje, r.porcentaje) as porcentaje_bono,
           coalesce(r.n, 0)::int as bonos,
           round(100.0 * coalesce(r.n, 0) / nullif(sum(coalesce(r.n, 0)) over (), 0), 1) as pct_real,
           coalesce(a.pct_aprobado, 0.0) as pct_aprobado
    from aprobado a full join reales r on r.porcentaje = a.porcentaje
    order by 1
  ) q;

  return jsonb_build_object('desde', v_desde, 'hasta', v_hasta, 'inventario', v_inventario, 'bonos_por_dia', v_por_dia, 'proyeccion', v_proyeccion, 'reparto', v_reparto, 'nota_inventario', 'incluye_bonos_de_cuentas_del_panel');
end;
$$;
revoke all on function public.panel_bonos(date, date) from public, anon;
grant execute on function public.panel_bonos(date, date) to authenticated;

-- ─── 9) M3 · Comportamiento de los jugadores (FICHA_METRICAS.md M3-01 a M3-11). No anota.
--        M3-04, M3-10 y M3-11 miran toda la historia o la foto de hoy, como dice la ficha (D-05, D-06).
create or replace function public.panel_metricas(p_desde date default null, p_hasta date default null) returns jsonb
language plpgsql volatile security definer
set search_path = public, pg_temp set timezone to 'America/Caracas' as $$
declare
  v_email text;
  v_desde date;
  v_hasta date;
  v_cuentas jsonb;
  v_dau jsonb;
  v_wau jsonb;
  v_retencion jsonb;
  v_embudo jsonb;
  v_modos jsonb;
  v_salas jsonb;
  v_horas jsonb;
  v_fanaticadas jsonb;
  v_rachas jsonb;
  v_ligas jsonb;
begin
  v_email := public._panel_exigir_acceso();
  select r.desde, r.hasta into v_desde, v_hasta from public._panel_rango(p_desde, p_hasta) r;

  -- M3-01 (consulta de FICHA_METRICAS.md tal cual)
  select coalesce(jsonb_agg(to_jsonb(q) order by q.dia), '[]'::jsonb) into v_cuentas from (
    with excluidas as (
      select u.id from auth.users u
      where coalesce(u.is_anonymous, false)
         or exists (select 1 from public.panel_acceso a where a.email = lower(btrim(u.email::text)))
    ),
    dias as (
      select d::date as dia from generate_series(v_desde::timestamp, v_hasta::timestamp, interval '1 day') d
    ),
    nuevas as (
      select (u.created_at at time zone 'America/Caracas')::date as dia, count(*) as n
      from auth.users u
      where u.created_at >= (v_desde::timestamp at time zone 'America/Caracas')
        and u.created_at <  ((v_hasta + 1)::timestamp at time zone 'America/Caracas')
        and not exists (select 1 from excluidas e where e.id = u.id)
      group by 1
    )
    select d.dia, coalesce(n.n, 0)::int as cuentas_nuevas
    from dias d left join nuevas n on n.dia = d.dia
    order by d.dia
  ) q;

  -- M3-02 (consulta de FICHA_METRICAS.md tal cual)
  select coalesce(jsonb_agg(to_jsonb(q) order by q.dia), '[]'::jsonb) into v_dau from (
    with excluidas as (
      select u.id from auth.users u
      where coalesce(u.is_anonymous, false)
         or exists (select 1 from public.panel_acceso a where a.email = lower(btrim(u.email::text)))
    ),
    dias as (
      select d::date as dia from generate_series(v_desde::timestamp, v_hasta::timestamp, interval '1 day') d
    ),
    activos as (
      select r.dia, count(distinct r.user_id) as n
      from public.resultados r
      where r.dia between v_desde and v_hasta
        and not exists (select 1 from excluidas e where e.id = r.user_id)
      group by r.dia
    )
    select d.dia, coalesce(a.n, 0)::int as activos
    from dias d left join activos a on a.dia = d.dia
    order by d.dia
  ) q;

  -- M3-03 (consulta de FICHA_METRICAS.md tal cual)
  select coalesce(jsonb_agg(to_jsonb(q) order by q.lunes), '[]'::jsonb) into v_wau from (
    with excluidas as (
      select u.id from auth.users u
      where coalesce(u.is_anonymous, false)
         or exists (select 1 from public.panel_acceso a where a.email = lower(btrim(u.email::text)))
    ),
    hoy as (select (now() at time zone 'America/Caracas')::date as hoy),
    semanas as (
      select s::date as lunes
      from generate_series(date_trunc('week', v_desde::timestamp), date_trunc('week', v_hasta::timestamp), interval '7 days') s
    )
    select s.lunes, s.lunes + 6 as domingo,
           count(distinct r.user_id)::int as activos_semana,
           (hoy.hoy between s.lunes and s.lunes + 6) as semana_en_curso
    from semanas s
    cross join hoy
    left join public.resultados r
      on r.dia between s.lunes and s.lunes + 6
     and not exists (select 1 from excluidas e where e.id = r.user_id)
    group by s.lunes, hoy.hoy
    order by s.lunes
  ) q;

  -- M3-04 (consulta de FICHA_METRICAS.md tal cual)
  select coalesce(jsonb_agg(to_jsonb(q) order by q.semana), '[]'::jsonb) into v_retencion from (
    with excluidas as (
      select u.id from auth.users u
      where coalesce(u.is_anonymous, false)
         or exists (select 1 from public.panel_acceso a where a.email = lower(btrim(u.email::text)))
    ),
    hoy as (select (now() at time zone 'America/Caracas')::date as hoy),
    llegada as (
      select r.user_id, min(r.dia) as dia_llegada
      from public.resultados r
      where not exists (select 1 from excluidas e where e.id = r.user_id)
      group by r.user_id
    ),
    cohorte as (
      select l.user_id, l.dia_llegada,
             date_trunc('week', l.dia_llegada::timestamp)::date as semana,
             exists (select 1 from public.resultados r where r.user_id = l.user_id and r.dia = l.dia_llegada + 1) as volvio_d1,
             exists (select 1 from public.resultados r where r.user_id = l.user_id and r.dia = l.dia_llegada + 7) as volvio_d7
      from llegada l
      where date_trunc('week', l.dia_llegada::timestamp)::date
            between date_trunc('week', v_desde::timestamp)::date and date_trunc('week', v_hasta::timestamp)::date
    ),
    resumen as (
      select c.semana,
             count(*) as llegaron,
             count(*) filter (where c.dia_llegada + 1 < hoy.hoy) as medibles_d1,
             count(*) filter (where c.dia_llegada + 1 < hoy.hoy and c.volvio_d1) as volvieron_d1,
             count(*) filter (where c.dia_llegada + 7 < hoy.hoy) as medibles_d7,
             count(*) filter (where c.dia_llegada + 7 < hoy.hoy and c.volvio_d7) as volvieron_d7
      from cohorte c cross join hoy
      group by c.semana
    )
    select semana, semana + 6 as domingo, llegaron::int,
           medibles_d1::int, volvieron_d1::int,
           round(100.0 * volvieron_d1 / nullif(medibles_d1, 0), 1) as pct_d1,
           case when medibles_d1 = 0 then 'aun_no' when medibles_d1 < llegaron then 'parcial' else 'completa' end as estado_d1,
           medibles_d7::int, volvieron_d7::int,
           round(100.0 * volvieron_d7 / nullif(medibles_d7, 0), 1) as pct_d7,
           case when medibles_d7 = 0 then 'aun_no' when medibles_d7 < llegaron then 'parcial' else 'completa' end as estado_d7
    from resumen
    order by semana
  ) q;

  -- M3-05 (consulta de FICHA_METRICAS.md tal cual)
  select coalesce(jsonb_agg(to_jsonb(q) order by q.orden), '[]'::jsonb) into v_embudo from (
    with excluidas as (
      select u.id from auth.users u
      where coalesce(u.is_anonymous, false)
         or exists (select 1 from public.panel_acceso a where a.email = lower(btrim(u.email::text)))
    ),
    grupo as (
      select u.id
      from auth.users u
      where u.created_at >= (v_desde::timestamp at time zone 'America/Caracas')
        and u.created_at <  ((v_hasta + 1)::timestamp at time zone 'America/Caracas')
        and not exists (select 1 from excluidas e where e.id = u.id)
    ),
    pasos as (
      select count(*) as creadas,
             count(*) filter (where exists (select 1 from public.perfiles p where p.id = g.id and p.alias is not null)) as perfil,
             count(*) filter (where exists (select 1 from public.resultados r where r.user_id = g.id)) as resultado,
             count(*) filter (where exists (select 1 from public.resultados r join public.umbrales m on m.modo = r.modo
                                            where r.user_id = g.id and r.carreras >= m.minimo)) as minimo,
             count(*) filter (where exists (select 1 from public.premios pr where pr.user_id = g.id)) as bono
      from grupo g
    ),
    filas as (
      select x.orden, x.paso, x.cuentas, p.creadas
      from pasos p
      cross join lateral (values (1, 'Cuenta creada', p.creadas), (2, 'Perfil guardado', p.perfil),
                                 (3, 'Primer resultado', p.resultado), (4, 'Primer mínimo alcanzado', p.minimo),
                                 (5, 'Primer bono', p.bono)) as x(orden, paso, cuentas)
    )
    select orden, paso, cuentas::int,
           round(100.0 * cuentas / nullif(creadas, 0), 1) as pct_de_creadas,
           round(100.0 * cuentas / nullif(lag(cuentas) over (order by orden), 0), 1) as pct_del_paso_anterior
    from filas
    order by orden
  ) q;

  -- M3-06 (consulta de FICHA_METRICAS.md tal cual)
  select coalesce(jsonb_agg(to_jsonb(q) order by array_position(array['millonario', 'almanaque', 'quien-es', 'rosco', 'mas-o-menos'], q.modo)), '[]'::jsonb) into v_modos from (
    with excluidas as (
      select u.id from auth.users u
      where coalesce(u.is_anonymous, false)
         or exists (select 1 from public.panel_acceso a where a.email = lower(btrim(u.email::text)))
    )
    select u.modo, u.minimo as minimo_vigente,
           count(r.user_id)::int as resultados,
           round(100.0 * count(r.user_id) filter (where r.carreras >= u.minimo) / nullif(count(r.user_id), 0), 1) as pct_alcanza_minimo,
           round(avg(r.carreras), 2) as carreras_promedio,
           round(avg(r.segundos), 1) as segundos_promedio,
           count(r.segundos)::int as con_tiempo
    from public.umbrales u
    left join public.resultados r
      on r.modo = u.modo
     and r.dia between v_desde and v_hasta
     and not exists (select 1 from excluidas e where e.id = r.user_id)
    group by u.modo, u.minimo
    order by array_position(array['millonario', 'almanaque', 'quien-es', 'rosco', 'mas-o-menos'], u.modo)
  ) q;

  -- M3-07 (consulta de FICHA_METRICAS.md tal cual)
  select to_jsonb(q) into v_salas from (
    with excluidas as (
      select u.id from auth.users u
      where coalesce(u.is_anonymous, false)
         or exists (select 1 from public.panel_acceso a where a.email = lower(btrim(u.email::text)))
    ),
    por_dia as (
      select r.user_id, r.dia, count(*) as salas
      from public.resultados r
      where r.dia between v_desde and v_hasta
        and not exists (select 1 from excluidas e where e.id = r.user_id)
      group by r.user_id, r.dia
    )
    select round(avg(salas), 2) as salas_promedio,
           count(*)::int as jugador_dias,
           count(distinct user_id)::int as jugadores
    from por_dia
  ) q;

  -- M3-08 (consulta de FICHA_METRICAS.md tal cual)
  select coalesce(jsonb_agg(to_jsonb(q) order by q.hora), '[]'::jsonb) into v_horas from (
    with excluidas as (
      select u.id from auth.users u
      where coalesce(u.is_anonymous, false)
         or exists (select 1 from public.panel_acceso a where a.email = lower(btrim(u.email::text)))
    ),
    por_hora as (
      select extract(hour from r.creado_en at time zone 'America/Caracas')::int as hora, count(*) as n
      from public.resultados r
      where r.dia between v_desde and v_hasta
        and not exists (select 1 from excluidas e where e.id = r.user_id)
      group by 1
    )
    select h.hora, coalesce(p.n, 0)::int as resultados
    from generate_series(0, 23) as h(hora)
    left join por_hora p on p.hora = h.hora
    order by h.hora
  ) q;

  -- M3-09 (consulta de FICHA_METRICAS.md tal cual)
  select coalesce(jsonb_agg(to_jsonb(q) order by array_position(array['aguilas', 'bravos', 'caribes', 'cardenales', 'leones', 'magallanes', 'tigres', 'tiburones', 'sin_equipo'], q.equipo)), '[]'::jsonb) into v_fanaticadas from (
    with excluidas as (
      select u.id from auth.users u
      where coalesce(u.is_anonymous, false)
         or exists (select 1 from public.panel_acceso a where a.email = lower(btrim(u.email::text)))
    ),
    equipos(equipo, orden) as (
      values ('aguilas', 1), ('bravos', 2), ('caribes', 3), ('cardenales', 4), ('leones', 5),
             ('magallanes', 6), ('tigres', 7), ('tiburones', 8), ('sin_equipo', 9)
    ),
    datos as (
      select coalesce(p.equipo, 'sin_equipo') as equipo,
             count(distinct r.user_id) as jugadores, sum(r.carreras) as carreras
      from public.resultados r
      left join public.perfiles p on p.id = r.user_id
      where r.dia between v_desde and v_hasta
        and not exists (select 1 from excluidas e where e.id = r.user_id)
      group by 1
    )
    select e.equipo, coalesce(d.jugadores, 0)::int as jugadores, coalesce(d.carreras, 0)::bigint as carreras
    from equipos e left join datos d on d.equipo = e.equipo
    order by e.orden
  ) q;

  -- M3-10 (consulta de FICHA_METRICAS.md tal cual)
  select to_jsonb(q) into v_rachas from (
    with excluidas as (
      select u.id from auth.users u
      where coalesce(u.is_anonymous, false)
         or exists (select 1 from public.panel_acceso a where a.email = lower(btrim(u.email::text)))
    ),
    hoy as (select (now() at time zone 'America/Caracas')::date as hoy),
    dias as (
      select distinct r.user_id, r.dia
      from public.resultados r, hoy
      where r.dia <= hoy.hoy
        and not exists (select 1 from excluidas e where e.id = r.user_id)
    ),
    tramos as (
      select user_id, max(dia) as fin, count(*) as largo
      from (select user_id, dia, dia - (row_number() over (partition by user_id order by dia))::int as grupo from dias) x
      group by user_id, grupo
    ),
    vivas as (
      select t.largo from tramos t, hoy where t.fin >= hoy.hoy - 1
    ),
    mejor as (
      select user_id, max(largo) as mejor from tramos group by user_id
    )
    select (select count(*) from vivas)::int                 as con_racha_viva,
           (select round(avg(largo), 1) from vivas)          as racha_viva_promedio,
           (select max(largo) from vivas)::int               as racha_viva_mas_larga,
           (select count(*) from mejor)::int                 as jugadores_historia,
           (select max(mejor) from mejor)::int               as mejor_racha_historia,
           (select round(avg(mejor), 1) from mejor)          as mejor_racha_promedio_historia
  ) q;

  -- M3-11 (consulta de FICHA_METRICAS.md tal cual)
  select to_jsonb(q) into v_ligas from (
    with excluidas as (
      select u.id from auth.users u
      where coalesce(u.is_anonymous, false)
         or exists (select 1 from public.panel_acceso a where a.email = lower(btrim(u.email::text)))
    ),
    por_liga as (
      select lm.liga_id, count(*) as miembros
      from public.liga_miembros lm
      where not exists (select 1 from excluidas e where e.id = lm.user_id)
      group by lm.liga_id
    )
    select count(*)::int as ligas,
           coalesce(sum(miembros), 0)::int as miembros,
           round(avg(miembros), 1) as miembros_promedio
    from por_liga
  ) q;

  return jsonb_build_object('desde', v_desde, 'hasta', v_hasta, 'cuentas_nuevas', v_cuentas, 'activos_por_dia', v_dau, 'activos_por_semana', v_wau, 'retencion', v_retencion, 'embudo', v_embudo, 'por_modo', v_modos, 'salas_por_jugador', v_salas, 'hora_pico', v_horas, 'fanaticadas', v_fanaticadas, 'rachas', v_rachas, 'ligas', v_ligas);
end;
$$;
revoke all on function public.panel_metricas(date, date) from public, anon;
grant execute on function public.panel_metricas(date, date) to authenticated;

-- ─── 10) M5 · Portada (FICHA_METRICAS.md M5-01, M5-02 y M5-03). Sin rango de fechas. No anota.
create or replace function public.panel_portada() returns jsonb
language plpgsql volatile security definer
set search_path = public, pg_temp set timezone to 'America/Caracas' as $$
declare
  v_email text;
  v_desde date;
  v_hasta date;
  v_hoy_vs jsonb;
  v_avisos jsonb;
  v_sin_resultados jsonb;
begin
  v_email := public._panel_exigir_acceso();

  -- M5-01 (consulta de FICHA_METRICAS.md tal cual)
  select coalesce(jsonb_agg(to_jsonb(q) order by q.orden), '[]'::jsonb) into v_hoy_vs from (
    with excluidas as (
      select u.id from auth.users u
      where coalesce(u.is_anonymous, false)
         or exists (select 1 from public.panel_acceso a where a.email = lower(btrim(u.email::text)))
    ),
    reloj as (
      select (now() at time zone 'America/Caracas')::date as hoy,
             (now() at time zone 'America/Caracas')::time as corte
    ),
    dias as (
      select 'hoy' as cual, hoy as dia, corte from reloj
      union all
      select 'semana_pasada', hoy - 7, corte from reloj
    ),
    cifras as (
      select d.cual,
             (select count(distinct r.user_id) from public.resultados r
               where r.dia = d.dia and (r.creado_en at time zone 'America/Caracas') <= d.dia + d.corte
                 and not exists (select 1 from excluidas e where e.id = r.user_id)) as activos,
             (select count(*) from public.resultados r
               where r.dia = d.dia and (r.creado_en at time zone 'America/Caracas') <= d.dia + d.corte
                 and not exists (select 1 from excluidas e where e.id = r.user_id)) as resultados,
             (select count(*) from public.premios p
               where p.dia = d.dia and (p.creado_en at time zone 'America/Caracas') <= d.dia + d.corte
                 and not exists (select 1 from excluidas e where e.id = p.user_id)) as bonos,
             (select coalesce(sum(c.disponibles), 0) from public.cartas_bono c)
               + case when d.cual = 'hoy' then 0
                      else (select count(*) from public.premios p where p.creado_en > now() - interval '7 days') end as codigos_restantes,
             (select count(*) from public.reportes rp
               where (rp.creado_en at time zone 'America/Caracas') >= d.dia::timestamp
                 and (rp.creado_en at time zone 'America/Caracas') <= d.dia + d.corte
                 and (rp.user_id is null or not exists (select 1 from excluidas e where e.id = rp.user_id))) as reportes_nuevos
      from dias d
    )
    select x.orden, x.indicador, x.hoy::int, x.semana_pasada::int, (x.hoy - x.semana_pasada)::int as diferencia
    from (select * from cifras where cual = 'hoy') h
    cross join (select * from cifras where cual = 'semana_pasada') s
    cross join lateral (values
      (1, 'activos', h.activos, s.activos),
      (2, 'resultados', h.resultados, s.resultados),
      (3, 'bonos', h.bonos, s.bonos),
      (4, 'codigos_restantes', h.codigos_restantes, s.codigos_restantes),
      (5, 'reportes_nuevos', h.reportes_nuevos, s.reportes_nuevos)
    ) as x(orden, indicador, hoy, semana_pasada)
    order by x.orden
  ) q;

  -- M5-02 (consulta de FICHA_METRICAS.md tal cual)
  select coalesce(jsonb_agg(to_jsonb(q) order by q.disponibles, q.carta), '[]'::jsonb) into v_avisos from (
    select c.id as carta, c.codigo, c.disponibles, c.disponibles + c.otorgados as inventario,
           round(100.0 * c.disponibles / nullif(c.disponibles + c.otorgados, 0), 1) as pct_restante,
           case when c.disponibles = 0 then 'agotado' else 'bajo' end as nivel
    from public.cartas_bono c
    where c.disponibles + c.otorgados > 0
      and c.disponibles * 5 < c.disponibles + c.otorgados
    order by c.disponibles, c.id
  ) q;

  -- M5-03 (consulta de FICHA_METRICAS.md tal cual)
  select to_jsonb(q) into v_sin_resultados from (
    with excluidas as (
      select u.id from auth.users u
      where coalesce(u.is_anonymous, false)
         or exists (select 1 from public.panel_acceso a where a.email = lower(btrim(u.email::text)))
    ),
    ultimo as (
      select max(r.creado_en) as t
      from public.resultados r
      where not exists (select 1 from excluidas e where e.id = r.user_id)
    )
    select u.t as ultimo_resultado,
           round(extract(epoch from now() - u.t) / 3600.0, 1) as horas_sin_resultados,
           (u.t is null or u.t < now() - interval '6 hours') as aviso
    from ultimo u
  ) q;

  return jsonb_build_object('hoy', (now() at time zone 'America/Caracas')::date, 'hoy_vs_semana_pasada', v_hoy_vs, 'avisos_inventario', v_avisos, 'aviso_sin_resultados', v_sin_resultados, 'nota_codigos', 'incluye_bonos_de_cuentas_del_panel');
end;
$$;
revoke all on function public.panel_portada() from public, anon;
grant execute on function public.panel_portada() to authenticated;

commit;

-- ─── COMPROBACIÓN (solo lectura). Debe salir UNA fila con:
--   funciones_creadas = 10 · cuentas_pueden_usarlas = true · visitantes_pueden_usar_alguna = false
--   ayudante_rango_cerrado = true
--   todas_security_definer = true · todas_con_ruta_fija = true · todas_llaman_la_puerta = true
--   juego_puede_reclamar_bono = true · soporte_sigue_cerrada = true
-- Si algo no existe, la columna sale vacía (null) o en false en vez de fallar.
with f as (
  select x.firma, to_regprocedure(x.firma) as oid
  from (values ('public.panel_buscar(text)'), ('public.panel_ficha(uuid, date)'), ('public.panel_verificar_dia(uuid, date)'),
               ('public.panel_reportes(date, date, text, text, text, integer, integer, boolean)'), ('public.panel_sistemas()'),
               ('public.panel_anotar_exportacion(text, jsonb)'), ('public.panel_bonos(date, date)'),
               ('public.panel_premios(date, date, text, integer, integer, integer, boolean)'), ('public.panel_metricas(date, date)'),
               ('public.panel_portada()')) x(firma)
), p as (
  select f.firma, pr.* from f join pg_proc pr on pr.oid = f.oid
)
select
  (select count(*) from p) as funciones_creadas,
  (select bool_and(has_function_privilege('authenticated', p.oid, 'execute')) from p) as cuentas_pueden_usarlas,
  (select bool_or(has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('public', p.oid, 'execute')) from p) as visitantes_pueden_usar_alguna,
  (select bool_and(p.prosecdef) from p) as todas_security_definer,
  (select bool_and(p.proconfig @> array['search_path=public, pg_temp']) from p) as todas_con_ruta_fija,
  -- La puerta es la primera instrucción después de «begin» y la sección declare no calcula nada antes
  (select bool_and(p.prosrc ~ '^[^:]*\mbegin\s+v_email := public\._panel_exigir_acceso\(\);') from p) as todas_llaman_la_puerta,
  (select has_function_privilege('authenticated', f2, 'execute') from to_regprocedure('public.reclamar_premio(text, date)') f2 where f2 is not null) as juego_puede_reclamar_bono,
  (select not has_function_privilege('authenticated', f3, 'execute') from to_regprocedure('public.soporte_consultar_bono(text)') f3 where f3 is not null) as soporte_sigue_cerrada,
  (select not has_function_privilege('authenticated', f4, 'execute') and not has_function_privilege('anon', f4, 'execute')
     and not has_function_privilege('public', f4, 'execute')
     from to_regprocedure('public._panel_rango(date, date)') f4 where f4 is not null) as ayudante_rango_cerrado;
