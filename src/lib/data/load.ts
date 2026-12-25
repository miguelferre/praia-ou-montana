import type { z } from 'zod';
import { BasesSchema, ForecastIndexSchema, PlayasSchema, RutasSchema } from '@/lib/data/schemas';
import type { Base, ForecastIndex, Playa, Ruta } from '@/lib/core/types';
import { withBase } from '@/lib/data/base-url';

/**
 * Carga de los bundles estáticos servidos en /data. El JSON lo escribe la ingesta
 * Python (fe ciega en el contrato); aquí se valida en runtime con zod para que un
 * bundle corrupto falle con un mensaje claro en vez de romper la UI a mitad de uso.
 * Los esquemas viven en `schemas.ts` (fuente única) y el mismo contrato se verifica en
 * el gate contra los JSON reales, así que lo que pasa CI carga en el navegador (T4).
 */
export interface AppData {
  bases: Base[];
  playas: Playa[];
  rutas: Ruta[];
  forecast: ForecastIndex;
  /** Previsión de mañana, generada en la misma ingesta que `forecast`. Sirve de
   *  previsión de hoy a primera hora, mientras la ingesta del día no ha corrido. */
  forecastNext?: ForecastIndex;
}

/**
 * Descarga y valida un bundle. Devuelve el dato original (con todos sus campos) una
 * vez comprobada la forma: `passthrough` no descarta claves y evita falsos negativos.
 */
async function fetchValidated<T>(url: string, schema: z.ZodTypeAny): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`No se pudo cargar ${url} (${res.status})`);
  const data: unknown = await res.json();
  const parsed = schema.safeParse(data);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const where = issue?.path.length ? issue.path.join('.') : 'raíz';
    throw new Error(
      `Datos inválidos en ${url}: ${where} — ${issue?.message ?? 'esquema inesperado'}`,
    );
  }
  return data as T;
}

/** Bundle opcional: si no existe o no valida, se sigue sin él (nunca rompe la carga). */
async function fetchOptional<T>(url: string, schema: z.ZodTypeAny): Promise<T | undefined> {
  try {
    return await fetchValidated<T>(url, schema);
  } catch {
    return undefined;
  }
}

export async function loadAppData(): Promise<AppData> {
  const [bases, playas, rutas, forecast, forecastNext] = await Promise.all([
    fetchValidated<Base[]>(withBase('/data/meta/bases.json'), BasesSchema),
    fetchValidated<Playa[]>(withBase('/data/catalog/playas.json'), PlayasSchema),
    fetchValidated<Ruta[]>(withBase('/data/catalog/rutas.json'), RutasSchema),
    fetchValidated<ForecastIndex>(withBase('/data/forecast/latest.json'), ForecastIndexSchema),
    fetchOptional<ForecastIndex>(withBase('/data/forecast/next.json'), ForecastIndexSchema),
  ]);
  return { bases, playas, rutas, forecast, ...(forecastNext ? { forecastNext } : {}) };
}
