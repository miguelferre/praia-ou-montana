import { describe, expect, it } from 'vitest';
import { pickForecast } from '@/lib/ui/format';

describe('pickForecast — qué previsión se enseña', () => {
  it('la de hoy si latest es de hoy', () => {
    expect(pickForecast('2026-12-25', '2026-12-25', '2026-12-26')).toBe('today');
  });

  it('la de «mañana» de la ingesta anterior si latest va un día atrás', () => {
    expect(pickForecast('2026-12-25', '2026-12-24', '2026-12-25')).toBe('early');
  });

  it('la antigua con aviso si ninguna es de hoy (ingesta caída más de un día)', () => {
    expect(pickForecast('2026-12-25', '2026-12-23', '2026-12-24')).toBe('stale');
    expect(pickForecast('2026-12-25', '2026-12-24', undefined)).toBe('stale');
  });

  it('sin fecha en latest no avisa de nada', () => {
    expect(pickForecast('2026-12-25', undefined, undefined)).toBe('today');
  });
});
