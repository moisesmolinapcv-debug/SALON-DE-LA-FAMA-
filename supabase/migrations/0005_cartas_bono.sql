-- Cartas del bono (PLAN v1.13): al ganar por primera vez en el día se saca un sobre y sale, al azar y
-- con la misma probabilidad, una de 5 cartas. Cada carta es un bono distinto (10, 15, 20, 25 o 30 %).
-- Se pega completo en Supabase → SQL Editor → New query → Run. Se puede ejecutar una sola vez.
-- Los códigos de abajo son de SIMULACRO: cuando Parley entregue los reales se cambian con un UPDATE
-- (update cartas_bono set codigo = '...' where id = 1;) sin publicar la app de nuevo.

create table cartas_bono (
  id smallint primary key check (id between 1 and 5),
  porcentaje integer not null check (porcentaje > 0),
  codigo text not null
);
insert into cartas_bono (id, porcentaje, codigo) values
  (1, 10, 'SIMULACRO-10'),
  (2, 15, 'SIMULACRO-15'),
  (3, 20, 'SIMULACRO-20'),
  (4, 25, 'SIMULACRO-25'),
  (5, 30, 'SIMULACRO-30');
-- Sin política de lectura: los códigos solo salen por reclamar_premio(), a quien ganó.
alter table cartas_bono enable row level security;

alter table premios add column carta smallint references cartas_bono (id);
update premios set carta = 1 + floor(random() * 5)::int where carta is null;
alter table premios alter column carta set not null;

create or replace function reclamar_premio(p_modo text, p_dia date)
returns jsonb
language plpgsql
security definer
set search_path = public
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
  return jsonb_build_object('estado', 'ya_tenia_otro', 'modo', existente.modo, 'premio', existente.id);
end;
$$;
revoke all on function reclamar_premio(text, date) from public, anon;
grant execute on function reclamar_premio(text, date) to authenticated;
