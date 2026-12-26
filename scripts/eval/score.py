#!/usr/bin/env python3
"""Puntúa data/eval/cases.json según docs/EVAL.md y escribe data/eval/results.json.

Decisiones que el protocolo no fija (tomadas antes de ver ninguna cifra):

- Bootstrap: bloques móviles (solapados) de 7 días sobre la lista ordenada de días con
  fichero; los huecos del archivo no se rellenan. Se sacan ceil(n/7) bloques y se
  recorta a n días. En cada desglose se remuestrea la misma lista completa y se puntúan
  solo los casos del grupo. Intervalo: percentiles 2,5 y 97,5.
- La diferencia es pareada (aciertos del motor menos los de la regla, mismos casos).
  La «mejor regla» se fija con la estimación puntual del grupo, no en cada remuestreo;
  si empatan, se dan todas.
  El signo del intervalo se decide sin redondear.
- «Ayer» usa el D-1 de calendario. «Mes» usa los casos válidos de D-30..D-1 (mínimo 7).
- «Siempre»: moda de todos los casos válidos de la base; empate, la clase más reciente.
- Las reglas se calculan sobre la serie entera y después se filtra por grupo.
- Hora: la del primer commit que añadió el fichero, en UTC. «<=08» es hora <= 8,
  «>=12» es hora >= 12, «09-11» el resto.

Uso: python scripts/eval/score.py
"""

from __future__ import annotations

import json
import math
import random
import subprocess
import sys
from collections import Counter
from datetime import UTC, date, datetime, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
EVAL = ROOT / "data" / "eval"
CLASSES = ("playa", "montana", "ambas")
BASES = ("santiago", "esteiro", "sanxenxo")
RULES = ("ayer", "mes", "siempre")
BLOCK, N_BOOT, SEED = 7, 2000, 20261225


def generation_hours() -> dict[str, int]:
    out = subprocess.run(
        [
            "git",
            "log",
            "--diff-filter=A",
            "--format=%cI",
            "--name-only",
            "--",
            "public/data/forecast",
            "data/forecast-archive",
            "data/forecast-summary",
        ],
        cwd=ROOT,
        capture_output=True,
        text=True,
        check=True,
    ).stdout
    first: dict[str, datetime] = {}
    when = None
    for line in out.splitlines():
        if not line:
            continue
        if line.endswith(".json"):
            day = Path(line).stem
            if when and (day not in first or when < first[day]):
                first[day] = when
        else:
            when = datetime.fromisoformat(line).astimezone(UTC)
    return {day: dt.hour for day, dt in first.items()}


def mode_recent(history: list[tuple[str, str]]) -> str:
    """Clase más frecuente de [(fecha, clase)]; empate: la vista más recientemente."""
    counts = Counter(c for _, c in history)
    last = {c: d for d, c in sorted(history)}
    return max(counts, key=lambda c: (counts[c], last[c]))


def add_rules(cases: list[dict]) -> None:
    for base in BASES:
        mine = [c for c in cases if c["base"] == base]
        ref = {c["fecha"]: c["referencia"] for c in mine}
        always = mode_recent(list(ref.items()))
        for c in mine:
            d = date.fromisoformat(c["fecha"])
            prev = [(d - timedelta(days=i)).isoformat() for i in range(1, 31)]
            hist = [(x, ref[x]) for x in prev if x in ref]
            c["ayer"] = ref.get(prev[0])
            c["mes"] = mode_recent(hist) if len(hist) >= 7 else None
            c["siempre"] = always


def strict(pred: str, ref: str) -> bool:
    return pred == ref


def useful(pred: str, ref: str) -> bool:
    return {pred, ref} != {"playa", "montana"}


def pct(num: float, den: float) -> float | None:
    return round(100 * num / den, 1) if den else None


def accuracy(cases: list[dict], key: str) -> dict:
    n = len(cases)
    s = sum(strict(c[key], c["referencia"]) for c in cases)
    u = sum(useful(c[key], c["referencia"]) for c in cases)
    return {"n": n, "estricto_n": s, "estricto": pct(s, n), "util_n": u, "util": pct(u, n)}


def make_samples(days: list[str]) -> list[Counter]:
    rng = random.Random(SEED)
    n = len(days)
    samples = []
    for _ in range(N_BOOT):
        picked: list[str] = []
        for _ in range(math.ceil(n / BLOCK)):
            start = rng.randrange(n - BLOCK + 1)
            picked.extend(days[start : start + BLOCK])
        samples.append(Counter(picked[:n]))
    return samples


def percentile(values: list[float], q: float) -> float:
    pos = q * (len(values) - 1)
    lo = math.floor(pos)
    hi = min(lo + 1, len(values) - 1)
    return values[lo] + (values[hi] - values[lo]) * (pos - lo)


def diff_ci(cases: list[dict], rule: str, fn, samples: list[Counter]) -> dict:
    by_day: dict[str, list[int]] = {}
    for c in cases:
        acc = by_day.setdefault(c["fecha"], [0, 0])
        acc[0] += fn(c["emitido"], c["referencia"]) - fn(c[rule], c["referencia"])
        acc[1] += 1
    point = 100 * sum(v[0] for v in by_day.values()) / len(cases)
    boots = []
    for sample in samples:
        num = sum(by_day[d][0] * k for d, k in sample.items() if d in by_day)
        den = sum(by_day[d][1] * k for d, k in sample.items() if d in by_day)
        if den:
            boots.append(100 * num / den)
    boots.sort()
    return {
        "dif": round(point, 1),
        "ic95_sin_redondear": [percentile(boots, 0.025), percentile(boots, 0.975)],
        "ic95": [round(percentile(boots, 0.025), 1), round(percentile(boots, 0.975), 1)],
        "remuestreos": len(boots),
    }


def decision(d: dict) -> str:
    lo, hi = d["ic95_sin_redondear"]
    if lo > 0:
        return "aporta"
    if hi < 0:
        return "por debajo"
    return "no demostrado (por debajo en la estimación)" if d["dif"] < 0 else "no demostrado"


def evaluate(cases: list[dict], samples: list[Counter]) -> dict:
    comp = [c for c in cases if c["ayer"] is not None and c["mes"] is not None]
    out: dict = {
        "casos": len(cases),
        "dias": len({c["fecha"] for c in cases}),
        "comparables": len(comp),
        "clases": {
            arm: {k: sum(c[arm] == k for c in cases) for k in CLASSES}
            for arm in ("emitido", "referencia", "web")
        },
        "matriz_emitido_x_referencia": {
            e: {r: sum(c["emitido"] == e and c["referencia"] == r for c in cases) for r in CLASSES}
            for e in CLASSES
        },
        "motor_todos": accuracy(cases, "emitido"),
        "motor_comparables": accuracy(comp, "emitido"),
        "reglas": {r: accuracy(comp, r) for r in RULES},
    }
    if comp:
        out["diferencias"] = {
            r: {
                "estricto": diff_ci(comp, r, strict, samples),
                "util": diff_ci(comp, r, useful, samples),
            }
            for r in RULES
        }
        top = max(out["reglas"][r]["estricto_n"] for r in RULES)
        out["mejores_reglas"] = []
        for r in RULES:
            if out["reglas"][r]["estricto_n"] == top:
                d = out["diferencias"][r]["estricto"]
                out["mejores_reglas"].append({"regla": r, **d, "decision": decision(d)})
    top5 = sum(c["posRef"] is not None and c["posRef"] <= 5 for c in cases)
    out["destino_top5"] = {"n": len(cases), "si": top5, "pct": pct(top5, len(cases))}
    return out


def print_group(name: str, g: dict) -> None:
    print(f"\n== {name}: {g['casos']} casos, {g['dias']} días, {g['comparables']} comparables")
    for arm, counts in g["clases"].items():
        print(f"  {arm:<10} " + "  ".join(f"{k}={v}" for k, v in counts.items()))
    print("  matriz (fila emitido, columna referencia): " + " ".join(CLASSES))
    for e, row in g["matriz_emitido_x_referencia"].items():
        print(f"    {e:<8}" + "".join(f"{row[r]:>8}" for r in CLASSES))
    rows = [("motor (todos)", g["motor_todos"]), ("motor (comp.)", g["motor_comparables"])]
    rows += [(f"regla {r}", a) for r, a in g["reglas"].items()]
    print(f"  {'':<16}{'n':>5}{'estricto':>10}{'útil':>8}")
    for label, a in rows:
        print(f"  {label:<16}{a['n']:>5}{a['estricto']!s:>10}{a['util']!s:>8}")
    for r, d in g.get("diferencias", {}).items():
        print(
            f"  motor - {r:<8} estricto {d['estricto']['dif']:+.1f} {d['estricto']['ic95']}"
            f"   útil {d['util']['dif']:+.1f} {d['util']['ic95']}"
        )
    for m in g.get("mejores_reglas", []):
        print(f"  mejor regla: {m['regla']} -> {m['decision']}")
    print(f"  destino en top 5: {g['destino_top5']['pct']} %")


def main() -> None:
    sys.stdout.reconfigure(encoding="utf-8")
    allcases = json.loads((EVAL / "cases.json").read_text(encoding="utf-8"))
    coverage = json.loads((EVAL / "coverage.json").read_text(encoding="utf-8"))
    cases = [c for c in allcases if c["valido"]]
    add_rules(cases)
    hours = generation_hours()
    days = sorted({c["fecha"] for c in allcases})
    samples = make_samples(days)

    def hour_group(day: str) -> str:
        h = hours.get(day)
        if h is None:
            return "sin commit"
        return "<=08 UTC" if h <= 8 else ">=12 UTC" if h >= 12 else "09-11 UTC"

    groups = {"total": cases}
    for b in BASES:
        groups[f"base {b}"] = [c for c in cases if c["base"] == b]
    groups["periodo 25-06 a 30-09"] = [c for c in cases if c["fecha"] <= "2026-09-30"]
    groups["periodo 01-10 a 24-12"] = [c for c in cases if c["fecha"] >= "2026-10-01"]
    for h in ("<=08 UTC", "09-11 UTC", ">=12 UTC", "sin commit"):
        sub = [c for c in cases if hour_group(c["fecha"]) == h]
        if sub:
            groups[f"hora {h}"] = sub

    span = (date(2026, 12, 24) - date(2026, 6, 25)).days + 1
    every = {(date(2026, 6, 25) + timedelta(days=i)).isoformat() for i in range(span)}
    results = {
        "protocolo": "docs/EVAL.md",
        "bootstrap": {"bloque_dias": BLOCK, "remuestreos": N_BOOT, "semilla": SEED},
        "casos_totales": len(allcases),
        "casos_validos": len(cases),
        "casos_no_validos": dict(Counter(c["motivo"] for c in allcases if not c["valido"])),
        "no_validos": [[c["fecha"], c["base"], c["motivo"]] for c in allcases if not c["valido"]],
        "dias_con_fichero": len(days),
        "dias_sin_fichero": sorted(every - set(days)),
        "web_difiere_de_emitido": sum(c["web"] != c["emitido"] for c in cases),
        "dias_por_grupo_hora": dict(Counter(hour_group(d) for d in days)),
        "cobertura": {k: v for k, v in coverage.items() if k != "porDia"},
        "grupos": {name: evaluate(sub, samples) for name, sub in groups.items()},
    }
    (EVAL / "results.json").write_text(
        json.dumps(results, ensure_ascii=False, indent=1) + "\n", encoding="utf-8"
    )

    for key, value in results.items():
        if key not in ("grupos", "no_validos"):
            print(f"{key}: {value}")
    for name, g in results["grupos"].items():
        print_group(name, g)


if __name__ == "__main__":
    main()
