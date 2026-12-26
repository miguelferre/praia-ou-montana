/**
 * Consejo emitido y de referencia por caso (día × base). Protocolo: docs/EVAL.md.
 *
 *   npx tsx scripts/eval/verdict_history.ts   (desde la raíz del repo)
 *
 * Escribe data/eval/cases.json y data/eval/coverage.json.
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { defaultPrefs } from '@/lib/core/prefs';
import type { Base, Forecast, ForecastIndex, Playa, Ruta } from '@/lib/core/types';
import { plan, type Catalog, type Plan } from '@/lib/planner';

import { expandSummary, type ForecastSummary } from './summary';

const ROOT = process.cwd();
const DESDE = '2026-06-25';
const HASTA = '2026-12-24';

interface Obs {
  tmax?: number;
  pp?: number;
  ins?: number;
}
interface Observations {
  estaciones: Record<string, unknown>;
  pares: Record<string, { station: number | string; km: number }>;
  obs: Record<string, Record<string, Obs>>;
}

function readJson<T>(...parts: string[]): T {
  return JSON.parse(readFileSync(join(ROOT, ...parts), 'utf8')) as T;
}

/** Redondeo de la ingesta (round() de Python: la mitad va al par). */
function roundIngesta(x: number): number {
  const f = Math.floor(x);
  const d = x - f;
  if (d > 0.5) return f + 1;
  if (d < 0.5) return f;
  return f % 2 === 0 ? f : f + 1;
}

function assert(cond: boolean, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

const playas = readJson<Playa[]>('public', 'data', 'catalog', 'playas.json');
const rutas = readJson<Ruta[]>('public', 'data', 'catalog', 'rutas.json');
const bases = readJson<Base[]>('public', 'data', 'meta', 'bases.json');
const observations = readJson<Observations>('data', 'eval', 'observations.json');

// El resumen diario guarda todo lo que puntúa (scripts/ingest/forecast_summary.py); las
// copias completas de más de 30 días se podrán borrar, así que la evaluación lee el resumen.
const forecastDir = join(ROOT, 'data', 'forecast-summary');
const days = readdirSync(forecastDir)
  .filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f))
  .map((f) => f.slice(0, 10))
  .filter((d) => d >= DESDE && d <= HASTA)
  .sort();

const presetIds = ['santiago', 'esteiro', 'sanxenxo'];
const presets = presetIds.map((id) => {
  const base = bases.find((b) => b.id === id);
  assert(base !== undefined, `base ${id} no encontrada`);
  return base;
});

const filterCatalog = (ids: Set<string>): Catalog => ({
  playas: playas.filter((p) => ids.has(p.id)),
  rutas: rutas.filter((r) => ids.has(r.id)),
});

function obsFor(destId: string, day: string): Obs | undefined {
  const pair = observations.pares[destId];
  return pair ? observations.obs[String(pair.station)]?.[day] : undefined;
}

const catalogIds = [...playas.map((p) => p.id), ...rutas.map((r) => r.id)];
const enteredDest = new Set<string>();
const enteredStations = new Set<string>();
const perDay: unknown[] = [];
const lines: string[] = [];

for (const day of days) {
  const forecast = expandSummary(
    JSON.parse(readFileSync(join(forecastDir, `${day}.json`), 'utf8')) as ForecastSummary,
  );

  const webIds = new Set<string>();
  const ids = new Set<string>();
  const observed: ForecastIndex = {};
  let sinPar = 0;
  let sinObs = 0;
  for (const id of catalogIds) {
    const f: Forecast | undefined = forecast[id];
    if (!f) continue;
    webIds.add(id);
    const pair = observations.pares[id];
    if (!pair) {
      sinPar++;
      continue;
    }
    const o = obsFor(id, day);
    if (o?.tmax === undefined || o.pp === undefined) {
      sinObs++;
      continue;
    }
    ids.add(id);
    enteredDest.add(id);
    enteredStations.add(String(pair.station));
    observed[id] = {
      ...f,
      tempMaxC: roundIngesta(o.tmax),
      precipProb: o.pp >= 1 ? 100 : 0,
      ...(o.ins !== undefined
        ? { nubosidad: Math.min(100, Math.max(0, Math.round(100 - o.ins))) }
        : {}),
    };
  }
  perDay.push({
    fecha: day,
    catalogo: catalogIds.length,
    conPrevision: webIds.size,
    entran: ids.size,
    sinEstacion: sinPar,
    sinObservacion: sinObs,
  });

  const catalog = filterCatalog(ids);
  const webCatalog = filterCatalog(webIds);
  const offset = day <= '2026-10-24' ? '+02:00' : '+01:00';
  const date = new Date(`${day}T09:00:00${offset}`);

  for (const base of presets) {
    const prefs = { ...defaultPrefs(), baseId: base.id };
    const run = (c: Catalog, fc: ForecastIndex): Plan =>
      plan({ catalog: c, base, date, forecast: fc, prefs });
    const emitted = run(catalog, forecast);
    const ref = run(catalog, observed);
    const web = run(webCatalog, forecast);

    const nPlayas = emitted.beaches.ranked.length;
    const nRutas = emitted.routes.ranked.length;
    const valido = nPlayas > 0 && nRutas > 0;
    const motivo = valido
      ? null
      : nPlayas === 0 && nRutas === 0
        ? 'sin playa ni ruta'
        : nPlayas === 0
          ? 'sin playa'
          : 'sin ruta';

    const v = emitted.verdict.veredicto;
    let destino: string | null = null;
    let posRef: number | null = null;
    if (v === 'montana') {
      destino = emitted.routes.best?.ruta.id ?? null;
      const i = ref.routes.ranked.findIndex((r) => r.ruta.id === destino);
      posRef = i >= 0 ? i + 1 : null;
    } else if (v !== 'ninguna') {
      destino = emitted.beaches.best?.playa.id ?? null;
      const i = ref.beaches.ranked.findIndex((p) => p.playa.id === destino);
      posRef = i >= 0 ? i + 1 : null;
    }

    if (valido) {
      assert(v !== 'ninguna' && ref.verdict.veredicto !== 'ninguna', `${day} ${base.id}: ninguna`);
      assert(posRef !== null, `${day} ${base.id}: destino ausente en la referencia`);
    }

    lines.push(
      JSON.stringify({
        fecha: day,
        base: base.id,
        valido,
        motivo,
        emitido: v,
        referencia: ref.verdict.veredicto,
        web: web.verdict.veredicto,
        margenEmitido: emitted.verdict.margin,
        margenReferencia: ref.verdict.margin,
        margenWeb: web.verdict.margin,
        destino,
        posRef,
        playasEnRango: nPlayas,
        rutasEnRango: nRutas,
        destinosConjunto: ids.size,
      }),
    );
  }
}

writeFileSync(join(ROOT, 'data', 'eval', 'cases.json'), `[\n${lines.join(',\n')}\n]\n`, 'utf8');

const nunca = catalogIds.filter((id) => !enteredDest.has(id));
const coverage = {
  archivo: forecastDir.slice(ROOT.length + 1).replaceAll('\\', '/'),
  dias: days.length,
  destinosCatalogo: catalogIds.length,
  destinosEntran: enteredDest.size,
  destinosFuera: nunca.length,
  destinosFueraSinEstacion: nunca.filter((id) => !observations.pares[id]).length,
  playasEntran: playas.filter((p) => enteredDest.has(p.id)).length,
  playasCatalogo: playas.length,
  rutasEntran: rutas.filter((r) => enteredDest.has(r.id)).length,
  rutasCatalogo: rutas.length,
  estacionesEmparejadas: Object.keys(observations.estaciones).length,
  estacionesEntran: enteredStations.size,
  estacionesFuera: Object.keys(observations.estaciones).length - enteredStations.size,
  porDia: perDay,
};
writeFileSync(
  join(ROOT, 'data', 'eval', 'coverage.json'),
  `${JSON.stringify(coverage, null, 1)}\n`,
  'utf8',
);
console.log(`OK: ${days.length} días, ${lines.length} casos -> data/eval/cases.json`);
