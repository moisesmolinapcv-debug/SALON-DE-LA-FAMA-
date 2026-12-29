# Instrucciones para agentes

1. Lee `PLAN_DE_TRABAJO.md` antes de cualquier tarea. Es la única fuente de verdad: no agregues ni quites nada que el plan no diga.
2. Si algo es ambiguo o falta, detente y consulta. No rellenes huecos con suposiciones.
3. Ningún dato de la LVBP entra al juego sin al menos una fuente seria con cita literal, revisada por el Master; se prefieren dos que coincidan y los de fuente única llevan la marca `fuente_unica` (PLAN v1.4 §7.3, decisión de Victor del 16/10/2026).
4. Sin logos oficiales de la liga ni de los equipos, ni imágenes con derechos de terceros (PLAN §5.4).
5. Antes de entregar: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` y `npm run test:e2e` en verde.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
