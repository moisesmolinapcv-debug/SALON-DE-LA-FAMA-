-- v1.42 · Transición definitiva a producción: bonos reales de Parley.com.ve,
-- inventario atómico de 100 unidades por código y trazabilidad/soporte por ID.
-- Se pega completo en Supabase → SQL Editor → New query → Run.

-- 1) Ajuste a la tabla cartas_bono: columnas de inventario y datos oficiales
alter table cartas_bono add column if not exists disponibles integer not null default 100 check (disponibles >= 0);
alter table cartas_bono add column if not exists otorgados integer not null default 0 check (otorgados >= 0);

-- Actualizar los 5 registros oficiales con sus porcentajes, códigos e inventario inicial
insert into cartas_bono (id, porcentaje, codigo, disponibles, otorgados) values
  (1, 10, 'HITPARLEY', 100, 0),
  (2, 10, 'DOBLEPARLEY', 100, 0),
  (3, 10, 'JONRON', 100, 0),
  (4, 15, 'GRANDSLAM', 100, 0),
  (5, 20, 'TRIPLE', 100, 0)
on conflict (id) do update set
  porcentaje = excluded.porcentaje,
  codigo = excluded.codigo,
  disponibles = excluded.disponibles,
  otorgados = excluded.otorgados;

-- 2) Ajuste a la tabla premios: guardar código y porcentaje inmutables para soporte
alter table premios add column if not exists codigo text;
alter table premios add column if not exists porcentaje integer;

update premios p
set codigo = c.codigo, porcentaje = c.porcentaje
from cartas_bono c
where p.carta = c.id and p.codigo is null;

-- Calibración de umbrales para ganar (v1.43, decisión de Victor)
update umbrales set minimo = 7 where modo = 'almanaque';
update umbrales set minimo = 11 where modo = 'rosco';
update umbrales set minimo = 3 where modo = 'mas-o-menos';

-- 3) Función reclamar_premio con sorteo ponderado de primera edición y descuento atómico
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

-- 4) Función administrativa de soporte: consultar bono por ID corto (P-XXXXXXXX) o UUID
create or replace function soporte_consultar_bono(p_identificador text)
returns table (
  premio_id uuid,
  id_corto text,
  user_id uuid,
  alias text,
  email text,
  dia date,
  modo text,
  carta smallint,
  porcentaje integer,
  codigo text,
  creado_en timestamptz
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_limpio text := trim(upper(p_identificador));
  v_uuid uuid := null;
begin
  if v_limpio like 'P-%' then
    v_limpio := substring(v_limpio from 3);
  end if;

  if p_identificador ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    v_uuid := p_identificador::uuid;
  end if;

  return query
  select
    p.id as premio_id,
    'P-' || upper(substring(replace(p.id::text, '-', '') from 1 for 8)) as id_corto,
    p.user_id,
    coalesce(pf.alias, 'Sin alias') as alias,
    coalesce(u.email::text, 'Sin correo') as email,
    p.dia,
    p.modo,
    p.carta,
    coalesce(p.porcentaje, c.porcentaje) as porcentaje,
    coalesce(p.codigo, c.codigo) as codigo,
    p.creado_en
  from premios p
  left join auth.users u on u.id = p.user_id
  left join perfiles pf on pf.id = p.user_id
  left join cartas_bono c on c.id = p.carta
  where (v_uuid is not null and p.id = v_uuid)
     or upper(replace(p.id::text, '-', '')) like (v_limpio || '%')
  order by p.creado_en desc;
end;
$$;
revoke all on function soporte_consultar_bono(text) from public, anon;
grant execute on function soporte_consultar_bono(text) to authenticated;
