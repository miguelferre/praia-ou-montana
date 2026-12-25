import { useId } from 'react';
import type { SceneFocus, SceneSky } from '@/lib/ui/scene';

// Con poco ancho la escena se recorta: se enseña el lado del que habla el consejo.
const ASPECT: Record<SceneFocus, string> = {
  playa: 'xMinYMax slice',
  montana: 'xMaxYMax slice',
  ambas: 'xMidYMax slice',
  ninguna: 'xMidYMax slice',
};

/**
 * La escena del veredicto: la marca de la cabecera llevada a formato ancho. Pocas
 * formas planas: cielo, sol, una sierra al fondo, mar, arena con su línea de espuma y
 * un monte con el sendero punteado. Sin figuras ni objetos. Es decorativa: el consejo
 * se lee en el titular, no en el dibujo.
 * Los colores y lo que aparece en cada estado viven en `src/styles/scene.css`.
 */
export function Scene({ focus, sky }: { focus: SceneFocus; sky: SceneSky }) {
  // Ids propios por si la escena se pinta más de una vez en la misma página.
  const id = `sc${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <svg
      className="scene"
      data-focus={focus}
      data-sky={sky}
      viewBox="0 0 1600 560"
      preserveAspectRatio={ASPECT[focus]}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <path
          id={`${id}-cloud`}
          d="M26,58 a25,25 0 0 1 2,-50 a38,38 0 0 1 72,-8 a30,30 0 0 1 50,16 a22,22 0 0 1 -4,42 z"
        />
        <pattern
          id={`${id}-rain`}
          width="54"
          height="72"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(16)"
        >
          <line className="s-drop" x1="12" y1="6" x2="12" y2="28" />
          <line className="s-drop" x1="39" y1="42" x2="39" y2="64" />
        </pattern>
      </defs>

      {/* Cielo y sol */}
      <rect className="s-sky" width="1600" height="360" />
      <circle className="s-sun" r="46" />

      {/* Una isla y una sierra en el horizonte */}
      <path className="s-far" d="M70,350 C140,336 196,318 262,318 C330,318 372,338 440,350 Z" />
      <path
        className="s-far"
        d="M560,350 C700,332 800,272 940,258 C1080,244 1200,214 1330,216 C1440,218 1520,216 1600,206 L1600,352 L560,352 Z"
      />

      {/* Nubes: solo con cielo nuboso o lluvia */}
      <g className="s-bank">
        <use
          href={`#${id}-cloud`}
          className="s-cloud"
          transform="translate(420 168) scale(1.25 1.05)"
        />
        <use href={`#${id}-cloud`} className="s-cloud" transform="translate(760 196) scale(0.9)" />
        <use
          href={`#${id}-cloud`}
          className="s-cloud"
          transform="translate(880 158) scale(1.2 1)"
        />
      </g>

      {/* Mar, en dos tonos del mismo azul */}
      <rect className="s-sea" y="350" width="1600" height="210" />
      <path
        className="s-sea-2"
        d="M0,402 C220,394 420,408 660,402 C900,396 1040,406 1240,400 C1420,396 1520,402 1600,400 L1600,560 L0,560 Z"
      />

      {/* Arena y espuma */}
      <path
        className="s-sand"
        d="M0,560 L0,400 C96,388 200,392 306,408 C406,424 476,456 566,492 C636,520 706,543 756,560 Z"
      />
      <path
        className="s-foam"
        d="M0,400 C96,388 200,392 306,408 C406,424 476,456 566,492 C636,520 706,543 756,560"
      />

      {/* Monte y sendero */}
      <path
        className="s-hill"
        d="M800,560 C890,528 980,470 1056,384 C1126,304 1176,214 1268,200 C1340,190 1396,236 1468,250 C1520,260 1568,250 1600,244 L1600,560 Z"
      />
      <path
        className="s-trail"
        d="M968,514 C1040,476 1096,424 1136,366 C1176,308 1204,244 1266,204"
      />

      {/* Lluvia */}
      <rect className="s-rain" x="0" y="120" width="1600" height="440" fill={`url(#${id}-rain)`} />
    </svg>
  );
}
