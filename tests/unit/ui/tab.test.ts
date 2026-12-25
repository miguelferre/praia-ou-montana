import { describe, expect, it } from 'vitest';
import { effectiveTab } from '@/lib/ui/tab';

describe('effectiveTab — la lista sigue al veredicto', () => {
  it('sin elección manual, MONTAÑA abre Rutas', () => {
    expect(effectiveTab('auto', undefined, 'montana')).toBe('ruta');
  });

  it('sin elección manual, PLAYA, ambas y ninguna abren Playas', () => {
    expect(effectiveTab('auto', undefined, 'playa')).toBe('playa');
    expect(effectiveTab('auto', undefined, 'ambas')).toBe('playa');
    expect(effectiveTab('auto', undefined, 'ninguna')).toBe('playa');
  });

  it('la elección manual gana al veredicto', () => {
    expect(effectiveTab('auto', 'playa', 'montana')).toBe('playa');
    expect(effectiveTab('auto', 'ruta', 'playa')).toBe('ruta');
  });

  it('los modos «solo» mandan sobre todo lo demás', () => {
    expect(effectiveTab('solo_playa', 'ruta', 'montana')).toBe('playa');
    expect(effectiveTab('solo_ruta', 'playa', 'playa')).toBe('ruta');
  });
});
