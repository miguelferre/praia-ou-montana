#!/usr/bin/env python3
"""Observaciones diarias de MeteoGalicia para evaluar el consejo (docs/EVAL.md).

Baja la lista de estaciones y sus datos diarios (sin clave), empareja cada destino
del catálogo con su estación y escribe data/eval/observations.json.

Uso:
    python scripts/eval/fetch_observations.py [--desde 2026-06-24] [--hasta 2026-12-24]
"""

from __future__ import annotations

import argparse
import json
import math
import urllib.request
from datetime import date, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CATALOG = ROOT / "public" / "data" / "catalog"
OUT = ROOT / "data" / "eval" / "observations.json"

API = "https://servizos.meteogalicia.gal/mgrss/observacion"
PARAMS = {"TA_MAX_1.5m": "tmax", "PP_SUM_1.5m": "pp", "INS_RATIO_1.5m": "ins"}
VALID = (1, 5)  # códigos de validación aceptados
MAX_KM = 15.0
MAX_ALT_PLAYA = 200.0


def get_json(url: str) -> dict:
    with urllib.request.urlopen(url, timeout=180) as resp:  # noqa: S310 (URL fija, https)
        return json.loads(resp.read().decode("utf-8", errors="replace"))


def km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Distancia aproximada en km (plana, suficiente a escala de Galicia)."""
    return 111.0 * math.hypot(lat1 - lat2, (lon1 - lon2) * math.cos(math.radians(lat1)))


def nearest(lat: float, lon: float, stations: list[dict], max_alt: float | None) -> dict | None:
    best: tuple[float, dict] | None = None
    for s in stations:
        if max_alt is not None and s["altitude"] > max_alt:
            continue
        d = km(lat, lon, s["lat"], s["lon"])
        if d <= MAX_KM and (best is None or d < best[0]):
            best = (d, s)
    if best is None:
        return None
    return {"station": best[1]["idEstacion"], "km": round(best[0], 1)}


def month_chunks(start: date, end: date) -> list[tuple[date, date]]:
    out = []
    cur = start
    while cur <= end:
        nxt = min(end, (cur.replace(day=1) + timedelta(days=32)).replace(day=1) - timedelta(days=1))
        out.append((cur, nxt))
        cur = nxt + timedelta(days=1)
    return out


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--desde", default="2026-06-24")
    ap.add_argument("--hasta", default="2026-12-24")
    args = ap.parse_args()
    start, end = date.fromisoformat(args.desde), date.fromisoformat(args.hasta)

    stations = get_json(f"{API}/listaEstacionsMeteo.action")["listaEstacionsMeteo"]
    playas = json.loads((CATALOG / "playas.json").read_text(encoding="utf-8"))
    rutas = json.loads((CATALOG / "rutas.json").read_text(encoding="utf-8"))

    # Playas: una previsión por concello (punto = primera playa del concello).
    rep: dict[str, dict] = {}
    for p in playas:
        rep.setdefault(p["concello"], p)
    concello_pair = {
        c: nearest(p["lat"], p["lon"], stations, MAX_ALT_PLAYA) for c, p in rep.items()
    }
    pairs: dict[str, dict] = {}
    for p in playas:
        pair = concello_pair[p["concello"]]
        if pair:
            pairs[p["id"]] = pair
    for r in rutas:
        pair = nearest(r["latInicio"], r["lonInicio"], stations, None)
        if pair:
            pairs[r["id"]] = pair

    wanted = {v["station"] for v in pairs.values()}
    obs: dict[str, dict[str, dict[str, float]]] = {}
    for a, b in month_chunks(start, end):
        url = (
            f"{API}/datosDiariosEstacionsMeteo.action"
            f"?dataIni={a.strftime('%d/%m/%Y')}&dataFin={b.strftime('%d/%m/%Y')}"
        )
        data = get_json(url)
        days = data.get("listDatosDiarios", [])
        print(f"  {a} a {b}: {len(days)} días")
        for day in days:
            fecha = day["data"][:10]
            for s in day["listaEstacions"]:
                sid = s["idEstacion"]
                if sid not in wanted:
                    continue
                row: dict[str, float] = {}
                for m in s["listaMedidas"]:
                    key = PARAMS.get(m["codigoParametro"])
                    if key and m["valor"] != -9999 and m["lnCodigoValidacion"] in VALID:
                        row[key] = m["valor"]
                if row:
                    obs.setdefault(str(sid), {})[fecha] = row

    OUT.parent.mkdir(parents=True, exist_ok=True)
    payload = {
        "fuente": "MeteoGalicia, datos diarios de estaciones (servizos.meteogalicia.gal/mgrss)",
        "desde": args.desde,
        "hasta": args.hasta,
        "estaciones": {
            str(s["idEstacion"]): {
                "nombre": s["estacion"],
                "lat": s["lat"],
                "lon": s["lon"],
                "alt": s["altitude"],
            }
            for s in stations
            if s["idEstacion"] in wanted
        },
        "pares": pairs,
        "obs": obs,
    }
    OUT.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    n_playas = sum(1 for p in playas if p["id"] in pairs)
    n_rutas = sum(1 for r in rutas if r["id"] in pairs)
    print(
        f"OK: {len(wanted)} estaciones; playas con estación {n_playas}/{len(playas)}; "
        f"rutas {n_rutas}/{len(rutas)}; concellos "
        f"{sum(1 for v in concello_pair.values() if v)}/{len(concello_pair)} -> {OUT}"
    )


if __name__ == "__main__":
    main()
