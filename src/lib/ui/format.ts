/** Utilidades de presentación (puras). */

/** Posición de una nota en la escala (0 = peor, 1 = mejor). Anclada al rango REAL en
 *  que caen las notas (≈35–90: las playas de un día regular arriba de 35, las mejores
 *  rutas de un día despejado cerca de 90), no a 0–100, para que un 72 y un 89 se
 *  distingan de un vistazo. */
const SCORE_MIN = 35;
const SCORE_MAX = 90;
function scoreT(total: number): number {
  return Math.max(0, Math.min(1, (total - SCORE_MIN) / (SCORE_MAX - SCORE_MIN)));
}

/**
 * Color de la puntuación (OKLCH): la escala del martín pescador, de cian claro a azul
 * noche. Más intenso = mejor. La mitad baja es clara (texto en tinta) y la alta oscura
 * (texto blanco): un salto corto en el centro (L 0,67 → 0,54) evita los azules medios,
 * donde ni la tinta ni el blanco llegan a 4,5:1. Ver `scoreInk`.
 */
export function scoreColor(total: number): string {
  const t = scoreT(total);
  const l = t < 0.5 ? 0.9 - 0.46 * t : 0.54 - 0.44 * (t - 0.5);
  const c = 0.07 + 0.05 * t;
  const h = 226 + 20 * t;
  return `oklch(${l.toFixed(3)} ${c.toFixed(3)} ${h.toFixed(1)})`;
}

/** Color del texto que va encima de `scoreColor`: tinta en la mitad clara, blanco en la oscura. */
export function scoreInk(total: number): string {
  return scoreT(total) < 0.5 ? 'var(--tinta)' : '#fff';
}

/** Color neutro para un marcador sin dato en la métrica elegida (gris azulado). */
export const NEUTRAL_MARKER = 'oklch(0.9 0.008 290)';

/** Color de los puntos del mapa que no llevan etiqueta: gris azulado, sin escala.
 *  Da 4,9:1 sobre la tierra del mapa gris y 3,2:1 sobre el agua. Va también en
 *  `.legend-rest` (global.css). */
export const DOT_MARKER = 'oklch(0.52 0.035 250)';

/**
 * Escala de AZULES para la temperatura del agua, DINÁMICA por día: se normaliza sobre el
 * rango `[min,max]` de las playas visibles (lo calcula quien llama, con un span mínimo
 * para no exagerar diferencias triviales). Así el gradiente completo cubre el rango real
 * del día —que suele ser de pocos grados— y **1 °C se distingue** de un vistazo (fría =
 * cian claro apagado; cálida = azul profundo e intenso). Como la escala de puntuación,
 * salta en el centro: la mitad fría es clara (texto en tinta) y la cálida oscura (texto
 * blanco), para que el número se lea siempre a más de 4,5:1. Ver `waterInk`.
 */
export function waterColor(tempAguaC: number, min: number, max: number): string {
  const t = waterT(tempAguaC, min, max);
  const l = t < 0.5 ? 0.76 - 0.24 * t : 0.52 - 0.2 * (t - 0.5);
  const c = 0.05 + 0.12 * t;
  const h = 245 - 25 * t;
  return `oklch(${l.toFixed(3)} ${c.toFixed(3)} ${h.toFixed(1)})`;
}

/** Color del texto que va encima de `waterColor`. */
export function waterInk(tempAguaC: number, min: number, max: number): string {
  return waterT(tempAguaC, min, max) < 0.5 ? 'var(--tinta)' : '#fff';
}

function waterT(tempAguaC: number, min: number, max: number): number {
  const span = max - min;
  return span > 0 ? Math.max(0, Math.min(1, (tempAguaC - min) / span)) : 0.5;
}

/**
 * Escala de ATARDECER para la hora de ocaso: del melocotón al naranja del martín
 * pescador. Recibe `t` ya normalizado [0,1] dentro del rango de ocasos visibles (más
 * tarde = más naranja), no la hora absoluta, porque ese rango cambia con la estación.
 */
export function sunsetColor(t: number): string {
  const u = Math.max(0, Math.min(1, t));
  const l = 0.84 - 0.18 * u;
  const c = 0.11 + 0.07 * u;
  const h = 68 - 28 * u;
  return `oklch(${l.toFixed(3)} ${c.toFixed(3)} ${h.toFixed(1)})`;
}

/** Hora HH:MM (24 h) de un ISO, en la zona de Galicia. Fijar la zona evita que un
 *  visitante desde otro huso vea el ocaso o las mareas en su hora local sin avisar. */
export function hhmm(iso: string): string {
  return new Date(iso).toLocaleTimeString('es-ES', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Europe/Madrid',
  });
}

export function round(value: number, decimals = 0): number {
  const f = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * f) / f;
}

export type TravelState = 'idle' | 'loading' | 'real' | 'approx';

/**
 * Clave de aviso de la base libre según el estado del cálculo de tiempos. Cuando los
 * tiempos son reales pero el máximo pedido supera la cobertura de la preselección
 * (`coverageMin`), se degrada a `baseRealPartial`: los destinos más lejanos van a
 * estimación, así que "reales" no debe prometer de más (F11). `idle` no muestra aviso.
 */
export function baseTravelHint(
  state: TravelState,
  maxViajeMin: number,
  coverageMin: number,
): 'baseCalculating' | 'baseReal' | 'baseRealPartial' | 'baseApprox' | null {
  switch (state) {
    case 'loading':
      return 'baseCalculating';
    case 'real':
      return maxViajeMin > coverageMin ? 'baseRealPartial' : 'baseReal';
    case 'approx':
      return 'baseApprox';
    default:
      return null;
  }
}

export type UvLevel = 'low' | 'moderate' | 'high' | 'veryHigh' | 'extreme';

/** Nivel de riesgo UV según la escala OMS (0–2 bajo … 11+ extremo). */
export function uvLevel(uv: number): UvLevel {
  if (uv < 3) return 'low';
  if (uv < 6) return 'moderate';
  if (uv < 8) return 'high';
  if (uv < 11) return 'veryHigh';
  return 'extreme';
}

/** Qué previsión enseñar y con qué aviso (ver `pickForecast`). */
export type ForecastPick = 'today' | 'early' | 'stale';

/**
 * Elige la previsión del día. La ingesta diaria puede llegar tarde (GitHub retrasa
 * los cron varias horas): si la previsión servida (`latestDate`) no es de hoy pero la
 * de «mañana» de la ingesta anterior (`nextDate`) sí lo es, se usa esa (`early`).
 * Si ninguna es de hoy, se enseña la antigua con aviso (`stale`).
 */
export function pickForecast(
  today: string,
  latestDate: string | undefined,
  nextDate: string | undefined,
): ForecastPick {
  if (latestDate === undefined || latestDate === today) return 'today';
  return nextDate === today ? 'early' : 'stale';
}
