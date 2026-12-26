#!/usr/bin/env python3
"""Resumen diario de la previsión y poda del archivo completo.

El archivo completo (data/forecast-archive/YYYY-MM-DD.json) pesa unos 500 KB al día y
la mitad son mareas, que no puntúan. Para medir el consejo (docs/EVAL.md) basta con los
campos de `FIELDS` por destino. Este módulo:

- escribe el resumen del día en data/forecast-summary/YYYY-MM-DD.json (unos 50 KB);
- crea el resumen de los días del archivo que aún no lo tienen;
- sabe borrar las copias completas de más de `KEEP_FULL_DAYS` días, y solo si su
  resumen reproduce el fichero completo campo a campo (todo menos las mareas). El
  borrado está apagado hasta que Miguel lo confirme: la ingesta solo dice qué borraría
  (`PRUNE_OLD_COPIES` en fetch_forecast.py) y este guion solo borra con `--borrar`.

Formato del resumen: una fila por destino, con los valores en el orden de `campos`.
Los nulos del final de la fila se omiten (las rutas no tienen datos marinos).

    {"fecha": "2026-12-20",
     "campos": ["tempMaxC", "precipProb", ...],
     "destinos": {"carnota-area-maior": [14, 93, 1.1, 72, 35, 2, 15.1, 8.5], ...}}

Uso (lo llama fetch_forecast.py; a mano, sin descargar nada):
    python scripts/ingest/forecast_summary.py            # crea resúmenes y lista lo borrable
    python scripts/ingest/forecast_summary.py --borrar   # además, borra
"""

from __future__ import annotations

import argparse
import json
import sys
from datetime import date, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
ARCHIVE = ROOT / "data" / "forecast-archive"
SUMMARY = ROOT / "data" / "forecast-summary"

# Lo que se conserva de cada destino. El orden es el de las filas del resumen.
FIELDS = (
    "tempMaxC",
    "precipProb",
    "precipMm",
    "nubosidad",
    "vientoKmh",
    "uvIndex",
    "tempAguaC",
    "oleajeM",
)
# Lo que se deja fuera a propósito: no puntúa y es la mitad del fichero.
DROPPED = ("mareas",)
KEEP_FULL_DAYS = 30
DAY_GLOB = "20??-??-??.json"


def summarize(index: dict[str, dict]) -> dict:
    """Resumen de la previsión de un día (destino -> registro completo)."""
    fechas = {rec["fecha"] for rec in index.values()}
    if len(fechas) != 1:
        raise ValueError(f"la previsión mezcla fechas o está vacía: {sorted(fechas)}")
    known = {"fecha", *FIELDS, *DROPPED}
    extra = {key for rec in index.values() for key in rec} - known
    if extra:
        # Un campo nuevo en la ingesta tiene que decidirse aquí: se guarda o se descarta.
        raise ValueError(f"campos sin sitio en el resumen: {sorted(extra)}")
    destinos: dict[str, list] = {}
    for dest_id, rec in index.items():
        row = [rec.get(field) for field in FIELDS]
        while row and row[-1] is None:
            row.pop()
        destinos[dest_id] = row
    return {"fecha": fechas.pop(), "campos": list(FIELDS), "destinos": destinos}


def expand(summary: dict) -> dict[str, dict]:
    """Deshace `summarize`: destino -> registro, sin lo que quedó fuera."""
    fecha = summary["fecha"]
    campos = summary["campos"]
    out: dict[str, dict] = {}
    for dest_id, row in summary["destinos"].items():
        rec = {"fecha": fecha}
        # Las filas pueden ser más cortas que `campos` (nulos finales omitidos).
        rec.update({f: v for f, v in zip(campos, row, strict=False) if v is not None})
        out[dest_id] = rec
    return out


def without_dropped(index: dict[str, dict]) -> dict[str, dict]:
    """La previsión completa sin los campos que el resumen no guarda ni los nulos."""
    return {
        dest_id: {k: v for k, v in rec.items() if k not in DROPPED and v is not None}
        for dest_id, rec in index.items()
    }


def write_summary(index: dict[str, dict], folder: Path) -> Path:
    """Escribe el resumen del día en `folder` y devuelve su ruta."""
    summary = summarize(index)
    folder.mkdir(parents=True, exist_ok=True)
    path = folder / f"{summary['fecha']}.json"
    text = json.dumps(summary, ensure_ascii=False, separators=(",", ":"))
    # Salto de línea fijo: en Windows no debe escribir CRLF.
    path.write_text(text + "\n", encoding="utf-8", newline="\n")
    return path


def _load(path: Path) -> dict | None:
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None
    return data if isinstance(data, dict) else None


def summary_matches(summary_path: Path, full_path: Path) -> bool:
    """El resumen existe, es de ese día y reproduce el fichero completo."""
    summary = _load(summary_path)
    full = _load(full_path)
    if summary is None or full is None:
        return False
    try:
        return summary["fecha"] == full_path.stem and expand(summary) == without_dropped(full)
    except (KeyError, TypeError, AttributeError):
        return False


def backfill(archive: Path, folder: Path) -> list[Path]:
    """Crea el resumen de los días del archivo que no lo tienen. Devuelve los creados."""
    created: list[Path] = []
    for full_path in sorted(archive.glob(DAY_GLOB)):
        if (folder / full_path.name).exists():
            continue
        full = _load(full_path)
        if not full:
            continue
        try:
            created.append(write_summary(full, folder))
        except (ValueError, KeyError, TypeError, AttributeError) as err:
            # Un fichero antiguo defectuoso no para la ingesta del día. Se queda sin
            # resumen y, por tanto, la poda no lo borra.
            print(f"AVISO: sin resumen para {full_path.name}: {err}", file=sys.stderr)
    return created


def prune(
    archive: Path,
    folder: Path,
    today: date,
    keep_days: int = KEEP_FULL_DAYS,
    dry_run: bool = False,
) -> list[Path]:
    """Copias completas anteriores a `today - keep_days` que se pueden borrar.

    Un día solo entra si su resumen reproduce el fichero completo. Si falta el
    resumen, está roto o no coincide, el fichero se queda. Con `dry_run` no se borra
    nada: solo se devuelve la lista de lo que se borraría.
    """
    limit = today - timedelta(days=keep_days)
    selected: list[Path] = []
    for full_path in sorted(archive.glob(DAY_GLOB)):
        try:
            day = date.fromisoformat(full_path.stem)
        except ValueError:
            continue
        if day >= limit:
            continue
        if summary_matches(folder / full_path.name, full_path):
            if not dry_run:
                full_path.unlink()
            selected.append(full_path)
    return selected


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument(
        "--borrar",
        action="store_true",
        help="borra de verdad las copias completas antiguas (sin esto, solo las lista)",
    )
    args = parser.parse_args()
    created = backfill(ARCHIVE, SUMMARY)
    days = sorted(p.stem for p in ARCHIVE.glob(DAY_GLOB))
    today = date.fromisoformat(days[-1]) if days else date.today()
    selected = prune(ARCHIVE, SUMMARY, today, dry_run=not args.borrar)
    size_mb = sum(p.stat().st_size for p in selected if p.exists()) / 1e6
    print(f"OK: {len(created)} resúmenes creados")
    if args.borrar:
        print(f"{len(selected)} copias completas borradas")
    elif selected:
        print(
            f"Se borrarían {len(selected)} copias completas "
            f"({selected[0].stem} a {selected[-1].stem}, {size_mb:.1f} MB). "
            "No se ha borrado nada: repite con --borrar."
        )
    else:
        print("No hay copias completas que borrar")


if __name__ == "__main__":
    main()
