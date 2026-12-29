# Salón de la Fama

La trivia de la pelota venezolana. App web instalable (PWA), pensada primero para teléfonos.

**Fuente única de verdad:** [`PLAN_DE_TRABAJO.md`](./PLAN_DE_TRABAJO.md). Todo cambio se compara contra ese plan.

## Cómo correrlo en tu computadora

Necesitas [Node.js 22](https://nodejs.org) o superior.

```bash
npm install
npm run dev
```

Abre http://localhost:3000. Para verlo en tu teléfono, conéctalo a la misma red wifi y abre `http://<IP-de-tu-computadora>:3000`.

## Comandos

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo |
| `npm run build` | Compila para producción |
| `npm run start` | Sirve la versión compilada |
| `npm run lint` | Revisa el estilo del código |
| `npm run typecheck` | Revisa los tipos de TypeScript |
| `npm test` | Pruebas de lógica (Vitest) |
| `npm run test:e2e` | Pruebas en 5 tamaños de pantalla (Playwright); requiere `npm run build` antes |

## Estructura

```
src/app/            Pantallas (inicio, juego, salas, ranking, colección, perfil)
src/components/     Piezas del sistema de diseño (cartas, placas, navegación)
src/lib/            Lógica: modos, reto diario, puntuación, sonido
tests/unit/         Pruebas de lógica
tests/e2e/          Pruebas de pantallas en teléfonos, tableta y computadora
public/brand/       Logo y título oficiales optimizados
LOGOS/              Piezas originales de la marca
```

## Estado

- F0 Cimientos: listo, sin despliegue público hasta tener cuentas de Vercel y Supabase.
- F1 Diseño: prototipo listo para aprobación. Las preguntas actuales son de muestra (reglas generales del beisbol); el contenido de la LVBP llega en F2.
