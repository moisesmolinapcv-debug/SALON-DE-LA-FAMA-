#!/usr/bin/env python3
"""Reemplaza las casillas del Rosco cuya respuesta ya salía en otro rosco (v1.20/1.21, Victor: que la información no se repita
entre días) por respuestas nuevas, investigadas y verificadas por separado. Lee data/lotes/verificar-*.json (lo que se propuso)
y data/lotes/verificacion-rosco-sinrep-*.json (el veredicto). Idempotente. Uso: python3 scripts/unir-roscos-sin-repetir.py"""
import json, re, unicodedata
from urllib.parse import urlparse

D = "data/"
def cargar(f): return json.load(open(D + f))
def guardar(f, x): json.dump(x, open(D + f, "w"), ensure_ascii=False, indent=2); open(D + f, "a").write("\n")
def norm(s): return re.sub(r"\s+", " ", "".join(c for c in unicodedata.normalize("NFD", s.lower()) if unicodedata.category(c) != "Mn")).strip()
def dominio(url): return ".".join(urlparse(url).hostname.removeprefix("www.").split(".")[-2:])

# Casillas que se quitan del rosco (la letra se salta): su único reemplazo verificado se apoyaba en un juego ya usado en el mismo rosco
QUITAR = {("R202", "S")}
# Ajustes de variantes aceptadas decididos al revisar (quitar demasiado cortas o ambiguas, añadir las que faltan)
ACEPTADAS = {
    ("R203", "L"): dict(quitar=["LA"]),
    ("R203", "U"): dict(poner=["Carrera sucia"]),
    ("R204", "T"): dict(quitar=["Tag"]),
    ("R206", "F"): dict(quitar=["Alou"]),
}

fuentes = cargar("fuentes.json"); hechos = cargar("hechos.json"); roscos = cargar("contenido/rosco.json")
ids_f = {f["id"] for f in fuentes}; ids_h = {h["id"] for h in hechos}

# 1) Casillas verificadas (la última verificación de cada casilla manda; "2RD" corrige las que quedaron en cuarentena y
#    "E" (v1.22, Victor) cambia respuestas en inglés difíciles por otras más digeribles para el aficionado venezolano)
final = {}
for nombre in ["R201", "R202", "R203", "R204", "R205", "R206", "2RD", "E"]:
    prop = {p["casilla"]: p for p in cargar(f"lotes/verificar-{nombre}.json")}
    for v in cargar(f"lotes/verificacion-rosco-sinrep-{nombre}.json"):
        if v["estado"] != "verificado": final.pop(v["casilla"], None) if nombre not in ("2RD", "E") else None; continue
        p = dict(prop[v["casilla"]]); p["verificacion"] = v.get("nota", ""); p["pista_final"] = v.get("pista_corregida") or p["clue"]
        final[v["casilla"]] = p
# una casilla en cuarentena de su lote y reemplazada por 2RD queda con la de 2RD (se procesa al final)
for k in QUITAR: final.pop(f"{k[0]}|{k[1]}", None)

# 2) Que ninguna respuesta nueva ni variante choque con otra del banco
resto = {}
for r in roscos:
    for l in r["letras"]:
        if f"{r['id']}|{l['letter']}" in final: continue
        for a in [l["answer"], *l["accepted"]]: resto.setdefault(norm(a), []).append(r["id"])
vistas = {}
for k, p in final.items():
    for n in {norm(a) for a in [p["answer"], *p["accepted"]]}:
        assert n not in resto, f"{k}: «{n}» ya existe en otro rosco"
        assert n not in vistas, f"{k}: «{n}» choca con {vistas[n]}"
        vistas[n] = k

# 3) Alta de hechos y fuentes usados, y reemplazo de las casillas
fuente_url = {}
for k, p in final.items():
    for f in p["fuentes"]: fuente_url[f["id"]] = f
usados = {h for p in final.values() for hh in p["hechos"] for h in [hh["id"]]}
nuevos_h = 0
for k, p in final.items():
    for h in p["hechos"]:
        if h["id"] in ids_h: continue
        h = dict(h); h["estado"] = "publicado"
        dominios = {dominio(fuente_url[r["fuente"]]["url"]) for r in h["fuentes"]}
        if len(dominios) < 2: h["fuente_unica"] = True
        h["verificacion"] = {"por": "verificador-rosco-sinrep", "nota": p["verificacion"]}
        h["origen"] = "rosco-sin-repetir"
        hechos.append(h); ids_h.add(h["id"]); nuevos_h += 1
        for r in h["fuentes"]:
            if r["fuente"] not in ids_f: fuentes.append(fuente_url[r["fuente"]]); ids_f.add(r["fuente"])

for r in roscos:
    letras = []
    for l in r["letras"]:
        k = f"{r['id']}|{l['letter']}"
        if (r["id"], l["letter"]) in QUITAR: continue
        if k in final:
            p = final[k]; e = ACEPTADAS.get((r["id"], l["letter"]), {})
            acc = [a for a in p["accepted"] if a not in e.get("quitar", [])] + [a for a in e.get("poner", []) if a not in p["accepted"]]
            l = {"letter": l["letter"], "kind": p["kind"], "clue": p["pista_final"], "answer": p["answer"], "accepted": acc, "hechos": [h["id"] for h in p["hechos"]]}
        letras.append(l)
    r["letras"] = letras

# 4) Comprobación final: ninguna respuesta se repite entre roscos
vistos = {}
for r in roscos:
    for l in r["letras"]:
        n = norm(l["answer"])
        assert n not in vistos, f"{r['id']}|{l['letter']} «{l['answer']}» repetida con {vistos[n]}"
        vistos[n] = f"{r['id']}|{l['letter']}"
hechos_ok = {h["id"] for h in hechos if h["estado"] in ("verificado", "publicado")}
for r in roscos:
    for l in r["letras"]: assert all(h in hechos_ok for h in l.get("hechos", [])), (r["id"], l["letter"])

guardar("fuentes.json", fuentes); guardar("hechos.json", hechos); guardar("contenido/rosco.json", roscos)
print("casillas reemplazadas", len(final), "hechos nuevos", nuevos_h, "respuestas distintas", len(vistos))
