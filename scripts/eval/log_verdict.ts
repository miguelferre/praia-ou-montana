/**
 * Apunta el consejo que da la web con la previsión recién ingerida (docs/EVAL.md).
 * Una línea por base preset y por antelación (0 = hoy, 1 = mañana) en
 * data/eval/verdict-log.jsonl. Usa el motor real (`plan`) con las preferencias por
 * defecto, que es lo que ve quien abre la web sin tocar nada.
 *
 * Uso (lo lanza ingest-forecast.yml tras fetch_forecast.py):
 *     npx tsx scripts/eval/log_verdict.ts
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defaultPrefs } from '@/lib/core/prefs';
import type { Base, ForecastIndex, Playa, Ruta } from '@/lib/core/types';
import { plan } from '@/lib/planner';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const DATA = join(ROOT, 'public', 'data');
const OUT = join(ROOT, 'data', 'eval', 'verdict-log.jsonl');

function readJson<T>(path: string): T {
  return JSON.parse(readFileSync(path, 'utf-8')) as T;
}

const playas = readJson<Playa[]>(join(DATA, 'catalog', 'playas.json'));
const rutas = readJson<Ruta[]>(join(DATA, 'catalog', 'rutas.json'));
const bases = readJson<Base[]>(join(DATA, 'meta', 'bases.json'));
const generadoUtc = new Date().toISOString();

const lines: string[] = [];
for (const [file, antelacion] of [
  ['latest.json', 0],
  ['next.json', 1],
] as const) {
  const path = join(DATA, 'forecast', file);
  if (!existsSync(path)) continue;
  const forecast = readJson<ForecastIndex>(path);
  const fecha = Object.values(forecast)[0]?.fecha;
  if (!fecha) continue;
  // Mediodía UTC de la fecha prevista: mismo día en Madrid, mes correcto para la
  // desventaja estacional y para el cálculo del sol.
  const date = new Date(`${fecha}T12:00:00Z`);
  for (const base of bases) {
    const r = plan({
      catalog: { playas, rutas },
      base,
      date,
      forecast,
      prefs: { ...defaultPrefs(), baseId: base.id },
    });
    const v = r.verdict;
    lines.push(
      JSON.stringify({
        generadoUtc,
        fecha,
        antelacion,
        base: base.id,
        veredicto: v.veredicto,
        margen: Number.isFinite(v.margin) ? Math.round(v.margin * 10) / 10 : null,
        desventajaPlaya: v.seasonalHandicap,
        playa: v.beach?.playa.id ?? null,
        playaNota: v.beach ? Math.round(v.beach.score.total * 10) / 10 : null,
        ruta: v.route?.ruta.id ?? null,
        rutaNota: v.route ? Math.round(v.route.score.total * 10) / 10 : null,
      }),
    );
  }
}

mkdirSync(dirname(OUT), { recursive: true });
appendFileSync(OUT, lines.map((l) => `${l}\n`).join(''), 'utf-8');
console.log(`OK: ${lines.length} líneas -> data/eval/verdict-log.jsonl`);
