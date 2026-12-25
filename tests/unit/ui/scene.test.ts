import { describe, expect, it } from 'vitest';
import { sceneSky, skyOf } from '@/lib/ui/scene';

const f = (precipProb: number, nubosidad: number) => ({ precipProb, nubosidad });

describe('skyOf — cielo del dibujo según la previsión', () => {
  it('sin previsión, cielo claro', () => {
    expect(skyOf(undefined)).toBe('claro');
  });

  it('día despejado', () => {
    expect(skyOf(f(0, 10))).toBe('claro');
    expect(skyOf(f(29, 59))).toBe('claro');
  });

  it('cubierto o lluvia posible: nubes', () => {
    expect(skyOf(f(0, 60))).toBe('nubes');
    expect(skyOf(f(30, 0))).toBe('nubes');
    expect(skyOf(f(49, 100))).toBe('nubes');
  });

  it('lluvia probable: lluvia, aunque haya claros', () => {
    expect(skyOf(f(50, 20))).toBe('lluvia');
    expect(skyOf(f(90, 100))).toBe('lluvia');
  });
});

describe('sceneSky — de quién es el cielo', () => {
  const sol = f(0, 0);
  const agua = f(80, 100);

  it('manda el destino que gana', () => {
    expect(sceneSky('playa', agua, sol)).toBe('lluvia');
    expect(sceneSky('montana', agua, sol)).toBe('claro');
  });

  it('con empate, el más benigno de los dos', () => {
    expect(sceneSky('ambas', agua, sol)).toBe('claro');
    expect(sceneSky('ambas', f(40, 0), agua)).toBe('nubes');
    expect(sceneSky('ambas', agua, agua)).toBe('lluvia');
  });

  it('sin opciones cerca no se pinta el tiempo', () => {
    expect(sceneSky('ninguna', agua, agua)).toBe('claro');
  });
});
