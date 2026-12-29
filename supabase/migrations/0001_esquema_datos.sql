-- Esquema de datos de la LVBP (PLAN DE TRABAJO §6.2 y §7).
-- Se aplica cuando exista el proyecto de Supabase. Los datos se cargan desde data/*.json.

create type estado_dato as enum ('borrador', 'verificado', 'cuarentena', 'publicado');
create type tema_hecho as enum ('campeones', 'equipos', 'premios', 'records', 'sucesos', 'peloteros', 'estadisticas', 'fundamentos');

create table fuentes (
  id text primary key,
  url text not null,
  titulo text not null,
  medio text not null,
  consultado date not null
);

create table hechos (
  id text primary key,
  tema tema_hecho not null,
  enunciado text not null,
  datos jsonb not null default '{}'::jsonb,
  fecha text check (fecha ~ '^\d{4}(-\d{2}-\d{2})?$'),
  estado estado_dato not null default 'borrador',
  fuente_unica boolean not null default false, -- PLAN v1.4: publicado con una sola fuente seria
  verificado_por text,
  nota_verificacion text,
  creado_en timestamptz not null default now()
);

-- Cada hecho se respalda con citas textuales de sus fuentes.
create table hecho_fuentes (
  hecho_id text not null references hechos(id) on delete cascade,
  fuente_id text not null references fuentes(id),
  cita text not null check (length(cita) >= 8),
  primary key (hecho_id, fuente_id)
);

create table preguntas (
  id text primary key,
  modo text not null check (modo in ('millonario', 'almanaque', 'quien-es', 'rosco', 'mas-o-menos')),
  nivel smallint not null check (nivel between 1 and 5),
  enunciado text not null,
  opciones jsonb not null check (jsonb_array_length(opciones) = 4),
  respuesta smallint not null check (respuesta between 0 and 3),
  estado estado_dato not null default 'borrador',
  reportes int not null default 0
);

create table pregunta_hechos (
  pregunta_id text not null references preguntas(id) on delete cascade,
  hecho_id text not null references hechos(id),
  primary key (pregunta_id, hecho_id)
);

-- Un hecho solo puede publicarse con al menos dos fuentes de dominios distintos.
create function hecho_tiene_dos_dominios(h text) returns boolean language sql stable as $$
  select count(distinct regexp_replace(split_part(split_part(f.url, '://', 2), '/', 1), '^www\.', '')) >= 2
  from hecho_fuentes hf join fuentes f on f.id = hf.fuente_id
  where hf.hecho_id = h
$$;

create function exigir_dos_fuentes() returns trigger language plpgsql as $$
begin
  if new.estado = 'publicado' and not hecho_tiene_dos_dominios(new.id) then
    raise exception 'El hecho % no puede publicarse sin dos fuentes de dominios distintos', new.id;
  end if;
  return new;
end $$;

create trigger hechos_dos_fuentes before update of estado on hechos
  for each row execute function exigir_dos_fuentes();

-- Lectura pública solo de lo publicado; escritura solo desde el servidor (service role).
alter table fuentes enable row level security;
alter table hechos enable row level security;
alter table hecho_fuentes enable row level security;
alter table preguntas enable row level security;
alter table pregunta_hechos enable row level security;

create policy "fuentes visibles" on fuentes for select using (true);
create policy "hechos publicados visibles" on hechos for select using (estado = 'publicado');
create policy "citas de hechos publicados" on hecho_fuentes for select
  using (exists (select 1 from hechos h where h.id = hecho_id and h.estado = 'publicado'));
create policy "preguntas publicadas visibles" on preguntas for select using (estado = 'publicado');
create policy "respaldo de preguntas publicadas" on pregunta_hechos for select
  using (exists (select 1 from preguntas p where p.id = pregunta_id and p.estado = 'publicado'));
