#!/usr/bin/env python3
"""Une la ampliación a 15 días (lotes ampliacion15-*) a data/ tras la verificación y la revisión del Master.
Idempotente: omite ids que ya estén. Uso: python3 scripts/unir-ampliacion15.py"""
import json, copy

D = "data/"
def cargar(f): return json.load(open(D + f))
def guardar(f, x): json.dump(x, open(D + f, "w"), ensure_ascii=False, indent=2); open(D + f, "a").write("\n")

fuentes = cargar("fuentes.json"); hechos = cargar("hechos.json"); preguntas = cargar("preguntas.json")
c_alm = cargar("contenido/almanaque.json"); c_ros = cargar("contenido/rosco.json")
ids_f = {x["id"] for x in fuentes}; ids_h = {x["id"] for x in hechos}

# ── Decisiones del Master ────────────────────────────────────────────────────
ALM_FUERA = {"A206", "A209", "A214", "A216", "A218", "A220"}  # prescindibles, año repetido o dato deducido
ALM_TEXTO = {
    "A204": "¿En qué año fue el jardinero estadounidense Bill Taylor, del Magallanes, el primer pelotero en conectar tres jonrones en un juego de la LVBP, en un 10-2 sobre el Caracas?",
    "A211": "¿En qué año conectó el antesalista estadounidense Larry Parrish, de los Tigres de Aragua, tres jonrones en un juego de la LVBP, en un 7-4 sobre el Magallanes?",
}
ALM_FECHA = {"A229": "2019"}  # el día se dedujo de «martes»: solo se publica el año

MIL_FUERA = {"P2014", "P2015"}
MIL_CAMBIOS = {
    "P2002": {"opciones": ["Gavilanes", "Patriotas de Venezuela", "Sabios del Vargas", "Leones del Caracas"], "respuesta": 0},
    "P2005": {"opciones": ["Alejandro Hernández", "Lázaro Salazar", "Pompeyo Davalillo", "José Antonio Casanova"], "respuesta": 3},
    "P2016": {"opciones": ["Cardenales de Lara", "Navegantes del Magallanes", "Tigres de Aragua", "Petroleros de Cabimas"], "respuesta": 3},
    "P2018": {"enunciado": "¿En qué año fue inaugurado, con el nombre de Estadio Guatamare, el estadio de Porlamar hoy llamado Estadio Nueva Esparta?"},
}

ROS_QUITAR_LETRA = {("R204", "E"), ("R204", "Y"), ("R204", "R"), ("R206", "X")}
# (rosco, letra) -> cambios: quitar accepted, añadir accepted, pista nueva, hechos a añadir
ROS = {
 ("R201","N"): dict(quitar=["Romero"]),
 ("R201","V"): dict(quitar=["Víctor Davalillo","Victor Davalillo","Davalillo"], hechos=["H0209"]),
 ("R201","W"): dict(quitar=["Álvarez","Alvarez"]),
 ("R201","X"): dict(quitar=["Cabrera"]),
 ("R202","G"): dict(quitar=["Hernández","Hernandez"], hechos=["H0151"]),
 ("R202","L"): dict(poner=["Lineazo","Lineazos"]),
 ("R202","P"): dict(pista="Empieza por P: Apellido del lanzador derecho nacido en Cumaná que debutó en la LVBP en 1960-61 con los Indios de Oriente y es tercero en victorias de por vida, con 84 (hasta la temporada 2025-26)."),
 ("R202","Y"): dict(quitar=["Gómez","Gomez"]),
 ("R203","D"): dict(quitar=["Vitico"]),
 ("R203","E"): dict(quitar=["Chávez","Chavez"]),
 ("R203","H"): dict(quitar=["Hernán","Hernan"]),
 ("R203","O"): dict(quitar=["Morales"]),
 ("R203","W"): dict(quitar=["Romero","Wilfredo","Willie"]),
 ("R204","C"): dict(poner=["Campo interior"]),
 ("R204","K"): dict(quitar=["Rojos de Cincinnati"]),
 ("R204","M"): dict(quitar=["Cabrera","Miguel"]),
 ("R204","O"): dict(quitar=["Orden"]),
 ("R204","X"): dict(quitar=["Álvarez","Alvarez"]),
 ("R205","I"): dict(quitar=["Oriente"]),
 ("R205","J"): dict(quitar=["Completo"], pista="Empieza por J: Hazaña de un pitcher que lanza de principio a fin para su equipo, sin importar cuánto dure."),
 ("R205","O"): dict(quitar=["Rosario"]),
 ("R205","V"): dict(pista="Empieza por V: Campocorto nacido en Caracas que inició su carrera de beisbolista con los Leones del Caracas."),
 ("R206","A"): dict(pista="Empieza por A: Antiguo propietario de los Cardenales de Lara, cuyo nombre lleva desde 1991 el estadio de Barquisimeto donde juega el equipo."),
 ("R206","J"): dict(quitar=["Rondón","Rondon"]),
 ("R206","K"): dict(quitar=["Reglas Knickerbocker"]),
 ("R206","M"): dict(quitar=["Sánchez","Sanchez"]),
 ("R206","P"): dict(pista="Empieza por P: Se le anota a un receptor que no logra retener un lanzamiento que, a juicio del anotador oficial, debió retener y, como resultado, avanza al menos un corredor."),
 ("R206","R"): dict(pista="Empieza por R: Fase de la LVBP 2025-2026 tras la cual Caribes y Navegantes, con marca de 10-6, disputaron la final."),
 ("R206","W"): dict(quitar=["Wild"], pista="Empieza por W: Se le carga a un pitcher cuando su lanzamiento es tan errático que el receptor no puede controlarlo y, como resultado, avanzan corredores."),
}

def dominio(url):
    from urllib.parse import urlparse
    return ".".join(urlparse(url).hostname.removeprefix("www.").split(".")[-2:])

def veredictos(nombre):
    return {v["id"]: v for v in json.load(open(D + f"lotes/verificacion-amp15-{nombre}.json"))}

def integrar(nombre, usados):
    """Devuelve hechos y fuentes verificados del lote; los hechos usados por el contenido quedan 'publicado'."""
    lote = json.load(open(D + f"lotes/ampliacion15-{nombre}.json")); ver = veredictos(nombre)
    fuente_por_id = {f["id"]: f for f in lote["fuentes"]}; necesarias = set(); nuevos = []
    for h in lote["hechos"]:
        v = ver.get(h["id"])
        if h["estado"] == "cuarentena" or not v or v["estado"] != "verificado": continue
        h = copy.deepcopy(h)
        validas = set(v.get("fuentes_validas") or [r["fuente"] for r in h["fuentes"]])
        h["fuentes"] = [r for r in h["fuentes"] if r["fuente"] in validas]
        for f, cita in (v.get("cita_nueva") or {}).items():
            for r in h["fuentes"]:
                if r["fuente"] == f: r["cita"] = cita
        if v.get("enunciado_corregido"): h["enunciado"] = v["enunciado_corregido"]
        if v.get("fecha_corregida"): h["fecha"] = v["fecha_corregida"]
        dominios = {dominio(fuente_por_id[r["fuente"]]["url"]) for r in h["fuentes"]}
        if len(dominios) < 2: h["fuente_unica"] = True
        else: h.pop("fuente_unica", None)
        h["estado"] = "publicado" if h["id"] in usados else "verificado"
        h["verificacion"] = {"por": "verificador-amp15", "nota": v.get("nota", "")}
        h["origen"] = f"amp15-{nombre}"
        necesarias |= {r["fuente"] for r in h["fuentes"]}; nuevos.append(h)
    return lote, nuevos, [fuente_por_id[i] for i in sorted(necesarias) if i in fuente_por_id]

def alta(nuevos, nf):
    global fuentes, hechos
    for f in nf:
        if f["id"] not in ids_f: fuentes.append(f); ids_f.add(f["id"])
    for h in nuevos:
        if h["id"] not in ids_h: hechos.append(h); ids_h.add(h["id"])

# Almanaque
lote = json.load(open(D + "lotes/ampliacion15-almanaque.json"))
cont = [c for c in lote["contenido"] if c["id"] not in ALM_FUERA]
for c in cont:
    c["enunciado"] = ALM_TEXTO.get(c["id"], c["enunciado"]); c["fecha"] = ALM_FECHA.get(c["id"], c["fecha"]); c["estado"] = "publicado"
_, nuevos, nf = integrar("almanaque", {h for c in cont for h in c["hechos"]}); alta(nuevos, nf)
tengo = {c["id"] for c in c_alm}; c_alm += [c for c in cont if c["id"] not in tengo]

# Millonario nivel 5
lote = json.load(open(D + "lotes/ampliacion15-millonario.json"))
cont = []
for p in lote["contenido"]:
    if p["id"] in MIL_FUERA: continue
    p = {**p, **MIL_CAMBIOS.get(p["id"], {})}; p["estado"] = "publicado"; cont.append(p)
usados = {h for p in cont for h in p["hechos"]}
_, nuevos, nf = integrar("millonario", usados); alta(nuevos, nf)
hechos_ok = {h["id"] for h in hechos if h["estado"] in ("verificado", "publicado")}
for p in cont: assert all(h in hechos_ok for h in p["hechos"]), p["id"]
tengo = {p["id"] for p in preguntas}; preguntas += [p for p in cont if p["id"] not in tengo]

# Millonario nivel 1 (P2103 queda fuera: su único hecho nuevo, XNH001, no se verificó)
lote = json.load(open(D + "lotes/ampliacion15-millonario-n1.json"))
cont = [{**p, "estado": "publicado"} for p in lote["contenido"] if p["id"] != "P2103"]
hechos_ok = {h["id"] for h in hechos if h["estado"] in ("verificado", "publicado")}
for p in cont: assert all(h in hechos_ok for h in p["hechos"]), p["id"]
tengo = {p["id"] for p in preguntas}; preguntas += [p for p in cont if p["id"] not in tengo]

# Rosco
lote = json.load(open(D + "lotes/ampliacion15-rosco.json"))
cont = []
for r in lote["contenido"]:
    r = copy.deepcopy(r); letras = []
    for l in r["letras"]:
        if (r["id"], l["letter"]) in ROS_QUITAR_LETRA: continue
        e = ROS.get((r["id"], l["letter"]), {})
        l["accepted"] = [a for a in l["accepted"] if a not in e.get("quitar", [])] + [a for a in e.get("poner", []) if a not in l["accepted"]]
        if "pista" in e: l["clue"] = e["pista"]
        l["hechos"] = l["hechos"] + [h for h in e.get("hechos", []) if h not in l["hechos"]]
        letras.append(l)
    r["letras"] = letras; r["estado"] = "publicado"; cont.append(r)
usados = {h for r in cont for l in r["letras"] for h in l["hechos"]}
_, nuevos, nf = integrar("rosco", usados); alta(nuevos, nf)
hechos_ok = {h["id"] for h in hechos if h["estado"] in ("verificado", "publicado")}
for r in cont:
    for l in r["letras"]: assert all(h in hechos_ok for h in l["hechos"]), (r["id"], l["letter"])
tengo = {r["id"] for r in c_ros}; c_ros += [r for r in cont if r["id"] not in tengo]

guardar("fuentes.json", fuentes); guardar("hechos.json", hechos); guardar("preguntas.json", preguntas)
guardar("contenido/almanaque.json", c_alm); guardar("contenido/rosco.json", c_ros)
print("almanaque", len(c_alm), "rosco", len(c_ros), "preguntas", len(preguntas), "hechos", len(hechos), "fuentes", len(fuentes))
