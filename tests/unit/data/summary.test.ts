import { describe, expect, it } from 'vitest';
import { expandSummary } from '../../../scripts/eval/summary';

describe('expandSummary', () => {
  const summary = {
    fecha: '2026-12-20',
    campos: [
      'tempMaxC',
      'precipProb',
      'precipMm',
      'nubosidad',
      'vientoKmh',
      'uvIndex',
      'tempAguaC',
    ],
    destinos: {
      'playa-a': [14, 93, 1.1, 72, 35, 2, 15.1],
      'ruta-b': [6, 100, 12.4, 86, 26, 1],
      'playa-c': [12, 40, 0, 55, 18, 2, null],
    },
  };

  it('devuelve una previsión por destino con la fecha del día', () => {
    const index = expandSummary(summary);
    expect(index['playa-a']).toEqual({
      fecha: '2026-12-20',
      tempMaxC: 14,
      precipProb: 93,
      precipMm: 1.1,
      nubosidad: 72,
      vientoKmh: 35,
      uvIndex: 2,
      tempAguaC: 15.1,
    });
  });

  it('no inventa los campos que la fila no trae', () => {
    const index = expandSummary(summary);
    expect(index['ruta-b']).not.toHaveProperty('tempAguaC');
    expect(index['playa-c']).not.toHaveProperty('tempAguaC');
    expect(index['ruta-b']?.vientoKmh).toBe(26);
  });
});
