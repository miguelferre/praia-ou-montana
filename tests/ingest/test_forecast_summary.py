"""Resumen diario de la previsión y poda del archivo completo."""

import json
from datetime import date

import pytest
from forecast_summary import (
    backfill,
    expand,
    prune,
    summarize,
    summary_matches,
    without_dropped,
    write_summary,
)

PLAYA = {
    "fecha": "2026-12-20",
    "tempMaxC": 14,
    "precipProb": 93,
    "precipMm": 1.1,
    "nubosidad": 72,
    "vientoKmh": 35,
    "uvIndex": 2,
    "tempAguaC": 15.1,
    "oleajeM": 8.5,
    "mareas": [{"hora": "04:10", "tipo": "pleamar", "alturaM": 3.2}],
}
RUTA = {
    "fecha": "2026-12-20",
    "tempMaxC": 6,
    "precipProb": 100,
    "precipMm": 12.4,
    "nubosidad": 86,
    "vientoKmh": 26,
    "uvIndex": 1,
}


def day(fecha: str) -> dict:
    return {"playa-a": {**PLAYA, "fecha": fecha}, "ruta-b": {**RUTA, "fecha": fecha}}


def write_full(folder, fecha: str) -> None:
    folder.mkdir(parents=True, exist_ok=True)
    (folder / f"{fecha}.json").write_text(json.dumps(day(fecha), indent=2), encoding="utf-8")


def test_summary_keeps_every_scored_field_and_drops_tides():
    index = day("2026-12-20")
    summary = summarize(index)
    assert summary["fecha"] == "2026-12-20"
    assert summary["destinos"]["playa-a"] == [14, 93, 1.1, 72, 35, 2, 15.1, 8.5]
    # La ruta no tiene datos marinos: su fila acaba antes.
    assert summary["destinos"]["ruta-b"] == [6, 100, 12.4, 86, 26, 1]
    assert expand(summary) == without_dropped(index)
    assert "mareas" not in expand(summary)["playa-a"]


def test_summary_rejects_mixed_dates_and_unknown_fields():
    mixed = day("2026-12-20")
    mixed["ruta-b"]["fecha"] = "2026-12-21"
    with pytest.raises(ValueError, match="fechas"):
        summarize(mixed)
    unknown = day("2026-12-20")
    unknown["playa-a"]["nieblaPct"] = 40
    with pytest.raises(ValueError, match="nieblaPct"):
        summarize(unknown)
    with pytest.raises(ValueError):
        summarize({})


def test_backfill_creates_only_the_missing_summaries(tmp_path):
    archive, folder = tmp_path / "archive", tmp_path / "summary"
    write_full(archive, "2026-10-01")
    write_full(archive, "2026-10-02")
    write_summary(day("2026-10-01"), folder)
    created = backfill(archive, folder)
    assert [p.name for p in created] == ["2026-10-02.json"]
    assert summary_matches(folder / "2026-10-02.json", archive / "2026-10-02.json")


def test_prune_deletes_old_full_copies_that_have_a_matching_summary(tmp_path):
    archive, folder = tmp_path / "archive", tmp_path / "summary"
    for fecha in ("2026-10-01", "2026-11-24", "2026-11-25", "2026-12-25"):
        write_full(archive, fecha)
    backfill(archive, folder)
    deleted = prune(archive, folder, date(2026, 12, 25), keep_days=30)
    assert [p.name for p in deleted] == ["2026-10-01.json", "2026-11-24.json"]
    # Los últimos 30 días se quedan completos; los resúmenes, todos.
    assert sorted(p.name for p in archive.iterdir()) == ["2026-11-25.json", "2026-12-25.json"]
    assert len(list(folder.iterdir())) == 4


def test_prune_keeps_a_day_without_a_valid_summary(tmp_path):
    archive, folder = tmp_path / "archive", tmp_path / "summary"
    for fecha in ("2026-10-01", "2026-10-02", "2026-10-03", "2026-10-04"):
        write_full(archive, fecha)
    backfill(archive, folder)
    (folder / "2026-10-01.json").unlink()  # sin resumen
    (folder / "2026-10-02.json").write_text("{roto", encoding="utf-8")  # ilegible
    other = summarize(day("2026-10-03"))
    other["destinos"]["playa-a"][0] = 99  # no coincide con el fichero completo
    (folder / "2026-10-03.json").write_text(json.dumps(other), encoding="utf-8")
    deleted = prune(archive, folder, date(2026, 12, 25))
    assert [p.name for p in deleted] == ["2026-10-04.json"]
    assert sorted(p.name for p in archive.iterdir()) == [
        "2026-10-01.json",
        "2026-10-02.json",
        "2026-10-03.json",
    ]


def test_prune_ignores_files_that_are_not_a_day(tmp_path):
    archive, folder = tmp_path / "archive", tmp_path / "summary"
    archive.mkdir()
    folder.mkdir()
    (archive / "LEEME.md").write_text("nota", encoding="utf-8")
    (archive / "2026-13-45.json").write_text("{}", encoding="utf-8")
    assert prune(archive, folder, date(2026, 12, 25)) == []
    assert len(list(archive.iterdir())) == 2


def test_a_broken_old_file_does_not_stop_backfill_and_is_never_pruned(tmp_path, capsys):
    archive, folder = tmp_path / "archive", tmp_path / "summary"
    write_full(archive, "2026-10-01")
    write_full(archive, "2026-10-02")
    mixed = day("2026-10-01")
    mixed["ruta-b"]["fecha"] = "2026-09-30"
    (archive / "2026-10-01.json").write_text(json.dumps(mixed), encoding="utf-8")
    created = backfill(archive, folder)
    assert [p.name for p in created] == ["2026-10-02.json"]
    assert "2026-10-01.json" in capsys.readouterr().err
    deleted = prune(archive, folder, date(2026, 12, 25))
    assert [p.name for p in deleted] == ["2026-10-02.json"]
    assert (archive / "2026-10-01.json").exists()


def test_prune_dry_run_lists_without_deleting(tmp_path):
    archive, folder = tmp_path / "archive", tmp_path / "summary"
    for fecha in ("2026-10-01", "2026-12-25"):
        write_full(archive, fecha)
    backfill(archive, folder)
    listed = prune(archive, folder, date(2026, 12, 25), dry_run=True)
    assert [p.name for p in listed] == ["2026-10-01.json"]
    assert sorted(p.name for p in archive.iterdir()) == ["2026-10-01.json", "2026-12-25.json"]


def test_the_daily_ingest_does_not_delete_until_confirmed():
    import fetch_forecast

    assert fetch_forecast.PRUNE_OLD_COPIES is False
