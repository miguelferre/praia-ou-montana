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
 * La escena del veredicto: una ría gallega dibujada a mano. A la izquierda, el cabo
 * con el faro y la playa; en medio, la ría con un velero y dos bateas; a la derecha,
 * el monte con su sendero. En la estaca, un martín pescador (picapeixe), el ave de la
 * paleta. Es decorativa: el consejo se lee en el titular, no en el dibujo.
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
        <linearGradient id={`${id}-sky-g`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0.25" className="s-stop-a" />
          <stop offset="1" className="s-stop-b" />
        </linearGradient>
        <g id={`${id}-pine`}>
          <path d="M0,-36 L11,-4 L-11,-4 Z" />
          <rect x="-1.5" y="-5" width="3" height="7" />
        </g>
        <g id={`${id}-euc`}>
          <ellipse cx="0" cy="-25" rx="8" ry="15" />
          <rect x="-1.3" y="-11" width="2.6" height="13" />
        </g>
        <path
          id={`${id}-cloud`}
          d="M20,60 a26,26 0 0 1 4,-52 a40,40 0 0 1 74,-10 a30,30 0 0 1 52,14 a24,24 0 0 1 -2,48 z"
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

      {/* Cielo */}
      <rect width="1600" height="360" fill={`url(#${id}-sky-g)`} />

      {/* Sol */}
      <g className="s-sun-g">
        <circle className="s-sun-halo" r="68" />
        <g className="s-rays">
          <path
            className="s-ray"
            d="M-84,-20 L-100,-24 M-62,-58 L-75,-70 M-23,-82 L-28,-98 M23,-82 L28,-98 M62,-58 L75,-70 M84,-20 L100,-24"
          />
        </g>
        <circle className="s-sun" r="38" />
      </g>

      {/* Nubes */}
      <use
        href={`#${id}-cloud`}
        className="s-cloud s-lone"
        transform="translate(470 152) scale(0.62)"
      />
      <use
        href={`#${id}-cloud`}
        className="s-cloud s-lone"
        transform="translate(1392 132) scale(0.5)"
      />
      <g className="s-bank">
        <use
          href={`#${id}-cloud`}
          className="s-cloud-2"
          transform="translate(1010 150) scale(1.5 1.15)"
        />
        <use
          href={`#${id}-cloud`}
          className="s-cloud"
          transform="translate(250 166) scale(1.35 1.05)"
        />
        <use
          href={`#${id}-cloud`}
          className="s-cloud-2"
          transform="translate(40 150) scale(1.1 0.9)"
        />
        <use
          href={`#${id}-cloud`}
          className="s-cloud"
          transform="translate(700 150) scale(1.2 1)"
        />
        <use
          href={`#${id}-cloud`}
          className="s-cloud"
          transform="translate(1240 172) scale(1.1 0.85)"
        />
      </g>

      {/* Islas en el horizonte y sierras */}
      <path
        className="s-far"
        d="M96,350 C114,340 138,320 168,318 C194,316 206,334 228,336 C248,338 262,310 292,304 C322,298 342,322 364,330 C382,336 396,332 412,336 C428,340 440,345 452,350 Z"
      />
      <path
        className="s-far"
        d="M540,350 C600,336 650,328 720,314 C800,298 860,264 950,252 C1030,242 1100,236 1170,222 C1240,208 1300,212 1380,220 C1460,228 1530,220 1600,208 L1600,356 L540,356 Z"
      />
      <path
        className="s-mid"
        d="M660,350 C716,340 770,338 836,324 C900,310 950,290 1020,286 C1100,282 1150,300 1230,294 C1320,286 1400,258 1490,254 C1540,252 1575,258 1600,262 L1600,356 L660,356 Z"
      />

      {/* Mar */}
      <rect className="s-sea1" y="350" width="1600" height="210" />
      <path
        className="s-sea2"
        d="M0,390 C200,382 400,396 640,390 C860,384 1000,394 1200,388 C1400,384 1500,390 1600,388 L1600,560 L0,560 Z"
      />
      <path
        className="s-sea3"
        d="M0,452 C240,440 460,462 700,452 C940,442 1100,460 1300,452 C1440,447 1540,452 1600,450 L1600,560 L0,560 Z"
      />
      <g className="s-glint-g">
        <path className="s-glint" d="M-36,362 h72 M-25,376 h50 M-16,394 h32 M-9,414 h18" />
      </g>
      <path
        className="s-wave"
        d="M470,368 h40 M620,404 h54 M560,424 h30 M770,412 h46 M700,474 h60 M610,500 h36 M840,470 h34 M1010,372 h30 M420,372 h24"
      />

      {/* Velero y bateas */}
      <g className="s-boat" transform="translate(-92 0)">
        <path className="s-paper" d="M596,376 L596,330 L626,373 Z" />
        <path className="s-cloud-2" d="M591,376 L591,342 L570,373 Z" />
        <path className="s-ink" d="M562,378 L632,378 L620,390 L574,390 Z" />
      </g>
      <rect className="s-rock" x="690" y="364" width="50" height="4" rx="1" />
      <rect className="s-rock" x="736" y="378" width="82" height="6" rx="1.5" />

      {/* Cabo con faro */}
      <path
        className="s-rock"
        d="M0,408 L0,268 C36,256 82,256 116,270 C150,284 170,306 196,328 C222,350 250,374 304,396 L304,408 Z"
      />
      <path
        className="s-cape"
        d="M0,268 C36,256 82,256 116,270 C150,284 170,306 196,328 C168,318 150,308 120,300 C80,290 40,294 0,304 Z"
      />
      <g className="s-lighthouse">
        <path className="s-paper" d="M54,262 L58,214 L74,214 L78,262 Z" />
        <path className="s-accent" d="M56.6,232 L75.4,232 L76.4,244 L55.6,244 Z" />
        <rect className="s-ink" x="54" y="209" width="24" height="5" rx="1" />
        <rect className="s-cyan" x="59.5" y="197" width="13" height="12" />
        <path className="s-accent" d="M56,197 L66,185 L76,197 Z" />
      </g>

      {/* Playa */}
      <path
        className="s-sand"
        d="M0,560 L0,394 C90,382 196,388 304,404 C404,420 474,454 564,490 C634,518 704,542 756,560 Z"
      />
      <path
        className="s-sand-2"
        d="M0,560 L0,504 C120,490 260,504 380,530 C430,541 470,551 500,560 Z"
      />
      <path
        className="s-shallow"
        d="M306,402 C406,418 476,452 566,488 C636,516 706,540 760,559 L846,560 C770,534 696,508 626,480 C536,444 456,410 356,397 Z"
      />
      <path className="s-foam" d="M306,402 C406,418 476,452 566,488 C636,516 706,540 760,559" />
      <ellipse className="s-rock" cx="470" cy="424" rx="17" ry="8" />
      <ellipse className="s-rock" cx="498" cy="434" rx="9" ry="5" />
      <g className="s-beach-kit" transform="translate(26 -44)">
        <path className="s-blue" d="M240,520 L306,510 L312,526 L246,536 Z" />
        <path className="s-paper" d="M262,517 L274,515 L280,531 L268,533 Z" />
        <path className="s-pole" d="M212,516 L212,452" />
        <path className="s-accent" d="M166,464 C172,428 252,428 258,464 Z" />
        <path
          className="s-paper"
          d="M196,464 C198,446 204,438 212,437 C220,438 226,446 228,464 Z"
        />
      </g>

      {/* Monte */}
      <path
        className="s-hill"
        d="M852,560 C864,520 896,474 944,446 C1000,414 1044,396 1084,362 C1124,328 1140,282 1180,248 C1208,224 1240,206 1272,202 C1304,198 1330,210 1356,228 C1386,248 1404,254 1436,256 C1476,258 1500,240 1536,236 C1562,233 1584,238 1600,242 L1600,560 Z"
      />
      <g className="s-tree">
        <use href={`#${id}-pine`} transform="translate(986 426) scale(0.9)" />
        <use href={`#${id}-pine`} transform="translate(1012 412)" />
        <use href={`#${id}-euc`} transform="translate(1038 396) scale(0.95)" />
        <use href={`#${id}-pine`} transform="translate(1062 378) scale(0.9)" />
        <use href={`#${id}-pine`} transform="translate(1432 300) scale(0.9)" />
        <use href={`#${id}-euc`} transform="translate(1454 304) scale(1.1)" />
        <use href={`#${id}-pine`} transform="translate(1476 300) scale(1.25)" />
        <use href={`#${id}-pine`} transform="translate(1500 296) scale(0.85)" />
      </g>
      <path
        className="s-hill-hi"
        d="M1084,362 C1124,328 1140,282 1180,248 C1208,224 1240,206 1272,202 C1304,198 1330,210 1356,228 C1386,248 1404,254 1436,256 C1476,258 1500,240 1536,236 C1562,233 1584,238 1600,242 L1600,292 C1560,288 1524,312 1474,312 C1414,312 1384,288 1334,270 C1284,252 1244,262 1214,292 C1184,322 1152,352 1108,374 Z"
      />
      <path
        className="s-trail"
        d="M930,502 C980,482 1042,474 1088,436 C1120,408 1112,376 1140,350 C1170,322 1206,312 1220,282 C1232,256 1250,230 1278,206"
      />
      <ellipse className="s-stone" cx="1206" cy="232" rx="16" ry="9" />
      <ellipse className="s-stone" cx="1316" cy="212" rx="13" ry="8" />
      <ellipse className="s-stone" cx="1246" cy="212" rx="9" ry="6" />
      <g className="s-flag">
        <path className="s-pole" d="M1281,203 L1281,164" />
        <path className="s-accent" d="M1281,164 L1308,173 L1281,183 Z" />
      </g>
      <path
        className="s-hill-2"
        d="M1010,560 C1050,512 1110,470 1200,456 C1290,442 1360,468 1450,456 C1520,446 1570,428 1600,420 L1600,560 Z"
      />
      <g className="s-tree">
        <use href={`#${id}-pine`} transform="translate(1120 494) scale(1.3)" />
        <use href={`#${id}-euc`} transform="translate(1150 480) scale(1.2)" />
        <use href={`#${id}-pine`} transform="translate(1182 468) scale(1.5)" />
        <use href={`#${id}-pine`} transform="translate(1216 462) scale(1.1)" />
        <use href={`#${id}-euc`} transform="translate(1250 458) scale(1.4)" />
        <use href={`#${id}-pine`} transform="translate(1286 458) scale(1.6)" />
        <use href={`#${id}-pine`} transform="translate(1322 462) scale(1.2)" />
        <use href={`#${id}-euc`} transform="translate(1356 466) scale(1.3)" />
        <use href={`#${id}-pine`} transform="translate(1392 468) scale(1.5)" />
        <use href={`#${id}-pine`} transform="translate(1430 464) scale(1.2)" />
        <use href={`#${id}-euc`} transform="translate(1466 460) scale(1.5)" />
        <use href={`#${id}-pine`} transform="translate(1502 456) scale(1.7)" />
        <use href={`#${id}-pine`} transform="translate(1540 446) scale(1.3)" />
        <use href={`#${id}-euc`} transform="translate(1574 436) scale(1.5)" />
      </g>
      <ellipse className="s-rock" cx="872" cy="548" rx="26" ry="11" />
      <ellipse className="s-rock" cx="900" cy="512" rx="16" ry="8" />
      <ellipse className="s-rock" cx="926" cy="480" rx="12" ry="6" />

      {/* Estaca con el martín pescador */}
      <g className="s-perch">
        <rect className="s-ink" x="826" y="508" width="11" height="52" rx="2" />
        <rect className="s-ink" x="793" y="478" width="14" height="82" rx="2" />
        <g transform="translate(800 478) scale(1.2)">
          <path className="s-blue" d="M9,-7 L23,5 L7,1 Z" />
          <path
            className="s-blue"
            d="M-12,-22 C-10,-34 6,-36 12,-24 C17,-14 16,-4 10,0 L-2,0 C-10,-4 -14,-12 -12,-22 Z"
          />
          <path className="s-accent" d="M-12,-20 C-14,-10 -9,-2 -2,0 L4,0 C-2,-6 -4,-14 -2,-22 Z" />
          <circle className="s-blue" cx="-8" cy="-30" r="9.5" />
          <path className="s-paper" d="M-15,-26 C-13,-21 -8,-20 -4,-23 L-7,-26 Z" />
          <ellipse className="s-accent" cx="-8" cy="-27.5" rx="4.2" ry="2.4" />
          <path className="s-ink" d="M-16,-33.5 L-41,-30 L-16,-27.5 Z" />
          <circle className="s-paper" cx="-11.5" cy="-32.5" r="2.2" />
          <circle className="s-ink" cx="-11.8" cy="-32.5" r="1.2" />
          <path className="s-streak" d="M3,-30 C9,-24 11,-14 9,-6" />
        </g>
      </g>

      {/* Lluvia */}
      <rect className="s-rain" x="0" y="150" width="1600" height="410" fill={`url(#${id}-rain)`} />
    </svg>
  );
}
