#!/usr/bin/env python3
"""Ingesta diaria de predicción (Open-Meteo, sin API key).

Lee el catálogo (public/data/catalog/*.json), pide a Open-Meteo la predicción
atmosférica de hoy y de mañana para todas las playas y rutas y la marina para las
playas, y escribe:

- public/data/forecast/latest.json — la de hoy (lo que sirve la web).
- public/data/forecast/next.json — la de mañana. La web la usa a primera hora, mientras
  la ingesta del día no ha corrido: así nunca enseña la previsión de ayer como si
  fuese de hoy, aunque GitHub lance el cron con horas de retraso.
- data/forecast-summary/YYYY-MM-DD.json — resumen fechado de la de hoy: los campos que
  puntúan, sin mareas. Es lo que lee la evaluación (docs/EVAL.md) y se conserva siempre.
- data/forecast-archive/YYYY-MM-DD.json — copia completa de la de hoy. Está preparado
  el borrado de las de más de 30 días cuando su resumen las reproduce
  (forecast_summary.py), pero apagado: ver PRUNE_OLD_COPIES. Las dos carpetas viven
  fuera de public/ y no se publican.

Es la única fuente meteo del MVP (v0). En v1 se añaden MeteoGalicia y AEMET con
sus keys, manteniendo Open-Meteo como fallback (ver docs/DATA.md).

Uso:
    python scripts/ingest/fetch_forecast.py
"""

from __future__ import annotations

import json
import sys
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

from common import chunks, make_session
from forecast_summary import SUMMARY, backfill, prune, write_summary

ROOT = Path(__file__).resolve().parents[2]
CATALOG = ROOT / "public" / "data" / "catalog"
OUT = ROOT / "public" / "data" / "forecast"
ARCHIVE = ROOT / "data" / "forecast-archive"
DAYS = 2  # hoy y mañana
# Borrado de las copias completas de más de 30 días. Apagado hasta que Miguel lo
# confirme (2026-12-26): con False la ingesta solo dice cuántas borraría.
PRUNE_OLD_COPIES = False

FORECAST_URL = "https://api.open-meteo.com/v1/forecast"
MARINE_URL = "https://marine-api.open-meteo.com/v1/marine"
TZ = "Europe/Madrid"
CHUNK = 100  # Open-Meteo admite varias coords por llamada, pero la URL no puede ser infinita

SESSION = make_session()


def _as_list(data: dict | list) -> list:
    """Open-Meteo devuelve un objeto si hay una sola localización y una lista si hay varias."""
    return data if isinstance(data, list) else [data]


def _day_slice(values: list, day: int) -> list:
    """Las 24 horas del día `day` (0 = hoy) de una serie horaria de varios días."""
    return values[24 * day : 24 * (day + 1)]


def _daytime_mean(values: list[float | None]) -> float:
    """Media de las horas de día (09–20) ignorando nulos."""
    window = [v for i, v in enumerate(values) if 9 <= i <= 20 and v is not None]
    return round(sum(window) / len(window), 1) if window else 0.0


def _parabolic_offset(y0: float, y1: float, y2: float) -> float:
    """Posición (en horas, −0.5..0.5) del vértice de la parábola por 3 puntos
    horarios, para refinar la hora del extremo más allá de la rejilla horaria."""
    denom = y0 - 2 * y1 + y2
    if denom == 0:
        return 0.0
    return max(-0.5, min(0.5, 0.5 * (y0 - y2) / denom))


def extract_tides(times: list[str], levels: list[float | None], offset_s: int) -> list[dict]:
    """Pleamares y bajamares como extremos locales de la curva de nivel del mar
    (`sea_level_height_msl`). Hora refinada por interpolación parabólica; la altura
    se omite (Open-Meteo la da sobre la media del mar, no sobre el cero de las
    tablas náuticas, ver docs/DATA.md). Pierde los extremos pegados a 00/24 h."""
    tz = timezone(timedelta(seconds=offset_s))
    tides: list[dict] = []
    for i in range(1, len(levels) - 1):
        a, b, c = levels[i - 1], levels[i], levels[i + 1]
        if a is None or b is None or c is None:
            continue
        is_high = b > a and b >= c
        is_low = b < a and b <= c
        if not (is_high or is_low):
            continue
        when = datetime.strptime(times[i], "%Y-%m-%dT%H:%M") + timedelta(
            hours=_parabolic_offset(a, b, c)
        )
        tides.append(
            {
                "time": when.replace(tzinfo=tz, second=0, microsecond=0).isoformat(),
                "type": "high" if is_high else "low",
            }
        )
    return tides


def fetch_forecast(points: list[dict], days: int = DAYS) -> list[dict[str, dict]]:
    """Predicción atmosférica por punto. Devuelve una lista con un mapa por día."""
    out: list[dict[str, dict]] = [{} for _ in range(days)]
    for chunk in chunks(points, CHUNK):
        params: dict[str, str | int] = {
            "latitude": ",".join(str(p["lat"]) for p in chunk),
            "longitude": ",".join(str(p["lon"]) for p in chunk),
            "daily": "temperature_2m_max,precipitation_probability_max,"
            "precipitation_sum,wind_speed_10m_max,uv_index_max",
            "hourly": "cloud_cover",
            "timezone": TZ,
            "forecast_days": days,
        }
        resp = SESSION.get(FORECAST_URL, params=params, timeout=40)
        resp.raise_for_status()
        locs = _as_list(resp.json())
        if len(locs) != len(chunk):
            print(f"  [aviso] Open-Meteo devolvió {len(locs)}/{len(chunk)} puntos (forecast)")
        for point, loc in zip(chunk, locs, strict=False):
            daily = loc["daily"]
            cloud = loc.get("hourly", {}).get("cloud_cover", [])
            for d in range(min(days, len(daily["time"]))):
                out[d][point["id"]] = {
                    "fecha": daily["time"][d],
                    "tempMaxC": round(daily["temperature_2m_max"][d]),
                    "precipProb": int(daily["precipitation_probability_max"][d] or 0),
                    "precipMm": round(daily["precipitation_sum"][d] or 0, 1),
                    "nubosidad": round(_daytime_mean(_day_slice(cloud, d))),
                    "vientoKmh": round(daily["wind_speed_10m_max"][d] or 0),
                    "uvIndex": round(daily["uv_index_max"][d] or 0),
                }
    return out


def fetch_marine(beaches: list[dict], days: int = DAYS) -> list[dict[str, dict]]:
    """Datos marinos por playa. Devuelve una lista con un mapa por día."""
    out: list[dict[str, dict]] = [{} for _ in range(days)]
    for chunk in chunks(beaches, CHUNK):
        params: dict[str, str | int] = {
            "latitude": ",".join(str(b["lat"]) for b in chunk),
            "longitude": ",".join(str(b["lon"]) for b in chunk),
            "daily": "wave_height_max",
            "hourly": "sea_surface_temperature,sea_level_height_msl",
            "timezone": TZ,
            "forecast_days": days,
        }
        resp = SESSION.get(MARINE_URL, params=params, timeout=40)
        resp.raise_for_status()
        locs = _as_list(resp.json())
        if len(locs) != len(chunk):
            print(f"  [aviso] Open-Meteo devolvió {len(locs)}/{len(chunk)} puntos (marine)")
        for beach, loc in zip(chunk, locs, strict=False):
            hourly = loc.get("hourly", {})
            sst = hourly.get("sea_surface_temperature", [])
            wave = loc.get("daily", {}).get("wave_height_max", [])
            for d in range(days):
                extra: dict = {}
                warm = [v for v in _day_slice(sst, d) if v is not None]
                if warm:
                    extra["tempAguaC"] = round(sum(warm) / len(warm), 1)
                if d < len(wave) and wave[d] is not None:
                    extra["oleajeM"] = round(wave[d], 1)
                # Cada día por separado, como cuando se pedía uno solo: mismos extremos.
                tides = extract_tides(
                    _day_slice(hourly.get("time", []), d),
                    _day_slice(hourly.get("sea_level_height_msl", []), d),
                    loc.get("utc_offset_seconds", 0),
                )
                if tides:
                    extra["mareas"] = tides
                out[d][beach["id"]] = extra
    return out


def expand(by_key: dict[str, dict], playas: list[dict], rutas: list[dict]) -> dict[str, dict]:
    """Expande la predicción del concello a cada playa (clave = id de playa)."""
    forecast: dict[str, dict] = {}
    for p in playas:
        cf = by_key.get(f"concello:{p['concello']}")
        if cf and "fecha" in cf:
            forecast[p["id"]] = cf
    for r in rutas:
        if r["id"] in by_key:
            forecast[r["id"]] = by_key[r["id"]]
    return forecast


def archive_leftovers() -> None:
    """Mueve al archivo las copias fechadas que queden en public/ (ubicación antigua)."""
    for old in OUT.glob("20??-??-??.json"):
        target = ARCHIVE / old.name
        if target.exists():
            old.unlink()
        else:
            old.replace(target)


def main() -> None:
    playas = json.loads((CATALOG / "playas.json").read_text(encoding="utf-8"))
    rutas = json.loads((CATALOG / "rutas.json").read_text(encoding="utf-8"))

    # Una predicción por CONCELLO (las playas vecinas comparten el tiempo): reduce
    # ~992 llamadas a ~100 y evita el rate limit. Representante = primera playa.
    rep_by_concello: dict[str, dict] = {}
    for p in playas:
        rep_by_concello.setdefault(p["concello"], p)
    concello_points = [
        {"id": f"concello:{c}", "lat": p["lat"], "lon": p["lon"]}
        for c, p in rep_by_concello.items()
    ]
    route_points = [{"id": r["id"], "lat": r["latInicio"], "lon": r["lonInicio"]} for r in rutas]

    by_day = fetch_forecast(concello_points + route_points)
    for d, marine in enumerate(fetch_marine(concello_points)):
        for key, extra in marine.items():
            # Solo se añade lo marino a puntos que tienen predicción atmosférica.
            if key in by_day[d]:
                by_day[d][key].update(extra)

    today = expand(by_day[0], playas, rutas)
    tomorrow = expand(by_day[1], playas, rutas) if len(by_day) > 1 else {}

    if not today:
        print("ERROR: no se generó ninguna predicción (fuente vacía)", file=sys.stderr)
        raise SystemExit(1)
    OUT.mkdir(parents=True, exist_ok=True)
    ARCHIVE.mkdir(parents=True, exist_ok=True)
    fecha = next(iter(today.values()))["fecha"]
    payload = json.dumps(today, ensure_ascii=False, indent=2)
    (OUT / "latest.json").write_text(payload, encoding="utf-8")
    (ARCHIVE / f"{fecha}.json").write_text(payload, encoding="utf-8")
    if tomorrow:
        (OUT / "next.json").write_text(
            json.dumps(tomorrow, ensure_ascii=False, indent=2), encoding="utf-8"
        )
    archive_leftovers()
    # Resumen del día, resumen de los días que aún no lo tengan y poda de las copias
    # completas antiguas. La poda no borra un día cuyo resumen falte o no coincida.
    write_summary(today, SUMMARY)
    backfill(ARCHIVE, SUMMARY)
    antiguas = prune(ARCHIVE, SUMMARY, date.fromisoformat(fecha), dry_run=not PRUNE_OLD_COPIES)
    if antiguas:
        verbo = "borradas" if PRUNE_OLD_COPIES else "que se borrarían (poda apagada)"
        print(f"archivo: {len(antiguas)} copias completas de más de 30 días {verbo}")
    print(
        f"OK: {len(rep_by_concello)} concellos -> {len(today)} destinos para {fecha} "
        f"-> forecast/latest.json; {len(tomorrow)} para mañana -> forecast/next.json"
    )


if __name__ == "__main__":
    main()
