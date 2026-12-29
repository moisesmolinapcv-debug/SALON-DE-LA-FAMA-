-- Revertir la 0012 (un tipo de código por cuenta). Úsalo solo si hace falta volver atrás.
--
-- QUÉ HACE: quita el índice premios_un_tipo_por_cuenta y deja reclamar_premio exactamente como estaba en la
-- 0008 (sorteo 40/30/30 sin mirar los códigos que la cuenta ya tiene).
--
-- QUÉ NO HACE: no toca ningún premio, el stock ni los resultados. Los premios entregados mientras estuvo la
-- 0012 quedan como están.
--
-- NOTA: si la app ya tiene los estados nuevos ("completo", "agotado_para_ti") sigue funcionando sin ellos.
--
-- CÓMO SE CORRE: Supabase → SQL Editor → New query → pegar todo → Run.

begin;

drop index if exists public.premios_un_tipo_por_cuenta;

create or replace function reclamar_premio(p_modo text, p_dia date)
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
  v_total_stock integer;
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

    -- Verificar stock disponible total
    select coalesce(sum(disponibles), 0) into v_total_stock from cartas_bono;
    if v_total_stock <= 0 then
      return jsonb_build_object('estado', 'agotado');
    end if;

    -- Sorteo ponderado de primera edición (aprobado por Victor):
    -- Tier 10% (cartas 1, 2, 3): peso 40 total (40 cada una en escala x3 = 120 / 300 = 40%)
    -- Tier 15% (carta 4): peso 30 (90 en escala x3 = 90 / 300 = 30%)
    -- Tier 20% (carta 5): peso 30 (90 en escala x3 = 90 / 300 = 30%)
    select id into v_carta_id
    from (
      select id,
             sum(peso) over (order by id) - peso as rango_inicio,
             sum(peso) over (order by id) as rango_fin,
             sum(peso) over () as total
      from (
        select id,
               case
                 when id in (1, 2, 3) then 40.0
                 when id = 4 then 90.0
                 when id = 5 then 90.0
                 else 10.0
               end as peso
        from cartas_bono
        where disponibles > 0
      ) c
    ) t, (select random() as r) rnd
    where (rnd.r * t.total) >= t.rango_inicio and (rnd.r * t.total) < t.rango_fin
    limit 1;

    if v_carta_id is null then
      select id into v_carta_id from cartas_bono where disponibles > 0 order by random() limit 1;
    end if;

    -- Si aún así no hay carta disponible (concurrencia extrema), agotado
    if v_carta_id is null then
      return jsonb_build_object('estado', 'agotado');
    end if;

    -- Descuento atómico con bloqueo de fila
    select * into v_carta from cartas_bono where id = v_carta_id for update;
    if v_carta.disponibles <= 0 then
      -- Reintentar con cualquiera con stock
      select * into v_carta from cartas_bono where disponibles > 0 order by random() limit 1 for update;
      if not found then
        return jsonb_build_object('estado', 'agotado');
      end if;
    end if;

    update cartas_bono
    set disponibles = disponibles - 1,
        otorgados = otorgados + 1
    where id = v_carta.id;

    insert into premios (user_id, dia, modo, carta, codigo, porcentaje)
    values (auth.uid(), p_dia, primero, v_carta.id, v_carta.codigo, v_carta.porcentaje)
    on conflict (user_id, dia) do nothing returning id into nuevo;

    if nuevo is null then
      -- Otro proceso ya le había otorgado el premio a este usuario hoy: devolvemos stock
      update cartas_bono
      set disponibles = disponibles + 1,
          otorgados = otorgados - 1
      where id = v_carta.id;
      select * into existente from premios where user_id = auth.uid() and dia = p_dia;
    else
      select * into existente from premios where id = nuevo;
    end if;
  end if;

  -- Obtenemos los datos de la carta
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
revoke all on function reclamar_premio(text, date) from public, anon;
grant execute on function reclamar_premio(text, date) to authenticated;

commit;

-- COMPROBACIÓN: indice_existe = false · funcion_restaurada = true (ya no menciona agotado_para_ti)
select
  exists (select 1 from pg_indexes where schemaname = 'public' and indexname = 'premios_un_tipo_por_cuenta') as indice_existe,
  exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
          where n.nspname = 'public' and p.proname = 'reclamar_premio' and p.prosrc not like '%agotado_para_ti%') as funcion_restaurada;
