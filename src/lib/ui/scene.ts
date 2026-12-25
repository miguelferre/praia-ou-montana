/** Estado del dibujo del veredicto (puro). El consejo decide dónde cae la luz; la
 *  previsión del destino recomendado decide el cielo. No cambia ni el consejo ni las notas. */
import type { Forecast } from '@/lib/core/types';

export type SceneFocus = 'playa' | 'montana' | 'ambas' | 'ninguna';
export type SceneSky = 'claro' | 'nubes' | 'lluvia';

type Sky = Pick<Forecast, 'precipProb' | 'nubosidad'>;

/** Lluvia probable (≥ 50 %) pinta lluvia; cielo cubierto (≥ 60 %) o lluvia posible
 *  (≥ 30 %) pinta nubes; el resto, cielo claro. Sin previsión, claro. */
export function skyOf(f: Sky | undefined): SceneSky {
  if (!f) return 'claro';
  if (f.precipProb >= 50) return 'lluvia';
  if (f.nubosidad >= 60 || f.precipProb >= 30) return 'nubes';
  return 'claro';
}

const ORDER: SceneSky[] = ['claro', 'nubes', 'lluvia'];

/**
 * Cielo de la escena: el del destino que gana. Con empate («ambas») se pinta el más
 * benigno de los dos, para no dibujar lluvia sobre un día que sirve para ambas cosas.
 * Sin opciones cerca no hay destino: cielo claro (la escena ya sale sin color).
 */
export function sceneSky(
  focus: SceneFocus,
  beach: Sky | undefined,
  route: Sky | undefined,
): SceneSky {
  if (focus === 'playa') return skyOf(beach);
  if (focus === 'montana') return skyOf(route);
  if (focus === 'ambas') {
    const a = ORDER.indexOf(skyOf(beach));
    const b = ORDER.indexOf(skyOf(route));
    return ORDER[Math.min(a, b)] ?? 'claro';
  }
  return 'claro';
}
