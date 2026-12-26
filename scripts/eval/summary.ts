/**
 * Lee el resumen diario de la previsión (data/forecast-summary/YYYY-MM-DD.json), que
 * escribe scripts/ingest/forecast_summary.py: una fila por destino con los valores en
 * el orden de `campos`. Devuelve la misma forma que usa la web (destino -> previsión),
 * sin las mareas, que el resumen no guarda.
 */
import type { Forecast, ForecastIndex } from '@/lib/core/types';

export interface ForecastSummary {
  fecha: string;
  campos: string[];
  destinos: Record<string, (number | null)[]>;
}

export function expandSummary(summary: ForecastSummary): ForecastIndex {
  const out: ForecastIndex = {};
  for (const [id, row] of Object.entries(summary.destinos)) {
    const rec: Record<string, number | string> = { fecha: summary.fecha };
    summary.campos.forEach((campo, i) => {
      const value = row[i];
      if (value !== null && value !== undefined) rec[campo] = value;
    });
    out[id] = rec as unknown as Forecast;
  }
  return out;
}
