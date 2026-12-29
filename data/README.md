# Datos de la LVBP (PLAN DE TRABAJO §7)

Toda la información que llega al juego vive aquí, en archivos JSON versionados. Cuando existan las cuentas de Supabase, estos archivos se cargan con `supabase/migrations/` y un script de importación.

## Reglas (no negociables)

1. Prohibido usar la memoria de un modelo como fuente. Cada hecho necesita **al menos una fuente seria** (diario deportivo, Wikipedia, MLB.com, sitio oficial…) con cita literal; se prefieren dos de dominios distintos. Si solo hay una, el hecho lleva `"fuente_unica": true` (PLAN v1.4).
2. Cada fuente lleva la **cita textual** que respalda el hecho.
3. Si las fuentes se contradicen, la cita no respalda el dato exacto o el dato es dudoso, el hecho va a `cuarentena` y no entra al juego. No valen Grokipedia, ClubEnsayos, TheSportsDB, blogs, redes ni foros.
4. Solo los hechos `publicado` alimentan preguntas `publicado`.
5. `npm run datos:validar` debe pasar antes de cualquier entrega.

## Archivos

### `fuentes.json`
```json
{ "id": "F0001", "url": "https://…", "titulo": "Título de la página", "medio": "MLB.com", "consultado": "2026-10-15" }
```

### `hechos.json`
```json
{
  "id": "H0001",
  "tema": "campeones | equipos | premios | records | sucesos",
  "enunciado": "Navegantes del Magallanes ganó la temporada 2021-2022 de la LVBP.",
  "datos": { "temporada": "2021-2022", "campeon": "Navegantes del Magallanes" },
  "fecha": "2022-01-26",
  "fuentes": [
    { "fuente": "F0001", "cita": "se consagró campeón de la temporada 2021-2022 de la Liga Venezolana de Béisbol Profesional" },
    { "fuente": "F0002", "cita": "…" }
  ],
  "estado": "borrador | verificado | cuarentena | publicado",
  "verificacion": { "por": "verificador", "nota": "Ambas citas confirmadas al reabrir las URL." }
}
```
`fecha` (AAAA-MM-DD, o AAAA) solo cuando el hecho trae una fecha verificada; la usa El Almanaque.

### `preguntas.json`
```json
{
  "id": "P0001",
  "modo": "millonario",
  "nivel": 1,
  "enunciado": "¿Qué equipo ganó la temporada 2021-2022 de la LVBP?",
  "opciones": ["Caribes de Anzoátegui", "Navegantes del Magallanes", "Tigres de Aragua", "Leones del Caracas"],
  "respuesta": 1,
  "hechos": ["H0001"],
  "estado": "publicado"
}
```
- `nivel` de 1 (fácil) a 5 (muy difícil).
- Las opciones incorrectas deben ser **inequívocamente falsas** según los hechos citados.
- El enunciado no puede afirmar nada que no esté en los hechos citados.
