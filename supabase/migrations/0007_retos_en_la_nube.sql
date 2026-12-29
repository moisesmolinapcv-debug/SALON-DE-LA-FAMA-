-- v1.25 · Retos del día en la nube y bono visible en cualquier dispositivo.
-- Se pega completo en Supabase → SQL Editor → New query → Run (después de la 0006). Se puede ejecutar más de una vez.
--
-- 1) Cada resultado guarda además un resumen de la carta final ("detalle", máx. 4 KB). Solo sirve para mostrar el resultado
--    en otro dispositivo: no cuenta para el ranking, los desempates ni el bono. Los resultados ya enviados sin detalle lo
--    reciben la próxima vez que el teléfono los reenvíe (solo se llena si estaba vacío; carreras y tiempo no se tocan).
-- 2) Los resultados de la cuenta ya se pueden leer desde la app (la política "los ve su dueño" existe desde la 0002).
-- 3) reclamar_premio devuelve la carta y el código también cuando el bono ya era de otro modo.

alter table resultados add column if not exists detalle jsonb;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'resultados_detalle_tamano') then
    alter table resultados add constraint resultados_detalle_tamano
      check (detalle is null or (jsonb_typeof(detalle) = 'object' and pg_column_size(detalle) <= 4096));
  end if;
end $$;

drop function if exists enviar_resultado(text, date, integer, integer);
create or replace function enviar_resultado(p_modo text, p_dia date, p_carreras integer, p_segundos integer default null, p_detalle jsonb default null)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  hoy date := (now() at time zone 'America/Caracas')::date;
  tope integer;
  filas integer;
  detalle_ok jsonb;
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
  -- El detalle es solo para mostrar: si no es un objeto pequeño, se descarta sin afectar el resultado
  detalle_ok := case when p_detalle is not null and jsonb_typeof(p_detalle) = 'object' and pg_column_size(p_detalle) <= 4096 then p_detalle end;
  insert into resultados (user_id, modo, dia, carreras, segundos, detalle)
  values (auth.uid(), p_modo, p_dia, p_carreras, case when p_segundos between 1 and 86400 then p_segundos end, detalle_ok)
  on conflict (user_id, modo, dia) do update set detalle = excluded.detalle
    where resultados.detalle is null and excluded.detalle is not null;
  get diagnostics filas = row_count;
  return filas > 0;
end;
$$;
revoke all on function enviar_resultado(text, date, integer, integer, jsonb) from public, anon;
grant execute on function enviar_resultado(text, date, integer, integer, jsonb) to authenticated;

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

    -- El sorteo se hace aquí, en el servidor, con la misma probabilidad para cada carta
    insert into premios (user_id, dia, modo, carta)
    values (auth.uid(), p_dia, primero, (select id from cartas_bono order by random() limit 1))
    on conflict (user_id, dia) do nothing returning id into nuevo;
    select * into existente from premios where user_id = auth.uid() and dia = p_dia;
  end if;

  select * into v_carta from cartas_bono where id = existente.carta;
  if existente.modo = p_modo then
    return jsonb_build_object('estado', 'otorgado', 'modo', existente.modo, 'premio', existente.id,
                              'carta', v_carta.id, 'porcentaje', v_carta.porcentaje, 'codigo', v_carta.codigo);
  end if;
  -- El bono ya era de otro modo ganado antes: se devuelve igual con su carta, para mostrarla en cualquier dispositivo
  return jsonb_build_object('estado', 'ya_tenia_otro', 'modo', existente.modo, 'premio', existente.id,
                            'carta', v_carta.id, 'porcentaje', v_carta.porcentaje, 'codigo', v_carta.codigo);
end;
$$;
revoke all on function reclamar_premio(text, date) from public, anon;
grant execute on function reclamar_premio(text, date) to authenticated;
