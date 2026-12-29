-- v1.24 · Endurecimiento de la base de datos (revisión del código, v1.23).
-- 1) El progreso de cada cuenta tiene un tope de tamaño: el de un jugador normal pesa menos de 1 KB, así que 8 KB sobra
--    y nadie puede llenar el almacenamiento gratuito subiendo megabytes a su propia fila.
-- 2) Todas las funciones con permisos elevados (security definer) fijan su ruta de búsqueda a "public, pg_temp":
--    es la práctica recomendada para que ningún objeto temporal pueda hacerse pasar por una tabla o función de la app.
-- Es seguro correrla más de una vez.

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'progreso_tamano') then
    alter table progreso add constraint progreso_tamano check (pg_column_size(datos) <= 8192);
  end if;
end $$;

do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as firma
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prosecdef
  loop
    execute format('alter function %s set search_path = public, pg_temp', f.firma);
  end loop;
end $$;
