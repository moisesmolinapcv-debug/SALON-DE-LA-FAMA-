-- 0012 · Un tipo de código por cuenta (PLAN v1.45, decisión de Victor).
--
-- QUÉ HACE: cambia reclamar_premio para que una cuenta no reciba dos veces el mismo código.
--   1) El historial cuenta: los "tipos" que una cuenta ya tiene se leen de sus premios anteriores. Si una cuenta
--      ganó 3 veces (2 códigos iguales y 1 distinto), cuenta como 2 tipos.
--   2) El sorteo es solo entre los tipos que la cuenta aún no tiene y que todavía tienen stock, con la misma
--      probabilidad para cada uno (20 % si faltan 5; 25 % si faltan 4; 33,3 % si faltan 3; 50 % si faltan 2;
--      100 % si falta 1). Reemplaza el reparto 40/30/30 de la v1.42.
--   3) El máximo de bonos por cuenta es la cantidad de códigos que existan en cartas_bono (hoy 5).
--   4) Respuestas nuevas, que la app ya entiende (publicar la app ANTES de correr esto):
--        {"estado":"completo","tipos_total":N}  → la cuenta ya tiene todos los tipos: no se entrega nada.
--        {"estado":"agotado_para_ti"}           → quedan bonos, pero ninguno de los que le faltan a esta cuenta.
--      "agotado" se conserva solo para cuando no queda stock de ningún código.
--   5) Crea un índice único parcial (cuenta + tipo) como cinturón de seguridad. Solo vale para premios creados
--      desde el momento en que se corre este archivo; el historial no entra.
--
-- QUÉ NO HACE: no borra, no cambia ni reordena ningún premio existente. No toca cartas_bono (el stock queda
-- igual), ni ranking, ni resultados, ni la función de soporte. Una cuenta que hoy tiene el mismo código
-- repetido sigue teniéndolo: solo cambia lo que se entregue de aquí en adelante.
--
-- CÓMO SE CORRE: Supabase → SQL Editor → New query → pegar todo → Run. Se puede correr más de una vez sin
-- error (la segunda vez no cambia nada).
--
-- CÓMO SE DESHACE: supabase/consultas/0012-revertir.sql (restaura la función de la 0008 y quita el índice).
--
-- COMPROBACIÓN: al final sale una fila. Debe decir
--   indice_creado = true · funcion_nueva = true · premios = (el mismo número que antes de correrlo)

begin;

-- 1) Cinturón de seguridad: una cuenta no puede tener dos premios del mismo tipo creados desde ahora.
--    El corte es el momento en que se corre este archivo; los premios anteriores no cuentan para el índice.
do $$
begin
  if not exists (select 1 from pg_indexes where schemaname = 'public' and indexname = 'premios_un_tipo_por_cuenta') then
    execute format(
      'create unique index premios_un_tipo_por_cuenta on public.premios (user_id, carta) where creado_en >= %L::timestamptz',
      now()::text
    );
  end if;
end $$;

-- 2) reclamar_premio: sorteo entre los tipos que la cuenta aún no tiene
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

    -- Un tipo de código por cuenta: el historial cuenta. Quien ya tiene todos los tipos no recibe más.
    select count(*) into v_tipos_total from cartas_bono;
    select count(distinct carta) into v_tipos_ganados from premios where user_id = auth.uid();
    if v_tipos_ganados >= v_tipos_total then
      return jsonb_build_object('estado', 'completo', 'tipos_total', v_tipos_total);
    end if;

    -- Sorteo con la misma probabilidad entre los tipos que la cuenta no tiene y que aún tienen stock.
    -- Si otra reclamación agota el elegido mientras se espera su bloqueo, se vuelve a sortear (máx. 3 veces).
    loop
      v_intento := v_intento + 1;
      select * into v_carta
      from cartas_bono c
      where c.disponibles > 0
        and not exists (select 1 from premios p where p.user_id = auth.uid() and p.carta = c.id)
      order by random() limit 1
      for update of c;
      exit when found or v_intento >= 3;
    end loop;

    if not found then
      -- "agotado": no queda stock de ningún código. "agotado_para_ti": queda, pero no de lo que a esta cuenta le falta.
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
revoke all on function public.reclamar_premio(text, date) from public, anon;
grant execute on function public.reclamar_premio(text, date) to authenticated;

commit;

-- COMPROBACIÓN (ver arriba qué debe decir)
select
  exists (select 1 from pg_indexes where schemaname = 'public' and indexname = 'premios_un_tipo_por_cuenta') as indice_creado,
  exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
          where n.nspname = 'public' and p.proname = 'reclamar_premio' and p.prosrc like '%agotado_para_ti%') as funcion_nueva,
  (select count(*) from public.premios) as premios;
