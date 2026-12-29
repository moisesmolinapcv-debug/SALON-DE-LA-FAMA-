-- 0009 · Corrección de seguridad urgente (PLAN_DASHBOARD.md §4.3, fase P0). Aprobada el 24/10/2026.
--
-- QUÉ HACE: le quita a los jugadores (y a cualquier visitante) el permiso de ejecutar
-- soporte_consultar_bono. Hoy cualquier jugador con sesión puede llamarla y, con un texto vacío,
-- ver todos los premios con correo, alias y código de cada ganador.
--
-- QUÉ NO HACE: no toca ninguna tabla, ninguna fila ni ningún dato de los jugadores. No borra la
-- función: se sigue pudiendo usar desde este SQL Editor. No cambia nada del juego: el juego no
-- usa esta función (revisado en todo el proyecto el 24/10/2026; solo usa reclamar_premio,
-- enviar_resultado y las de ligas y ranking).
--
-- CÓMO SE CORRE: Supabase → SQL Editor → New query → pegar todo → Run. Se puede correr más de
-- una vez sin problema.
--
-- CÓMO SE DESHACE (no debería hacer falta):
--   grant execute on function public.soporte_consultar_bono(text) to authenticated;

begin;

revoke execute on function public.soporte_consultar_bono(text) from public, anon, authenticated;

commit;

-- COMPROBACIÓN: el resultado debe ser una sola fila con
--   jugadores_pueden_usarla = false · visitantes_pueden_usarla = false
--   juego_puede_reclamar_bono = true  · juego_puede_enviar_resultado = true
select
  bool_or(p.proname = 'soporte_consultar_bono' and has_function_privilege('authenticated', p.oid, 'execute')) as jugadores_pueden_usarla,
  bool_or(p.proname = 'soporte_consultar_bono' and has_function_privilege('anon', p.oid, 'execute')) as visitantes_pueden_usarla,
  bool_or(p.proname = 'reclamar_premio' and has_function_privilege('authenticated', p.oid, 'execute')) as juego_puede_reclamar_bono,
  bool_or(p.proname = 'enviar_resultado' and has_function_privilege('authenticated', p.oid, 'execute')) as juego_puede_enviar_resultado
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in ('soporte_consultar_bono', 'reclamar_premio', 'enviar_resultado');
