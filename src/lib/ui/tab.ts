import type { Modo } from '@/lib/core/types';
import type { PanelTab } from '@/lib/ui/url-state';

/** Veredictos posibles (misma unión que `verdict/`; se repite para no acoplar `ui` a `verdict`). */
type VeredictoKind = 'playa' | 'montana' | 'ambas' | 'ninguna';

/**
 * Pestaña que se enseña en la lista, el mapa y la ficha.
 * - Los modos «solo playa» y «solo ruta» mandan.
 * - Si el usuario eligió pestaña a mano, se respeta.
 * - Si no, la lista sigue al veredicto: MONTAÑA abre Rutas; el resto, Playas.
 */
export function effectiveTab(
  modo: Modo,
  choice: PanelTab | undefined,
  veredicto: VeredictoKind,
): PanelTab {
  if (modo === 'solo_playa') return 'playa';
  if (modo === 'solo_ruta') return 'ruta';
  if (choice !== undefined) return choice;
  return veredicto === 'montana' ? 'ruta' : 'playa';
}
